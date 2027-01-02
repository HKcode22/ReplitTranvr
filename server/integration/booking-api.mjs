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
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { withBookingIndexWrite } from '../booking/booking-index-transaction.mjs';
import { verifyApiKey } from './api-keys.mjs';
import { findBooking, publicBooking, writeWatchlist, BookingInputError, readBookingRequest, commitBookingRequest, completeBookingRequest, pendingBookingRequests, bookingMonitoring } from './bookings.mjs';
import { bookingEvent, queueEvent } from './webhooks.mjs';
import { resolve } from 'node:path';

const BODY_LIMIT = 64 * 1024;
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/;

export function integrationPaths(env = process.env) {
  const dir = resolve(env.PILOT_INTEGRATION_DIR || 'pilot-private/integration');
  return {
    keysPath: resolve(dir, 'api-keys.json'), bookingsPath: resolve(dir, 'bookings.json'),
    hooksPath: resolve(dir, 'webhooks.json'), queuePath: resolve(dir, 'webhook-queue.json'),
    cursorPath: resolve(dir, 'alert-cursor.json'), requestLockPath: resolve(dir, 'booking-request'), watchlistPath: resolve(env.PILOT_INTEGRATION_WATCHLIST || resolve(dir, 'watchlist.json')),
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
    const chunks = []; let size = 0, settled=false;
    const cleanup=()=>{clearTimeout(timer);req.off('data',onData);req.off('end',onEnd);req.off('aborted',onAbort);req.off('error',onError);};
    const reject=code=>{if(settled)return;settled=true;cleanup();req.pause();fail(new BookingInputError(code));};
    const onData=c=>{size+=c.length;if(size>BODY_LIMIT)reject('TOO_LARGE');else chunks.push(c);};
    const onEnd=()=>{if(settled)return;settled=true;cleanup();ok(Buffer.concat(chunks));};
    const onAbort=()=>reject('READ'),onError=()=>reject('READ');
    const timer=setTimeout(()=>reject('BODY_TIMEOUT'),10000);timer.unref();
    req.on('data',onData);req.once('end',onEnd);req.once('aborted',onAbort);req.once('error',onError);
    const declared=req.headers['content-length'];
    if(declared!==undefined&&Number(declared)>BODY_LIMIT)reject('TOO_LARGE');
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

// All effects here are local private-file projections; no network sending.
function finishResult(paths,result,at,now) {
  if (result.change === 'unknown_cancel') return {status:404,body:{error:'NOT_FOUND'}};
  if (result.change === 'stale') return {status:409,body:{error:'STALE_REVISION',heldRevision:result.booking.revision}};
  const event = bookingEvent(result,at);
  const queued = event ? queueEvent(paths,event,now()) : 0;
  const watch = ['created','updated','cancelled'].includes(result.change)
    ? writeWatchlist(paths.watchlistPath,{bookingsPath:paths.bookingsPath,mailboxTripsPath:paths.mailboxTripsPath,today:now()}) : null;
  const monitoring=bookingMonitoring(result.booking,{...paths,today:now()});
  return {status:result.change==='created'?201:200,body:{change:result.change,booking:publicBooking(result.booking),
    webhooksQueued:queued,watching:monitoring.projected,monitoring,watchlistTrips:watch?.written??null}};
}
function finishReceipt(paths,r,now) {
  const response=finishResult(paths,r.result,new Date(r.at),now);
  return completeBookingRequest(paths.bookingsPath,{key:r.key,fingerprint:r.fingerprint,agencyId:r.agencyId,response});
}
// Caller owns the same request lock as HTTP mutations. Stored commit order is
// preserved, not reconstructed from clocks. A failure stops later effects.
function drainLocked(paths,now) {
  const pending=pendingBookingRequests(paths.bookingsPath);let recovered=0;
  for(const r of pending){
    finishReceipt(paths,r,now);recovered++;
  }
  return {pendingBefore:pending.length,recovered,pendingAfter:0,networkCalls:0};
}
export function recoverPendingBookingRequests(paths,{now=()=>new Date()}={}) {
  return withBookingIndexWrite(paths.requestLockPath??paths.bookingsPath+'.requests',()=>drainLocked(paths,now));
}

// Checking a key is deliberately slow, so guesses are counted per address and
// refused before that work once there are too many in a minute.
function failureLimiter(perMinute = 20) {
  const fails = new Map();
  const slot = (ip, now) => { const w = Math.floor(now / 60_000); let f = fails.get(ip);
    if (!f || f.w !== w) { if (fails.size > 10_000) fails.clear(); f = { w, n: 0 }; fails.set(ip, f); } return f; };
  return { blocked: (ip, now) => slot(ip, now).n >= perMinute, record: (ip, now) => { slot(ip, now).n++; } };
}

export function createBookingApi({ env = process.env, paths = integrationPaths(env), now = () => new Date() } = {}) {
  const idKey = env.PILOT_INTEGRATION_ID_KEY;
  if (typeof idKey !== 'string' || idKey.length < 32) throw Error('Set PILOT_INTEGRATION_ID_KEY (32+ random characters) in Secrets');
  const allow = rateLimiter();
  const guesses = failureLimiter();

  return createServer({headersTimeout:15000,requestTimeout:20000,keepAliveTimeout:5000,maxHeaderSize:8192},async (req, res) => {
    try {
      const url = new URL(req.url, 'http://local');
      if (req.method === 'GET' && url.pathname === '/v1/health') return send(res, 200, { ok: true });
      const ip = req.socket.remoteAddress ?? '';
      if (guesses.blocked(ip, now().getTime())) return send(res, 429, { error: 'RATE_LIMITED' }, { 'retry-after': '60' });
      const auth = /^Bearer (\S+)$/.exec(req.headers.authorization ?? '');
      const who = auth ? verifyApiKey(paths.keysPath, auth[1]) : null;
      if (!who && auth) guesses.record(ip, now().getTime());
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
        if(!b)return send(res,404,{error:'NOT_FOUND'});
        const monitoring=bookingMonitoring(b,{...paths,today:now()});
        return send(res,200,{booking:publicBooking(b),watching:monitoring.projected,monitoring});
      }
      if (req.method !== 'POST' || (bookingId && !m[2]) || (!bookingId && m[2])) return send(res, 405, { error: 'METHOD' });
      if (!who.scopes.includes('bookings:write')) return send(res, 403, { error: 'FORBIDDEN' });
      if (!/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type'] ?? '')) return send(res, 415, { error: 'CONTENT_TYPE' });
      const idem = req.headers['idempotency-key'];
      if (idem !== undefined && !/^[A-Za-z0-9._:-]{8,80}$/.test(idem)) return send(res, 400, { error: 'IDEMPOTENCY_KEY' });
      const raw = await readBody(req);
      // Auth can be revoked while the client is streaming its request body.
      const current=verifyApiKey(paths.keysPath,auth[1]);
      if(!current||current.keyId!==who.keyId||current.agencyId!==who.agencyId)return send(res,401,{error:'UNAUTHORIZED'},{'www-authenticate':'Bearer'});
      if(!current.scopes.includes('bookings:write'))return send(res,403,{error:'FORBIDDEN'});
      // The HMAC key scopes replay to the authenticated key and agency;
      // exact bytes and route bind the request. All effect recovery is local.
      const replayKey = idem ? createHmac('sha256', idKey).update(JSON.stringify([who.agencyId,who.keyId,idem])).digest('hex') : randomBytes(32).toString('hex');
      const fingerprint = createHash('sha256').update(JSON.stringify([req.method, bookingId, Boolean(m[2])])).update('\0').update(raw).digest('hex');
      const reply = withBookingIndexWrite(paths.requestLockPath ?? paths.bookingsPath+'.requests', () => {
        let receipt = idem ? readBookingRequest(paths.bookingsPath,replayKey,who.agencyId) : null;
        const replayed = Boolean(receipt);
        if (receipt && receipt.fingerprint !== fingerprint) return {status:409,body:{error:'IDEMPOTENCY_CONFLICT'}};
        if (receipt?.response) return {...receipt.response,replayed:true};
        // Before accepting a new mutation, finish older committed effects.
        // A broken projection must not allow a newer mutation to overtake it.
        if (!receipt) {
          try { drainLocked(paths,now); }
          catch { return {status:503,body:{error:'PENDING_EFFECTS_HOLD'}}; }
        }
        let result;
        if (!receipt) {
          let input;
          if (m[2]) {
            const extra = raw.length ? parseJson(raw) : {};
            if (extra === null || typeof extra !== 'object' || Array.isArray(extra) || Object.keys(extra).some(k => k !== 'revision'))
              throw new BookingInputError('UNSUPPORTED_FIELD');
            input = { bookingId, status: 'cancelled', ...extra };
            const held = findBooking(paths.bookingsPath, who.agencyId, bookingId);
            if (held) input.source = held.source;
          } else input = parseJson(raw);
          const args = {agencyId:who.agencyId,idKey,input,now:now()};
          receipt = commitBookingRequest(paths.bookingsPath,args,{key:replayKey,fingerprint,anonymous:!idem});
          if (receipt.fingerprint !== fingerprint) return {status:409,body:{error:'IDEMPOTENCY_CONFLICT'}};
          result = receipt.result;
        } else result = receipt.result;
        const response=receipt?finishReceipt(paths,receipt,now):finishResult(paths,result,now(),now);
        return {...response,replayed};
      });
      return send(res,reply.status,reply.body,reply.replayed?{'idempotent-replay':'true'}:{});

    } catch (e) {
      if (e instanceof BookingInputError) {
        if(res.destroyed||req.aborted)return;
        const closed=['TOO_LARGE','BODY_TIMEOUT','READ'].includes(e.code);
        return send(res,e.code==='TOO_LARGE'?413:e.code==='BODY_TIMEOUT'?408:400,{error:e.code},closed?{'connection':'close'}:{});
      }
      if (String(e?.message).startsWith('BOOKING_RECEIPT_CAPACITY')) return send(res, 503, {error:'RECEIPT_CAPACITY_HOLD'});
      if (String(e?.message).startsWith('BOOKING_INDEX_BUSY')) return send(res, 503, { error: 'BUSY' }, { 'retry-after': '2' });
      console.error('[booking-api] internal error');
      return send(res, 500, { error: 'INTERNAL' });
    }
  });
}
