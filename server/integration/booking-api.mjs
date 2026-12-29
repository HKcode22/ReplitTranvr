// Agency booking API: lets an agency's system (or its developer, or a Zapier/Make
// step) push bookings into travnr with an API key, instead of one flight at a time.
//
//   POST /v1/bookings                      create or update one booking (JSON body)
//   POST /v1/bookings/{bookingId}/cancel   stop watching a booking
//   GET  /v1/bookings/{bookingId}          what travnr holds for it
//   GET  /v1/health                        liveness, no key needed
//
// Authorization: Bearer tvk_... ; optional Idempotency-Key header on POST.
// Listens on 127.0.0.1 unless BOOKING_API_HOST says otherwise; put it behind an
// https deployment before any agency uses it. Errors are short codes, never echoes.
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { verifyApiKey } from './api-keys.mjs';
import { upsertBooking, findBooking, publicBooking, writeWatchlist, BookingInputError } from './bookings.mjs';
import { bookingEvent, queueEvent } from './webhooks.mjs';
import { resolve } from 'node:path';

const BODY_LIMIT = 64 * 1024;
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/;

export function integrationPaths(env = process.env) {
  const dir = resolve(env.PILOT_INTEGRATION_DIR || 'pilot-private/integration');
  return {
    keysPath: resolve(dir, 'api-keys.json'), bookingsPath: resolve(dir, 'bookings.json'),
    hooksPath: resolve(dir, 'webhooks.json'), queuePath: resolve(dir, 'webhook-queue.json'),
    cursorPath: resolve(dir, 'alert-cursor.json'), watchlistPath: resolve(env.PILOT_INTEGRATION_WATCHLIST || resolve(dir, 'watchlist.json')),
    mailboxTripsPath: env.PILOT_INTEGRATION_MERGE_MAILBOX ? resolve(env.PILOT_INTEGRATION_MERGE_MAILBOX) : null,
  };
}

function send(res, status, body, extra = {}) {
  const text = JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store',
    'x-content-type-options': 'nosniff', 'content-length': Buffer.byteLength(text), ...extra });
  res.end(text);
}

function readBody(req) {
  return new Promise((ok, fail) => {
    const chunks = []; let size = 0;
    req.on('data', c => { size += c.length; if (size > BODY_LIMIT) { fail(new BookingInputError('TOO_LARGE')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => ok(Buffer.concat(chunks)));
    req.on('error', () => fail(new BookingInputError('READ')));
  });
}
function parseJson(buf) {
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { throw new BookingInputError('UTF8'); }
  try { return JSON.parse(text); } catch { throw new BookingInputError('JSON'); }
}

/** Small per-key limit: 120 requests a minute. */
function rateLimiter(perMinute = 120) {
  const hits = new Map();
  return (key, now) => {
    const w = Math.floor(now / 60_000), h = hits.get(key);
    if (!h || h.w !== w) { hits.set(key, { w, n: 1 }); return true; }
    return ++h.n <= perMinute;
  };
}

export function createBookingApi({ env = process.env, paths = integrationPaths(env), now = () => new Date() } = {}) {
  const idKey = env.PILOT_INTEGRATION_ID_KEY;
  if (typeof idKey !== 'string' || idKey.length < 32) throw Error('Set PILOT_INTEGRATION_ID_KEY (32+ random characters) in Secrets');
  const allow = rateLimiter();
  const replay = new Map(); // `${keyId}:${Idempotency-Key}` -> {status, body}, for this process only

  const afterChange = result => {
    const event = bookingEvent(result, now());
    const queued = event ? queueEvent(paths, event, now()) : 0;
    const watch = ['created', 'updated', 'cancelled'].includes(result.change)
      ? writeWatchlist(paths.watchlistPath, { bookingsPath: paths.bookingsPath, mailboxTripsPath: paths.mailboxTripsPath, today: now() }) : null;
    return { queued, watch };
  };

  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://local');
      if (req.method === 'GET' && url.pathname === '/v1/health') return send(res, 200, { ok: true });
      const auth = /^Bearer (\S+)$/.exec(req.headers.authorization ?? '');
      const who = auth ? verifyApiKey(paths.keysPath, auth[1]) : null;
      if (!who) return send(res, 401, { error: 'UNAUTHORIZED' }, { 'www-authenticate': 'Bearer' });
      if (!allow(who.keyId, now().getTime())) return send(res, 429, { error: 'RATE_LIMITED' }, { 'retry-after': '60' });
      const m = /^\/v1\/bookings(?:\/([^/]+)(\/cancel)?)?$/.exec(url.pathname);
      if (!m) return send(res, 404, { error: 'NOT_FOUND' });
      let bookingId;
      try { bookingId = m[1] !== undefined ? decodeURIComponent(m[1]) : null; }
      catch { return send(res, 400, { error: 'BOOKING_ID' }); }
      if (bookingId !== null && !ID.test(bookingId)) return send(res, 400, { error: 'BOOKING_ID' });

      if (req.method === 'GET' && bookingId && !m[2]) {
        if (!who.scopes.includes('bookings:read')) return send(res, 403, { error: 'FORBIDDEN' });
        const b = findBooking(paths.bookingsPath, who.agencyId, bookingId);
        return b ? send(res, 200, { booking: publicBooking(b) }) : send(res, 404, { error: 'NOT_FOUND' });
      }
      if (req.method !== 'POST' || (bookingId && !m[2]) || (!bookingId && m[2])) return send(res, 405, { error: 'METHOD' });
      if (!who.scopes.includes('bookings:write')) return send(res, 403, { error: 'FORBIDDEN' });
      if (!/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type'] ?? '')) return send(res, 415, { error: 'CONTENT_TYPE' });
      const idem = req.headers['idempotency-key'];
      if (idem !== undefined && !/^[A-Za-z0-9._:-]{8,80}$/.test(idem)) return send(res, 400, { error: 'IDEMPOTENCY_KEY' });
      const raw = await readBody(req);
      const replayKey = idem ? `${who.keyId}:${idem}` : null;
      // Bind a replay to the exact request route and bytes, not merely the
      // key. Do not echo the fingerprint or cached response on conflict.
      const fingerprint = createHash('sha256').update(JSON.stringify([req.method, bookingId, Boolean(m[2])])).update('\0').update(raw).digest('hex');
      if (replayKey && replay.has(replayKey)) {
        const r = replay.get(replayKey);
        if (r.fingerprint !== fingerprint) return send(res, 409, { error: 'IDEMPOTENCY_CONFLICT' });
        return send(res, r.status, r.body, { 'idempotent-replay': 'true' });
      }

      let input;
      if (m[2]) {
        const extra = raw.length ? parseJson(raw) : {};
        if (extra === null || typeof extra !== 'object' || Array.isArray(extra) || Object.keys(extra).some(k => k !== 'revision'))
          throw new BookingInputError('UNSUPPORTED_FIELD');
        input = { bookingId, status: 'cancelled', ...extra };
        const held = findBooking(paths.bookingsPath, who.agencyId, bookingId);
        if (held) input.source = held.source;
      } else input = parseJson(raw);

      const result = upsertBooking(paths.bookingsPath, { agencyId: who.agencyId, idKey, input, now: now() });
      let status, body;
      if (result.change === 'unknown_cancel') { status = 404; body = { error: 'NOT_FOUND' }; }
      else if (result.change === 'stale') { status = 409; body = { error: 'STALE_REVISION', heldRevision: result.booking.revision }; }
      else {
        const { queued, watch } = afterChange(result);
        status = result.change === 'created' ? 201 : 200;
        body = { change: result.change, booking: publicBooking(result.booking), webhooksQueued: queued,
          watching: result.booking.status === 'confirmed', watchlistTrips: watch?.written ?? null };
      }
      if (replayKey) { replay.set(replayKey, { status, body, fingerprint }); if (replay.size > 5000) replay.delete(replay.keys().next().value); }
      return send(res, status, body);
    } catch (e) {
      if (e instanceof BookingInputError) return send(res, e.code === 'TOO_LARGE' ? 413 : 400, { error: e.code });
      if (String(e?.message).startsWith('BOOKING_INDEX_BUSY')) return send(res, 503, { error: 'BUSY' }, { 'retry-after': '2' });
      console.error('[booking-api] internal error');
      return send(res, 500, { error: 'INTERNAL' });
    }
  });
}
