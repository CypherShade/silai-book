// http.createServer + URL: GET /s and /health [A]
//
// Public order status page reached by scanning the QR code on an order slip.
//   GET /s?t=<status_token>   -> status of the order with this secret token
//   GET /s                    -> "scan the QR code on your slip"
//   GET /health               -> liveness check (no database call)
//
// The token (orders.status_token, a random UUID) is the only way in. Order
// numbers and phone digits can be guessed or known by others, so they open
// nothing, and neither do links from slips printed before the token existed.
//
// Read-only: it only runs SELECTs against the shared database. Built on Node's
// native http module on purpose; its only dependency is "pg".

import http from 'node:http';
import { randomBytes } from 'node:crypto';
import pg from 'pg';

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const PORT = Number(process.env.PORT || process.env.STATUS_PORT || 4002);
const DATABASE_URL = process.env.DATABASE_URL;
// Client IP for the rate limit (see clientIp below).
//   TRUST_PROXY=true       behind Render/Railway: read the proxy's X-Forwarded-For entry.
//   CLIENT_IP_HEADER=name  optional: a header your host sets to the real client IP
//                          (e.g. x-real-ip). Only read when TRUST_PROXY=true.
const TRUST_PROXY = process.env.TRUST_PROXY === 'true';
const CLIENT_IP_HEADER = (process.env.CLIENT_IP_HEADER || '').trim().toLowerCase();

const RATE_LIMIT_MAX = 10; // lookups per IP...
const RATE_LIMIT_WINDOW_MS = 60_000; // ...per minute

const TOKEN_RE = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

if (!DATABASE_URL) {
  console.error('[status-lookup] DATABASE_URL is not set. Add it to .env.');
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Database
// ---------------------------------------------------------------------------

const pool = new pg.Pool({
  connectionString: DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000, // Neon free tier can take a few seconds to wake
  query_timeout: 10_000,
  application_name: 'silaibook-status-lookup',
});

pool.on('error', (err) => {
  // An idle client died (e.g. Neon suspended). The pool replaces it.
  log('warn', 'idle db client error', { message: err.message });
});

/** Returns the order with this secret token, or null. */
async function findOrder(token) {
  const { rows } = await pool.query(
    `SELECT o.id,
            o.order_no,
            o.status,
            to_char(o.due_date, 'YYYY-MM-DD') AS due_date,
            o.total,
            COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.order_id = o.id), 0)::int AS paid,
            (SELECT s.name FROM shop s LIMIT 1) AS shop_name
       FROM orders o
      WHERE o.status_token = $1`,
    [token],
  );
  const order = rows[0];
  if (!order) return null;

  const items = await pool.query(
    `SELECT gt.name AS garment, oi.status
       FROM order_items oi
       JOIN garment_types gt ON gt.code = oi.garment_code
      WHERE oi.order_id = $1
      ORDER BY oi.id`,
    [order.id],
  );
  order.items = items.rows;
  return order;
}

// ---------------------------------------------------------------------------
// Rate limiting (in memory, fixed window per IP)
// ---------------------------------------------------------------------------

const hits = new Map(); // ip -> { count, resetAt }

function rateLimit(ip) {
  const now = Date.now();
  let entry = hits.get(ip);
  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + RATE_LIMIT_WINDOW_MS };
    hits.set(ip, entry);
  }
  entry.count += 1;
  return {
    allowed: entry.count <= RATE_LIMIT_MAX,
    retryAfterSec: Math.ceil((entry.resetAt - now) / 1000),
  };
}

// Drop expired entries so the map can't grow forever.
setInterval(() => {
  const now = Date.now();
  for (const [ip, entry] of hits) if (entry.resetAt <= now) hits.delete(ip);
}, RATE_LIMIT_WINDOW_MS).unref();

/**
 * The address to rate-limit by.
 *
 * Without a proxy, the TCP socket address is the client and can't be faked.
 *
 * Behind a proxy, every request arrives from the proxy, so the real client is in
 * X-Forwarded-For. A client can send its own X-Forwarded-For; the proxy then
 * APPENDS the address it saw. So the FIRST entry is whatever the client wrote,
 * and only the LAST entry (added by our one trusted proxy) can be believed.
 * Reading the first entry would let anyone dodge the limit by sending a new
 * fake IP with every request.
 */
function clientIp(req) {
  if (TRUST_PROXY) {
    if (CLIENT_IP_HEADER) {
      const value = req.headers[CLIENT_IP_HEADER];
      if (typeof value === 'string' && value.trim()) return value.trim();
    }
    const fwd = req.headers['x-forwarded-for'];
    if (typeof fwd === 'string' && fwd.length > 0) {
      const parts = fwd.split(',').map((p) => p.trim()).filter(Boolean);
      if (parts.length > 0) return parts[parts.length - 1];
    }
  }
  return req.socket.remoteAddress || 'unknown';
}

// ---------------------------------------------------------------------------
// Presentation
// ---------------------------------------------------------------------------

const STATUS_LABELS = {
  booked: 'Booked',
  cutting: 'Cutting',
  stitching: 'Stitching',
  ready: 'Ready for pickup',
  alterationrequested: 'Alteration in progress',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

// Steps shown in the progress bar. An alteration sits at the Stitching step.
const STEPS = ['booked', 'cutting', 'stitching', 'ready', 'delivered'];

/** 'AlterationRequested', 'alteration_requested' and 'Alteration Requested' all -> 'alterationrequested' */
function statusKey(status) {
  return String(status ?? '').toLowerCase().replace(/[^a-z]/g, '');
}

function statusLabel(status) {
  return STATUS_LABELS[statusKey(status)] ?? String(status ?? '');
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatRs(amount) {
  return `Rs ${Number(amount || 0).toLocaleString('en-PK')}`;
}

/** '2026-12-18' -> 'Fri, 18 Dec 2026' without any timezone shifting. */
function formatDate(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function layout({ title, body, nonce, shopName }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)}</title>
<style nonce="${nonce}">
  :root { color-scheme: light dark; --ink: #231b4d; --accent: #352a6b; --thread: #2aa596; --muted: #5b547c; --line: #e2def0; --rest: #c9c3de; --card: #fff; --bg: #f5f4fa; --error: #b91c1c; }
  @media (prefers-color-scheme: dark) { :root { --ink: #f1eff9; --accent: #cbc4e4; --thread: #6cc8bd; --muted: #b5aed0; --line: #463f68; --rest: #5d4f99; --card: #2a2157; --bg: #1a143b; --error: #fca5a5; } }
  * { box-sizing: border-box; }
  body { margin: 0; font: 16px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: var(--ink); background: var(--bg); }
  main { max-width: 480px; margin: 0 auto; padding: 24px 16px 40px; }
  .brand { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 1.2rem; margin: 0 0 20px; }
  .brand svg { height: 32px; width: auto; flex: none; }
  .card { background: var(--card); border: 1px solid var(--line); border-radius: 16px; padding: 24px 20px; }
  h1 { font-size: 1.6rem; line-height: 1.2; margin: 0 0 4px; }
  .muted { color: var(--muted); font-size: .95rem; margin: 0; }
  .state { font-size: 1.15rem; font-weight: 700; margin: 20px 0 0; }
  .state.cancelled { color: var(--error); }
  .hint { margin: 2px 0 0; }
  .seam { position: relative; height: 26px; margin: 20px 10% 0; }
  .stitch { position: absolute; left: 0; top: 11px; height: 3px; width: 100%; background: repeating-linear-gradient(90deg, var(--rest) 0 8px, transparent 8px 13px); }
  .sewn { background: repeating-linear-gradient(90deg, var(--thread) 0 8px, transparent 8px 13px); animation: sew 1.4s cubic-bezier(.6,0,.2,1) both; }
  .at-0 { width: 0; } .at-1 { width: 25%; } .at-2 { width: 50%; } .at-3 { width: 75%; } .at-4 { width: 100%; }
  .sewn svg { position: absolute; right: -24px; top: -10px; width: 30px; height: 24px; }
  .needle { fill: var(--accent); } .eye { fill: var(--card); }
  @keyframes sew { from { width: 0; } }
  .step-names { display: grid; grid-template-columns: repeat(5, 1fr); text-align: center; font-size: .75rem; color: var(--muted); }
  .step-names .now { color: var(--ink); font-weight: 700; }
  table { width: 100%; border-collapse: collapse; margin-top: 24px; }
  th { font-weight: 400; font-size: .9rem; color: var(--muted); }
  th, td { text-align: left; padding: 10px 0; border-bottom: 1px solid var(--line); }
  td:last-child, th:last-child { text-align: right; }
  dl { display: grid; grid-template-columns: 1fr auto; gap: 6px 12px; margin: 16px 0 0; }
  dd { margin: 0; text-align: right; font-weight: 600; font-variant-numeric: tabular-nums; }
  .due { font-size: 1.15rem; font-weight: 700; }
  @media (prefers-reduced-motion: reduce) { .sewn { animation: none; } }
</style>
</head>
<body>
<main>
<p class="brand"><svg viewBox="0 0 48 40" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h17q4 0 4 4 0-4 4-4h17v27H28q-4 0-4 4 0-4-4-4H3Z" fill="#fff" stroke="#7f73b3" stroke-width="2.5"/><path d="M37 6h8v27h-8Z" fill="#f2a92f" stroke="#7f73b3" stroke-width="2.5"/><path d="M37.5 12h3.5M37.5 17h4.5M37.5 22h3.5M37.5 27h4.5" stroke="#352a6b" stroke-width="1.8"/><path d="M8 18q5-7 10-1t13-2" stroke="#2aa596" stroke-width="2.8"/><path d="M16 28 30 11" stroke="#352a6b" stroke-width="2.8"/></svg>${escapeHtml(shopName || 'SilaiBook')}</p>
${body}
</main>
</body>
</html>`;
}

function orderPage({ nonce, order }) {
  const key = statusKey(order.status);
  const cancelled = key === 'cancelled';
  const stepKey = key === 'alterationrequested' ? 'stitching' : key;
  const stepIndex = STEPS.indexOf(stepKey);
  const balance = Math.max(0, Number(order.total) - Number(order.paid));

  const steps = cancelled
    ? ''
    : `<div class="seam" aria-hidden="true"><div class="stitch"></div><div class="stitch sewn at-${Math.max(0, stepIndex)}">
    <svg viewBox="0 0 30 24"><path class="needle" d="M1 13.5 24 9q5 0 4 3t-5 2Z"/><circle class="eye" cx="24" cy="11.7" r="1.3"/></svg></div></div>
  <div class="step-names" aria-hidden="true">${STEPS.map((s, i) => `<span class="${i === stepIndex ? 'now' : ''}">${escapeHtml(STATUS_LABELS[s].split(' ')[0])}</span>`).join('')}</div>`;

  const hint =
    key === 'ready'
      ? balance > 0
        ? `Come and collect it. Please bring ${formatRs(balance)}.`
        : 'Come and collect it. Everything is paid.'
      : '';

  const items = order.items.length
    ? `<table>
    <thead><tr><th>Item</th><th>Status</th></tr></thead>
    <tbody>${order.items
      .map((it) => `<tr><td>${escapeHtml(it.garment)}</td><td>${escapeHtml(statusLabel(it.status))}</td></tr>`)
      .join('')}</tbody>
  </table>`
    : '';

  const body = `<div class="card">
  <h1>Order ${escapeHtml(order.order_no)}</h1>
  <p class="muted">Due ${escapeHtml(formatDate(order.due_date))}</p>
  <p class="state ${cancelled ? 'cancelled' : ''}">${escapeHtml(statusLabel(order.status))}</p>
  ${hint ? `<p class="muted hint">${escapeHtml(hint)}</p>` : ''}
  ${steps}
  ${items}
  <dl>
    <dt>Total</dt><dd>${escapeHtml(formatRs(order.total))}</dd>
    <dt>Paid</dt><dd>${escapeHtml(formatRs(order.paid))}</dd>
    <dt class="due">Balance due</dt><dd class="due">${escapeHtml(formatRs(balance))}</dd>
  </dl>
</div>
`;

  return layout({ title: `Order ${order.order_no}`, body, nonce, shopName: order.shop_name });
}

function messagePage({ nonce, title, message }) {
  const body = `<div class="card"><h1>${escapeHtml(title)}</h1><p class="muted">${escapeHtml(message)}</p></div>`;
  return layout({ title, body, nonce });
}

// ---------------------------------------------------------------------------
// HTTP helpers
// ---------------------------------------------------------------------------

function securityHeaders(nonce) {
  return {
    'Content-Security-Policy': `default-src 'none'; style-src 'nonce-${nonce}'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'`,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    // The URL carries the secret token: never leak it to other sites.
    'Referrer-Policy': 'no-referrer',
    'Cache-Control': 'no-store',
  };
}

function send(req, res, status, body, headers = {}) {
  const buf = Buffer.from(body, 'utf8');
  res.writeHead(status, { 'Content-Length': buf.length, ...headers });
  res.end(req.method === 'HEAD' ? undefined : buf);
}

function sendHtml(req, res, status, html, nonce, extra = {}) {
  send(req, res, status, html, {
    'Content-Type': 'text/html; charset=utf-8',
    ...securityHeaders(nonce),
    ...extra,
  });
}

function sendJson(req, res, status, data) {
  send(req, res, status, JSON.stringify(data), {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
}

function log(level, msg, fields = {}) {
  const line = JSON.stringify({ time: new Date().toISOString(), level, service: 'status-lookup', msg, ...fields });
  (level === 'error' ? console.error : console.log)(line);
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

async function handleLookup(req, res, url, nonce) {
  const token = (url.searchParams.get('t') ?? '').trim();

  if (!token) {
    // A slip printed before the token existed: ?o=SB-1042&p=4417
    const oldSlip = url.searchParams.has('o');
    const html = oldSlip
      ? messagePage({
          nonce,
          title: 'This slip is out of date',
          message: 'To keep orders private, its QR code no longer works. Ask the shop for a new slip, or log in to see your orders.',
        })
      : messagePage({
          nonce,
          title: 'Scan the code on your slip',
          message: 'The QR code on your order slip opens your order here. If you lost the slip, ask the shop for a new one.',
        });
    return sendHtml(req, res, oldSlip ? 410 : 200, html, nonce);
  }

  // Only real lookup attempts count against the limit.
  const limit = rateLimit(clientIp(req));
  if (!limit.allowed) {
    const html = messagePage({ nonce, title: 'Too many attempts', message: `Please wait ${limit.retryAfterSec} seconds and try again.` });
    return sendHtml(req, res, 429, html, nonce, { 'Retry-After': String(limit.retryAfterSec) });
  }

  const order = TOKEN_RE.test(token) ? await findOrder(token) : null;
  if (!order) {
    const html = messagePage({
      nonce,
      title: 'Order not found',
      message: 'Scan the QR code on your slip again. If it still does not open, ask the shop for a new slip.',
    });
    return sendHtml(req, res, 404, html, nonce);
  }

  return sendHtml(req, res, 200, orderPage({ nonce, order }), nonce);
}

async function route(req, res, requestId) {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const nonce = randomBytes(16).toString('base64');

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return sendJson(req, res, 405, { error: { code: 'METHOD_NOT_ALLOWED', message: 'Only GET is supported', requestId } });
  }

  switch (url.pathname) {
    case '/health':
      return sendJson(req, res, 200, { status: 'ok', uptime: Math.round(process.uptime()) });
    case '/':
      res.setHeader('Location', '/s');
      return send(req, res, 302, '');
    case '/s':
      return handleLookup(req, res, url, nonce);
    default:
      return sendHtml(req, res, 404, messagePage({ nonce, title: 'Page not found', message: 'Scan the QR code on your order slip again.' }), nonce);
  }
}

// ---------------------------------------------------------------------------
// Server
// ---------------------------------------------------------------------------

const server = http.createServer(async (req, res) => {
  const requestId = randomBytes(4).toString('hex');
  const started = Date.now();
  res.setHeader('X-Request-Id', requestId);

  res.on('finish', () => {
    // Log the path only: the query string holds the secret token.
    const path = (req.url ?? '').split('?')[0];
    log('info', 'request', { requestId, method: req.method, path, status: res.statusCode, ms: Date.now() - started });
  });

  try {
    await route(req, res, requestId);
  } catch (err) {
    log('error', 'unhandled error', { requestId, message: err?.message, stack: err?.stack });
    if (res.headersSent) return res.destroy();
    const nonce = randomBytes(16).toString('base64');
    const html = messagePage({ nonce, title: 'Something went wrong', message: `Please try again in a moment. (ref ${requestId})` });
    sendHtml(req, res, 500, html, nonce);
  }
});

server.headersTimeout = 15_000;
server.requestTimeout = 30_000;

server.listen(PORT, () => {
  log('info', `listening on :${PORT}`);
});

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  log('info', `${signal} received, shutting down`);
  const force = setTimeout(() => process.exit(1), 10_000);
  force.unref();
  server.close(async () => {
    await pool.end().catch(() => {});
    process.exit(0);
  });
  server.closeIdleConnections?.();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
