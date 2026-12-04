// Log file write streams [A]
//
// One JSON object per line, appended to files in LOG_DIR (the Docker "logs"
// volume), and echoed to the console so `docker compose logs -f web` shows it.
//
//   app.log     logger.info / warn / error
//   access.log  one line per API request (written by withHandler)
//   audit.log   who changed what (status changes, logins, settings)
//
// Reads process.env directly instead of env(): logging must keep working even
// when other variables are missing, e.g. to report that they are missing.

import 'server-only';
import fs from 'node:fs';
import path from 'node:path';

type LogFile = 'app' | 'access' | 'audit';
type Level = 'info' | 'warn' | 'error';
type Fields = Record<string, unknown>;

// Kept on globalThis so dev hot reloads don't open a new stream per edit.
const globalForLogs = globalThis as unknown as { sbLogStreams?: Map<LogFile, fs.WriteStream | null> };
const streams = (globalForLogs.sbLogStreams ??= new Map());

const toFiles = process.env.NODE_ENV !== 'test';

function getStream(file: LogFile): fs.WriteStream | null {
  if (streams.has(file)) return streams.get(file) ?? null;
  let stream: fs.WriteStream | null = null;
  try {
    const dir = process.env.LOG_DIR || 'logs';
    fs.mkdirSync(dir, { recursive: true });
    stream = fs.createWriteStream(path.join(dir, `${file}.log`), { flags: 'a' });
    // A full disk or a permission problem must not crash the app.
    stream.on('error', (err) => {
      console.error(`[logger] cannot write ${file}.log: ${err.message}`);
      streams.set(file, null);
    });
  } catch (err) {
    console.error(`[logger] cannot open ${file}.log: ${(err as Error).message}`);
  }
  streams.set(file, stream);
  return stream;
}

/** Errors don't serialise with JSON.stringify; turn them into plain objects. */
function serialise(fields: Fields): Fields {
  const out: Fields = {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = v instanceof Error ? { name: v.name, message: v.message, stack: v.stack } : v;
  }
  return out;
}

function write(file: LogFile, level: Level, msg: string, fields: Fields = {}): void {
  const line = JSON.stringify({ time: new Date().toISOString(), level, msg, ...serialise(fields) });
  if (toFiles) getStream(file)?.write(line + '\n');
  if (level === 'error') console.error(line);
  else if (file !== 'access' || process.env.NODE_ENV !== 'production') console.log(line);
}

export const logger = {
  info: (msg: string, fields?: Fields) => write('app', 'info', msg, fields),
  warn: (msg: string, fields?: Fields) => write('app', 'warn', msg, fields),
  error: (msg: string, fields?: Fields) => write('app', 'error', msg, fields),
};

export interface AccessEntry {
  requestId: string;
  method: string;
  path: string;
  status: number;
  ms: number;
  userId?: number | null;
  ip?: string;
}

export function logAccess(entry: AccessEntry): void {
  write('access', entry.status >= 500 ? 'error' : 'info', 'request', { ...entry });
}

/** e.g. logAudit('auth.login', { userId: 3, requestId }) */
export function logAudit(action: string, fields: Fields = {}): void {
  write('audit', 'info', action, fields);
}
