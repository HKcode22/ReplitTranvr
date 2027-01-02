// Outbound webhooks to an agency's own systems (CRM, Zapier, Make, a middle office).
// Each event is signed (HMAC-SHA256 over "<timestamp>.<body>") so the receiver
// can check it came from travnr. Deliveries are queued privately and retried.
//
// SAFETY: shadow mode is the default and sends nothing (deliveries are held in
// the private queue for review). Real sending needs mode "send" AND
// PILOT_WEBHOOK_SEND_AUTHORIZED=YES, which the agency's data owner and the team
// must agree to first. Alert events carry the advisor card's research-only
// wording and level, never the raw model percentages, traveler names or contacts.
import { createHmac, randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { readPrivateJson, updatePrivateJson, canonicalUtc, plainObject } from './private-file.mjs';
import { validAgencyId } from './api-keys.mjs';
import { lookup as dnsLookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';
import { readBookings, watchedFlight } from './bookings.mjs';
import { readJson, readJsonl } from '../live/store.mjs';

export const EVENT_TYPES = ['booking.created', 'booking.updated', 'booking.cancelled', 'alert.level_changed'];
const RETRY_MINUTES = [1, 5, 30, 120, 360];
const MAX_ATTEMPTS = RETRY_MINUTES.length + 1;
const MAX_QUEUE = 5000;
const EMPTY_HOOKS = () => ({ schema: 'travnr-agency-webhooks-v1', endpoints: [] });
const EMPTY_QUEUE = () => ({ schema: 'travnr-webhook-queue-v1', deliveries: [] });

export function checkEndpointUrl(url) {
  let u;
  try { u = new URL(url); } catch { throw Error('Webhook URL is not a valid address'); }
  if (u.protocol !== 'https:' || u.username || u.password || u.hash || !u.hostname.includes('.') ||
      /^(localhost|.*\.local|.*\.internal)$/i.test(u.hostname) || /^[0-9.]+$/.test(u.hostname) || u.hostname.startsWith('['))
    throw Error('Webhook URL must be a public https address with a host name and no password');
  return u.toString();
}

// Addresses a webhook must never reach: this machine, private and link-local networks.
const privateNets = new BlockList();
for (const [a, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3]])
  privateNets.addSubnet(a, n, 'ipv4');
for (const [a, n] of [['::', 128], ['::1', 128], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8]]) privateNets.addSubnet(a, n, 'ipv6');
export function isPrivateAddress(address) {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
  const ip = mapped ? mapped[1] : address;
  return !isIP(ip) || privateNets.check(ip, isIP(ip) === 4 ? 'ipv4' : 'ipv6');
}

function checkHooks(d) {
  if (!plainObject(d) || d.schema !== 'travnr-agency-webhooks-v1' || !Array.isArray(d.endpoints) || d.endpoints.length > 50)
    throw Error('Unsupported webhook endpoints file');
  for (const e of d.endpoints)
    if (!plainObject(e) || !/^whe_[0-9a-f]{12}$/.test(e.id) || !validAgencyId(e.agencyId) || typeof e.url !== 'string' ||
        !/^[0-9a-f]{64}$/.test(e.secret) || !Array.isArray(e.events) || !e.events.every(t => EVENT_TYPES.includes(t)) ||
        !canonicalUtc(e.createdUtc) || !(e.disabledUtc === null || canonicalUtc(e.disabledUtc)))
      throw Error('Malformed webhook endpoint');
  return d;
}
function checkQueue(d) {
  if (!plainObject(d) || d.schema !== 'travnr-webhook-queue-v1' || !Array.isArray(d.deliveries) || d.deliveries.length > MAX_QUEUE)
    throw Error('Unsupported webhook queue file');
  for (const q of d.deliveries)
    if (!plainObject(q) || !/^evt_[0-9a-f]{24}$/.test(q.eventId) || !/^whe_[0-9a-f]{12}$/.test(q.endpointId) || !plainObject(q.event) ||
        !['pending', 'held', 'delivered', 'failed'].includes(q.status) || !Number.isSafeInteger(q.attempts) || !canonicalUtc(q.nextAttemptUtc))
      throw Error('Malformed webhook delivery');
  return d;
}

export function addEndpoint(path, { agencyId, url, events = EVENT_TYPES, now = new Date() }) {
  if (!validAgencyId(agencyId)) throw Error('Unknown agency id format');
  if (!Array.isArray(events) || !events.length || !events.every(t => EVENT_TYPES.includes(t))) throw Error('Unknown event type');
  const endpoint = { id: 'whe_' + randomBytes(6).toString('hex'), agencyId, url: checkEndpointUrl(url),
    secret: randomBytes(32).toString('hex'), events: [...new Set(events)], createdUtc: now.toISOString(), disabledUtc: null };
  updatePrivateJson(path, EMPTY_HOOKS, checkHooks, d => ({ next: { ...d, endpoints: [...d.endpoints, endpoint] } }));
  return endpoint; // the secret is shown once to the operator, to give to the agency
}
export function listEndpoints(path) {
  return checkHooks(readPrivateJson(path, EMPTY_HOOKS)).endpoints.map(({ secret, ...rest }) => rest);
}
export function disableEndpoint(path, id, now = new Date()) {
  return updatePrivateJson(path, EMPTY_HOOKS, checkHooks, d => {
    if (!d.endpoints.some(e => e.id === id)) return { result: false };
    return { next: { ...d, endpoints: d.endpoints.map(e => e.id === id && !e.disabledUtc ? { ...e, disabledUtc: now.toISOString() } : e) }, result: true };
  });
}

/** Signature header value: t=<unix seconds>,v1=<hex HMAC-SHA256 of "t.body">. */
export function signPayload(secret, body, t = Math.floor(Date.now() / 1000)) {
  return `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')}`;
}
/** For the receiving side (and tests): checks the header and a 5-minute clock window. */
export function verifySignature(secret, body, header, nowSeconds = Math.floor(Date.now() / 1000), toleranceSeconds = 300) {
  const m = /^t=(\d{1,12}),v1=([0-9a-f]{64})$/.exec(String(header ?? ''));
  if (!m || Math.abs(nowSeconds - Number(m[1])) > toleranceSeconds) return false;
  const want = Buffer.from(createHmac('sha256', secret).update(`${m[1]}.${body}`).digest('hex'), 'hex');
  return timingSafeEqual(want, Buffer.from(m[2], 'hex'));
}

const eventId = parts => 'evt_' + createHash('sha256').update(parts.join('\n')).digest('hex').slice(0, 24);
const bookingRef = b => ({ bookingId: b.bookingId, recordLocator: b.recordLocator, clientId: b.clientId, source: b.source });

/** Event for a booking change from upsertBooking. Same change, same id, so replays don't duplicate. */
export function bookingEvent(result, now = new Date()) {
  const type = { created: 'booking.created', updated: 'booking.updated', cancelled: 'booking.cancelled' }[result.change];
  if (!type) return null;
  const b = result.booking;
  return { id: eventId([type, b.agencyId, b.bookingId, String(b.revision)]), type, createdUtc: now.toISOString(), agencyId: b.agencyId,
    data: { booking: bookingRef(b), status: b.status, revision: b.revision, segments: b.segments,
      segmentsAdded: result.added ?? [], segmentsRemoved: result.removed ?? [] } };
}

/** Puts an event on the queue once for each live endpoint of its agency that wants it. */
export function queueEvent({ hooksPath, queuePath }, event, now = new Date()) {
  if (!event) return 0;
  const endpoints = checkHooks(readPrivateJson(hooksPath, EMPTY_HOOKS)).endpoints
    .filter(e => e.agencyId === event.agencyId && !e.disabledUtc && e.events.includes(event.type));
  if (!endpoints.length) return 0;
  return updatePrivateJson(queuePath, EMPTY_QUEUE, checkQueue, d => {
    const have = new Set(d.deliveries.map(q => q.eventId + q.endpointId));
    const add = endpoints.filter(e => !have.has(event.id + e.id)).map(e => ({ eventId: event.id, endpointId: e.id, event,
      status: 'pending', attempts: 0, nextAttemptUtc: now.toISOString(), lastStatus: null, lastError: null, heldReason: null }));
    if (!add.length) return { result: 0 };
    // Keep the queue bounded: drop the oldest finished deliveries first.
    let deliveries = [...d.deliveries, ...add];
    while (deliveries.length > MAX_QUEUE) {
      const i = deliveries.findIndex(q => q.status === 'delivered' || q.status === 'failed');
      if (i < 0) throw Error('Webhook queue is full of undelivered events');
      deliveries.splice(i, 1);
    }
    return { next: { ...d, deliveries }, result: add.length };
  });
}

/**
 * Works the queue once. mode "shadow" (default): marks due deliveries held and sends
 * nothing. mode "send": needs env PILOT_WEBHOOK_SEND_AUTHORIZED=YES, then POSTs each
 * due delivery with a 10 second limit and retries failures after 1, 5, 30, 120 and
 * 360 minutes. Returns counts. fetchImpl is injectable for tests.
 */
const delivering = new Set(); // one worker per queue in this process
export async function deliverDue(paths, options = {}) {
  if (delivering.has(paths.queuePath)) throw Error('Webhook delivery is already running');
  delivering.add(paths.queuePath);
  try { return await workQueue(paths, options); } finally { delivering.delete(paths.queuePath); }
}
async function workQueue({ hooksPath, queuePath }, { mode = 'shadow', env = process.env, fetchImpl = globalThis.fetch, now = () => new Date(),
  lookup = fetchImpl === globalThis.fetch ? dnsLookup : null } = {}) {
  if (mode === 'send' && env.PILOT_WEBHOOK_SEND_AUTHORIZED !== 'YES')
    throw Error('Webhook sending is not authorized: set PILOT_WEBHOOK_SEND_AUTHORIZED=YES only after the agency and team approve it');
  const hooks = new Map(checkHooks(readPrivateJson(hooksPath, EMPTY_HOOKS)).endpoints.map(e => [e.id, e]));
  const due = checkQueue(readPrivateJson(queuePath, EMPTY_QUEUE)).deliveries
    .filter(q => q.status === 'pending' && Date.parse(q.nextAttemptUtc) <= now().getTime());
  const counts = { due: due.length, delivered: 0, held: 0, retrying: 0, failed: 0 };
  const outcome = new Map();
  for (const q of due) {
    const e = hooks.get(q.endpointId);
    if (!e || e.disabledUtc) { outcome.set(q.eventId + q.endpointId, { status: 'failed', lastError: 'ENDPOINT_DISABLED' }); counts.failed++; continue; }
    if (mode !== 'send') { outcome.set(q.eventId + q.endpointId, { status: 'held', heldReason: 'SHADOW_MODE_NOT_SENT' }); counts.held++; continue; }
    const body = JSON.stringify({ ...q.event, crm: crmActivity(q.event) });
    let status = null, error = null;
    try {
      // A public-looking name can point inside the network. Checked at send time.
      if (lookup && (await lookup(new URL(e.url).hostname, { all: true })).some(a => isPrivateAddress(a.address))) throw Error('PRIVATE_ADDRESS');
      const res = await fetchImpl(e.url, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(10_000),
        headers: { 'content-type': 'application/json', 'user-agent': 'travnr-webhooks/1', 'travnr-event-id': q.eventId,
          'travnr-event-type': q.event.type, 'travnr-signature': signPayload(e.secret, body, Math.floor(now().getTime() / 1000)) }, body });
      status = res.status;
    } catch (err) { error = err?.message === 'PRIVATE_ADDRESS' ? 'PRIVATE_ADDRESS' : err?.name === 'TimeoutError' ? 'TIMEOUT' : 'NETWORK'; }
    const attempts = q.attempts + 1;
    if (status !== null && status >= 200 && status < 300) {
      outcome.set(q.eventId + q.endpointId, { status: 'delivered', attempts, lastStatus: status, lastError: null }); counts.delivered++;
    } else if (attempts >= MAX_ATTEMPTS || (status !== null && status >= 400 && status < 500 && status !== 408 && status !== 429)) {
      outcome.set(q.eventId + q.endpointId, { status: 'failed', attempts, lastStatus: status, lastError: error ?? 'HTTP_' + status }); counts.failed++;
    } else {
      const next = new Date(now().getTime() + RETRY_MINUTES[attempts - 1] * 60_000).toISOString();
      outcome.set(q.eventId + q.endpointId, { status: 'pending', attempts, nextAttemptUtc: next, lastStatus: status, lastError: error ?? 'HTTP_' + status });
      counts.retrying++;
    }
  }
  if (outcome.size) updatePrivateJson(queuePath, EMPTY_QUEUE, checkQueue, d => ({
    next: { ...d, deliveries: d.deliveries.map(q => outcome.has(q.eventId + q.endpointId) ? { ...q, ...outcome.get(q.eventId + q.endpointId) } : q) } }));
  return counts;
}

/** Puts held deliveries back on the queue (after sending is approved). */
export function releaseHeld({ queuePath }, now = new Date()) {
  return updatePrivateJson(queuePath, EMPTY_QUEUE, checkQueue, d => {
    const n = d.deliveries.filter(q => q.status === 'held').length;
    if (!n) return { result: 0 };
    return { next: { ...d, deliveries: d.deliveries.map(q => q.status === 'held' ? { ...q, status: 'pending', heldReason: null, nextAttemptUtc: now.toISOString() } : q) }, result: n };
  });
}

const dayList = (from, to) => { const out = []; for (let d = new Date(from + 'T00:00:00Z'); d.toISOString().slice(0, 10) <= to; d = new Date(d.getTime() + 86_400_000)) out.push(d.toISOString().slice(0, 10)); return out; };

// The feed's flight key is "<carrier><number>|<origin>|<date>". The carrier may be
// the operating airline found by the feed, so number, origin and date are compared.
function sameFlight(key, segment) {
  const [flight, origin, date] = key.split('|');
  if (origin === undefined) return true;
  const w = watchedFlight(segment);
  return flight.replace(/^[A-Z0-9]{2}/, '').replace(/^0+/, '') === w.flightNumber && origin === w.origin && date === w.date;
}

/**
 * Reads the live feed's advisor level changes (alerts/log/<day>.jsonl, as written
 * by server/live/feed.mjs) since the last run and turns those on API bookings into
 * alert.level_changed events. Changes on trips that came from somewhere else (for
 * example the mailbox reader) have no agency ids and are counted, not sent.
 */
export async function alertEvents({ store, bookingsPath, cursorPath }, { now = new Date(), maxDaysBack = 7 } = {}) {
  const today = now.toISOString().slice(0, 10);
  const cursor = readPrivateJson(cursorPath, () => ({ schema: 'travnr-webhook-alert-cursor-v1', day: null, line: 0 }));
  if (!plainObject(cursor) || cursor.schema !== 'travnr-webhook-alert-cursor-v1') throw Error('Unsupported alert cursor file');
  const earliest = new Date(now.getTime() - maxDaysBack * 86_400_000).toISOString().slice(0, 10);
  const start = cursor.day && cursor.day >= earliest ? cursor.day : earliest;
  const byTrip = new Map(readBookings(bookingsPath).map(b => [b.tripId, b]));
  const cards = (await readJson(store, 'alerts/current.json', {})) ?? {};
  const events = []; let skipped = 0, lastDay = start, lastLine = cursor.day === start ? cursor.line : 0;
  for (const day of dayList(start, today)) {
    const rows = await readJsonl(store, `alerts/log/${day}.jsonl`);
    const from = day === cursor.day ? cursor.line : 0;
    rows.slice(from).forEach((row, k) => {
      const [tripId, idx, ...rest] = String(row.id ?? '').split(':');
      const b = byTrip.get(tripId), flightIndex = Number(idx);
      // A cancelled booking gets no alerts, and an alert logged before an
      // itinerary change must not be attached to the flight now at that position.
      if (!b || b.status !== 'confirmed' || !Number.isSafeInteger(flightIndex) || !b.segments[flightIndex] ||
          !sameFlight(rest.join(':'), b.segments[flightIndex])) { skipped++; return; }
      const card = cards[`${tripId}:${flightIndex}`];
      const seg = b.segments[flightIndex];
      events.push({ id: eventId(['alert.level_changed', row.id, String(row.at), String(row.from), String(row.to)]),
        type: 'alert.level_changed', createdUtc: now.toISOString(), agencyId: b.agencyId,
        data: { booking: bookingRef(b), segmentIndex: flightIndex, flight: seg, fromLevel: row.from ?? null, toLevel: row.to,
          changedUtc: Number.isFinite(row.at) ? new Date(row.at).toISOString() : null,
          researchOnly: true, qualifiedLivePrediction: false,
          headline: card?.headline ?? null, reasons: Array.isArray(card?.reasons) ? card.reasons.slice(0, 4) : [],
          actions: Array.isArray(card?.actions) ? card.actions : [] } });
    });
    lastDay = day; lastLine = rows.length;
  }
  return { events, skipped, cursor: { schema: 'travnr-webhook-alert-cursor-v1', day: lastDay, line: lastLine } };
}

/**
 * A plain CRM activity (task or note) for one event, shaped so a Zapier/Make step or
 * a later HubSpot, Salesforce or Concur adapter can post it as is.
 */
export function crmActivity(event) {
  const d = event.data, ref = d.booking;
  const who = [ref.recordLocator && `record ${ref.recordLocator}`, `booking ${ref.bookingId}`].filter(Boolean).join(', ');
  const legs = segs => segs.map(s => `${s.carrier}${s.flightNumber} ${s.origin}-${s.dest} ${s.date} ${s.departureLocal}`).join('; ');
  let subject, body, kind = 'note';
  if (event.type === 'alert.level_changed') {
    const f = d.flight; kind = d.toLevel === 'act' ? 'task' : 'note';
    subject = `travnr ${d.toLevel === 'act' ? 'Act now' : d.toLevel === 'watch' ? 'Watch' : d.toLevel}: ${f.carrier}${f.flightNumber} ${f.origin}-${f.dest} ${f.date} (${who})`;
    body = [d.headline, ...d.reasons.map(r => '- ' + r), '', 'Suggested steps:', ...d.actions.map(a => '- ' + a),
      '', 'Research-only score, not a validated live probability.'].filter(x => x !== null).join('\n');
  } else {
    subject = `travnr ${event.type.split('.')[1]}: ${who}`;
    body = event.type === 'booking.cancelled' ? 'travnr stopped watching this booking.'
      : `travnr is watching ${legs(d.segments)}.` + (d.segmentsRemoved.length ? ` No longer watching ${legs(d.segmentsRemoved)}.` : '');
  }
  return { kind, subject: subject.slice(0, 250), body, externalIds: { bookingId: ref.bookingId, recordLocator: ref.recordLocator, clientId: ref.clientId },
    eventId: event.id, eventType: event.type };
}
