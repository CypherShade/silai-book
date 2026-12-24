// pg Pool + withTransaction() [A]
//
//   import { db, withTransaction } from '@/server/db';
//
//   const { rows } = await db.query<{ id: number }>('SELECT id FROM users WHERE phone = $1', [phone]);
//
//   await withTransaction(async (tx) => {
//     await tx.query('UPDATE day_capacity SET ... WHERE date = $1', [date]);
//     await tx.query('INSERT INTO orders ...', [...]);
//   });   // COMMIT, or ROLLBACK if anything throws
//
// Always use $1, $2 placeholders. Never build SQL by joining strings with user input.

import 'server-only';
import pg, { type PoolClient, type QueryResult, type QueryResultRow } from 'pg';
import { env } from '@/server/env';
import { logger } from '@/server/logger';

// DATE columns come back as 'YYYY-MM-DD' strings instead of JS Dates, which
// would shift to the previous day in some time zones.
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);
// count(*) and SUM() over integers return bigint; our numbers always fit in a JS number.
pg.types.setTypeParser(pg.types.builtins.INT8, (value) => Number(value));

/**
 * Today's date in the shop's time zone, for use inside SQL:
 *   `WHERE due_date = ${SQL_TODAY}`
 * Neon runs in UTC, so plain CURRENT_DATE is "yesterday" in Pakistan until 5 a.m.
 * (It is a constant expression, never user input, so interpolating it is safe.)
 */
export const SHOP_TIME_ZONE = 'Asia/Karachi';
export const SQL_TODAY = `(now() AT TIME ZONE '${SHOP_TIME_ZONE}')::date`;

// Kept on globalThis so dev hot reloads reuse one pool instead of leaking connections.
const globalForDb = globalThis as unknown as { sbPool?: pg.Pool };

export function getPool(): pg.Pool {
  if (!globalForDb.sbPool) {
    const pool = new pg.Pool({
      connectionString: env().DATABASE_URL,
      max: 5, // Neon free tier: keep it small (use the -pooler connection string)
      idleTimeoutMillis: 240_000, // a new connection takes 1-2 s; stays under Neon's 5-minute sleep
      connectionTimeoutMillis: 10_000, // Neon can take a few seconds to wake up
      query_timeout: 15_000,
      application_name: 'silaibook-web',
    });
    // An idle client died (e.g. Neon suspended the compute). The pool replaces it.
    pool.on('error', (err) => logger.warn('idle db client error', { error: err }));
    globalForDb.sbPool = pool;
  }
  return globalForDb.sbPool;
}

/** Anything you can run a query on: the pool, or the client inside withTransaction(). */
export interface Queryable {
  query<R extends QueryResultRow = QueryResultRow>(text: string, params?: unknown[]): Promise<QueryResult<R>>;
}

export const db: Queryable = {
  query: <R extends QueryResultRow = QueryResultRow>(text: string, params?: unknown[]) =>
    getPool().query<R>(text, params),
};

/**
 * Runs fn inside BEGIN ... COMMIT on one connection. If fn throws, the
 * transaction is rolled back and the error is re-thrown.
 */
export async function withTransaction<T>(fn: (tx: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
