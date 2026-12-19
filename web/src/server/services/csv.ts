// csv service [B]
//
// Streams the rows of one SELECT to the browser as a CSV download, without
// ever holding the whole result in memory:
//
//   Postgres --(pg-query-stream: a cursor, 200 rows per fetch)--> row objects
//            --(csv-stringify)--> CSV text
//            --(Readable.toWeb)--> new Response(webStream)
//
// Node streams handle back-pressure: when the browser reads slowly, the
// cursor stops fetching. The pool connection is held only while the export
// runs and is released when it ends, fails, or the browser goes away
// (a connection left mid-cursor is discarded, not returned to the pool).
//
//   return streamCsv({
//     sql: 'SELECT order_no, total FROM orders WHERE booked_on BETWEEN $1 AND $2',
//     params: [from, to],
//     columns: [{ key: 'order_no', header: 'Order' }, { key: 'total', header: 'Total (Rs)' }],
//     filename: 'orders-2026-12.csv',
//   });
//
// Callers validate their input first: once the 200 header is sent, a later
// database error can only cut the file short (it is logged).

import 'server-only';
import { Readable } from 'node:stream';
import QueryStream from 'pg-query-stream';
import { stringify } from 'csv-stringify';
import { getPool } from '@/server/db';
import { logger } from '@/server/logger';

export interface CsvColumn {
  /** Column name in the SELECT. */
  key: string;
  /** Heading on the first line of the file. */
  header: string;
}

export interface StreamCsvOptions {
  /** Constant SQL with $1, $2 placeholders. Never join user input into it. */
  sql: string;
  params: unknown[];
  columns: CsvColumn[];
  /** Download name. Only letters, digits, dot, dash and underscore are kept. */
  filename: string;
  /** Rows fetched per round trip. */
  batchSize?: number;
}

/**
 * Spreadsheet apps run a cell that starts with = + - @ (or a tab / CR) as a
 * formula, so a customer named "=HYPERLINK(...)" could attack whoever opens
 * the file. Such text gets a leading apostrophe, which Excel shows as text.
 */
export function safeCell(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

export function safeFilename(name: string): string {
  return name.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 100) || 'export.csv';
}

export async function streamCsv(options: StreamCsvOptions): Promise<Response> {
  const client = await getPool().connect();
  let released = false;
  const release = (err?: Error) => {
    if (released) return;
    released = true;
    // A truthy argument tells pg to close the connection instead of reusing it.
    client.release(err);
  };

  const rows = client.query(new QueryStream(options.sql, options.params, { batchSize: options.batchSize ?? 200 }));
  const csv = stringify({
    header: true,
    columns: options.columns,
    // Byte order mark so Excel opens Urdu names as UTF-8.
    bom: true,
    cast: {
      string: safeCell,
      boolean: (v) => (v ? 'yes' : 'no'),
      date: (v) => v.toISOString(),
    },
  });

  rows.on('error', (err) => {
    logger.error('csv export failed', { error: err, filename: options.filename });
    release(err);
    csv.destroy(err);
  });
  rows.on('end', () => release());
  // The browser stopped reading (cancelled download, closed tab) or the export failed.
  csv.on('close', () => {
    if (!rows.readableEnded) {
      rows.destroy();
      release(new Error('csv export stopped early'));
    }
  });
  rows.pipe(csv);

  const body = Readable.toWeb(csv) as unknown as ReadableStream<Uint8Array>;
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${safeFilename(options.filename)}"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
