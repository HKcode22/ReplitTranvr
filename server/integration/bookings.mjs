// Agency bookings pushed by API: validation, change handling and the private store.
// The agency sends its own booking id (and, if it wants them echoed back to its
// CRM, the record locator and its CRM client id) plus the flight segments.
// Traveler names, emails, phones, tickets and payment details are refused:
// the agency's CRM already has them and matches on its own ids.
import { createHmac, createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { localParts, addDays } from '../live/util.mjs';
import { readPrivateJson, updatePrivateJson, writePrivateJson, canonicalUtc, plainObject } from './private-file.mjs';
import { validAgencyId } from './api-keys.mjs';
import { readMailboxTrips } from '../booking/mailbox/intake.mjs';

export const SOURCES = ['travelport', 'sabre', 'amadeus', 'concur', 'email', 'manual', 'other'];
// Booked (marketing) flight plus local wall-clock times, as before.
const BASE_FIELDS = ['carrier', 'flightNumber', 'date', 'origin', 'dest', 'departureLocal', 'arrivalLocal'];
// Optional identity and timing detail the execution plan asks intake to carry:
// the operating flight of a codeshare, each airport's IANA time zone, the arrival
// date when the agency knows it, and the agency system's own schedule version.
const OPTIONAL_FIELDS = ['operatingCarrier', 'operatingFlightNumber', 'originTimeZone', 'destTimeZone', 'arrivalDate', 'scheduleVersion'];
const SEGMENT_FIELDS = [...BASE_FIELDS, ...OPTIONAL_FIELDS];
const STORED_FIELDS = [...SEGMENT_FIELDS, 'codeshare', 'departureUtc', 'arrivalUtc', 'arrivalDateKnown', 'scheduleHash'];
const BOOKING_FIELDS = ['bookingId', 'recordLocator', 'clientId', 'source', 'status', 'revision', 'segments'];
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/;
const VERSION = /^[A-Za-z0-9][A-Za-z0-9._:+-]{0,63}$/;
const LOCATOR = /^[A-Z0-9]{5,8}$/;
const CLOCK = /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/;
const IATA = /^[A-Z]{3}$/;
const CARRIER = /^[A-Z0-9]{2,3}$/;
const MAX_BOOKINGS = 2000, MAX_HISTORY = 20, MAX_WATCH = 200;
const EMPTY = () => ({ schema: 'travnr-agency-bookings-v2', bookings: [] });

export class BookingInputError extends Error {
  constructor(code) { super(code); this.code = code; }
}
const bad = code => { throw new BookingInputError(code); };

function validDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
function validZone(tz) {
  if (typeof tz !== 'string' || !/^[A-Za-z][A-Za-z0-9_+/-]{1,63}$/.test(tz) || !tz.includes('/')) return false;
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch { return false; }
}
const flightDigits = v => v.replace(/^0+(?=\d)/, '');
const dayAfter = (date, n) => addDays(date, n);

/** Refuse nonexistent and ambiguous wall clocks rather than invent a flight instant.
 * For supported modern US airport zones, offsets on either side of the local day
 * cover the transition; verify each candidate by an exact local round-trip.
 */
function wallToUtc(date, clock, tz) {
  const wall = Date.parse(`${date}T${clock}:00Z`);
  const offsets = new Set();
  for (const delta of [-36, -24, -12, 0, 12, 24, 36]) {
    const probe = wall + delta * 3_600_000;
    const p = localParts(probe, tz);
    const local = new Date(0);
    local.setUTCFullYear(p.year, p.month - 1, p.day);
    local.setUTCHours(p.hour, p.minute, p.second, 0);
    offsets.add(local.getTime() - probe);
  }
  const candidates = [...offsets].map(offset => wall - offset).filter(t => {
    const p = localParts(t, tz);
    const local = new Date(0);
    local.setUTCFullYear(p.year, p.month - 1, p.day);
    local.setUTCHours(p.hour, p.minute, p.second, 0);
    return local.getTime() === wall;
  });
  if (!candidates.length) bad('LOCAL_TIME_DOES_NOT_EXIST');
  if (candidates.length !== 1) bad('LOCAL_TIME_AMBIGUOUS');
  return new Date(candidates[0]).toISOString();
}

export function checkSegment(f) {
  if (!plainObject(f) || Object.keys(f).some(k => !SEGMENT_FIELDS.includes(k)) || !BASE_FIELDS.every(k => typeof f[k] === 'string') ||
      OPTIONAL_FIELDS.some(k => f[k] !== undefined && f[k] !== null && typeof f[k] !== 'string'))
    bad('SEGMENT_FIELDS');
  const up = v => (v ?? null) === null ? null : v.trim().toUpperCase();
  const s = Object.fromEntries(BASE_FIELDS.map(k => [k, f[k].trim().toUpperCase()]));
  s.flightNumber = flightDigits(s.flightNumber);
  if (!CARRIER.test(s.carrier) || !/^[0-9]{1,4}$/.test(s.flightNumber) || Number(s.flightNumber) === 0 ||
      !validDate(s.date) || !IATA.test(s.origin) || !IATA.test(s.dest) || s.origin === s.dest ||
      !CLOCK.test(s.departureLocal) || !CLOCK.test(s.arrivalLocal)) bad('SEGMENT_VALUES');
  let opC = up(f.operatingCarrier), opN = f.operatingFlightNumber == null ? null : flightDigits(f.operatingFlightNumber.trim());
  if ((opC === null) !== (opN === null)) bad('OPERATING_FLIGHT');
  if (opC !== null && (!CARRIER.test(opC) || !/^[0-9]{1,4}$/.test(opN) || Number(opN) === 0)) bad('OPERATING_FLIGHT');
  if (opC === s.carrier && opN === s.flightNumber) { opC = null; opN = null; } // same flight, not a codeshare
  s.operatingCarrier = opC; s.operatingFlightNumber = opN; s.codeshare = opC !== null;
  const zo = f.originTimeZone ?? null, zd = f.destTimeZone ?? null;
  if ((zo !== null && !validZone(zo)) || (zd !== null && !validZone(zd))) bad('TIME_ZONE');
  s.originTimeZone = zo; s.destTimeZone = zd;
  const ad = f.arrivalDate ?? null;
  if (ad !== null && (!validDate(ad) || ad < s.date || ad > dayAfter(s.date, 2))) bad('ARRIVAL_DATE');
  s.arrivalDate = ad; s.arrivalDateKnown = ad !== null;
  const sv = f.scheduleVersion ?? null;
  if (sv !== null && !VERSION.test(sv)) bad('SCHEDULE_VERSION');
  s.scheduleVersion = sv;
  s.departureUtc = zo ? wallToUtc(s.date, s.departureLocal, zo) : null;
  // No arrival instant is invented: it needs the agency's arrival date and the destination zone.
  s.arrivalUtc = zd && ad ? wallToUtc(ad, s.arrivalLocal, zd) : null;
  if (s.departureUtc && s.arrivalUtc && Date.parse(s.arrivalUtc) <= Date.parse(s.departureUtc)) bad('ARRIVAL_BEFORE_DEPARTURE');
  s.scheduleHash = createHash('sha256').update(JSON.stringify(SEGMENT_FIELDS.map(k => s[k] ?? null))).digest('hex').slice(0, 16);
  return Object.fromEntries(STORED_FIELDS.map(k => [k, s[k] ?? null]));
}
const inputOf = seg => Object.fromEntries(SEGMENT_FIELDS.map(k => [k, seg[k]]).filter(([, v]) => v !== null));
/** The flight the live feed should watch: the operating flight of a codeshare. */
export const watchedFlight = s => ({ carrier: s.operatingCarrier ?? s.carrier, flightNumber: s.operatingFlightNumber ?? s.flightNumber,
  date: s.date, origin: s.origin, dest: s.dest, departureLocal: s.departureLocal, arrivalLocal: s.arrivalLocal });

/** Validates an agency's booking body. Throws BookingInputError with a short code. */
export function checkBookingInput(body) {
  if (!plainObject(body)) bad('BODY');
  if (Object.keys(body).some(k => !BOOKING_FIELDS.includes(k))) bad('UNSUPPORTED_FIELD');
  if (typeof body.bookingId !== 'string' || !ID.test(body.bookingId)) bad('BOOKING_ID');
  const recordLocator = body.recordLocator ?? null;
  if (recordLocator !== null && (typeof recordLocator !== 'string' || !LOCATOR.test(recordLocator))) bad('RECORD_LOCATOR');
  const clientId = body.clientId ?? null;
  if (clientId !== null && (typeof clientId !== 'string' || !ID.test(clientId))) bad('CLIENT_ID');
  const source = body.source ?? 'other';
  if (!SOURCES.includes(source)) bad('SOURCE');
  const status = body.status ?? 'confirmed';
  if (!['confirmed', 'cancelled'].includes(status)) bad('STATUS');
  const revision = body.revision ?? null;
  if (revision !== null && (!Number.isSafeInteger(revision) || revision < 1)) bad('REVISION');
  let segments = [];
  if (status === 'confirmed') {
    if (!Array.isArray(body.segments) || body.segments.length < 1 || body.segments.length > 12) bad('SEGMENTS');
    segments = body.segments.map(checkSegment);
    const keys = segments.map(s => { const w = watchedFlight(s); return `${w.carrier}${w.flightNumber} ${w.date} ${w.origin}`; });
    if (new Set(keys).size !== keys.length) bad('DUPLICATE_SEGMENT');
    // Local wall times are incomparable across time zones. Only order by
    // agency-supplied IANA-zone-derived UTC instants when every origin zone is
    // known; otherwise preserve agency order, never guess the missing clock.
    if (segments.every(s => s.departureUtc !== null))
      segments.sort((a, b) => a.departureUtc.localeCompare(b.departureUtc));
  } else if (body.segments !== undefined && (!Array.isArray(body.segments) || body.segments.length)) bad('SEGMENTS');
  return { bookingId: body.bookingId, recordLocator, clientId, source, status, revision, segments };
}

export function tripIdFor(idKey, agencyId, bookingId) {
  if (typeof idKey !== 'string' || idKey.length < 32) throw Error('PILOT_INTEGRATION_ID_KEY must be at least 32 characters');
  return createHmac('sha256', idKey).update(`travnr-agency-booking-v1\n${agencyId}\n${bookingId}`).digest('hex').slice(0, 24);
}

// Re-deriving every segment on every read grows with the store. A stored segment
// that has already passed is recognised by its exact content; any change rechecks.
const verifiedSegments = new Set();
const MAX_VERIFIED = 50_000;
function segmentIsCanonical(seg) {
  const key = JSON.stringify(seg);
  if (verifiedSegments.has(key)) return true;
  if (Object.keys(seg).length !== STORED_FIELDS.length ||
      JSON.stringify(checkSegment(inputOf(seg))) !== JSON.stringify(Object.fromEntries(STORED_FIELDS.map(k => [k, seg[k]])))) return false;
  if (verifiedSegments.size >= MAX_VERIFIED) verifiedSegments.clear();
  verifiedSegments.add(key);
  return true;
}

function checkStore(data) {
  if (!plainObject(data) || data.schema !== 'travnr-agency-bookings-v2' || !Array.isArray(data.bookings) || data.bookings.length > MAX_BOOKINGS)
    throw Error('Unsupported agency bookings file');
  for (const b of data.bookings) {
    if (!plainObject(b) || !validAgencyId(b.agencyId) || !ID.test(b.bookingId) || !/^[0-9a-f]{24}$/.test(b.tripId) ||
        !['confirmed', 'cancelled'].includes(b.status) || !SOURCES.includes(b.source) || !Number.isSafeInteger(b.revision) ||
        !canonicalUtc(b.receivedUtc) || !canonicalUtc(b.updatedUtc) || !Array.isArray(b.segments) || !Array.isArray(b.history))
      throw Error('Malformed agency booking record');
    for (const seg of b.segments) {
      if (!plainObject(seg) || !segmentIsCanonical(seg))
        throw Error('Malformed agency booking segment');
    }
  }
  const keys = data.bookings.map(b => `${b.agencyId}\n${b.bookingId}`);
  if (new Set(keys).size !== keys.length || new Set(data.bookings.map(b => b.tripId)).size !== keys.length)
    throw Error('Duplicate agency booking identity');
  checkRequests(data);
  return data;
}

const segKey = s => s.scheduleHash;
function segmentChanges(before, after) {
  const a = new Set(before.map(segKey)), b = new Set(after.map(segKey));
  return { added: after.filter(s => !a.has(segKey(s))), removed: before.filter(s => !b.has(segKey(s))) };
}

/**
 * Creates, updates or cancels one booking. Returns
 * {change: created|updated|cancelled|unchanged|stale, booking, added, removed}.
 * A revision lower than the one held is refused as stale (out-of-order delivery).
 * Without revisions, the latest delivery wins.
 */
function changeBooking(data, { agencyId, idKey, input, now = new Date() }) {
  const b = checkBookingInput(input);
  const at = now.toISOString();
  const tripId = tripIdFor(idKey, agencyId, b.bookingId);
    const i = data.bookings.findIndex(x => x.agencyId === agencyId && x.bookingId === b.bookingId);
    const old = i >= 0 ? data.bookings[i] : null;
    if (!old && b.status === 'cancelled') return { result: { change: 'unknown_cancel', booking: null } };
    if (old && b.revision !== null && b.revision < old.revision) return { result: { change: 'stale', booking: old } };
    const revision = b.revision ?? (old ? old.revision + 1 : 1);
    const segments = b.status === 'cancelled' ? old.segments : b.segments;
    const { added, removed } = old ? segmentChanges(old.segments, segments) : { added: segments, removed: [] };
    let change = !old ? 'created' : b.status === 'cancelled' ? (old.status === 'cancelled' ? 'unchanged' : 'cancelled')
      : (old.status === 'cancelled' || !isDeepStrictEqual(old.segments, segments) || added.length || removed.length ||
         old.recordLocator !== b.recordLocator || old.clientId !== b.clientId || old.source !== b.source) ? 'updated' : 'unchanged';
    if (old && b.revision !== null && b.revision === old.revision && change !== 'unchanged') return { result: { change: 'stale', booking: old } };
    if (change === 'unchanged') {
      // An explicit higher revision is still an authoritative ordering
      // watermark, even when the business fields did not change. Persist it
      // without inventing a booking change or emitting a duplicate event.
      if (b.revision !== null && b.revision > old.revision) {
        const record = { ...old, revision: b.revision, updatedUtc: at,
          history: [...(old.history ?? []), { revision: b.revision, at, change: 'unchanged' }].slice(-MAX_HISTORY) };
        const bookings = [...data.bookings]; bookings[i] = record;
        return { next: { ...data, bookings }, result: { change, booking: record, added: [], removed: [] } };
      }
      return { result: { change, booking: old, added: [], removed: [] } };
    }
    const record = {
      agencyId, bookingId: b.bookingId, tripId, recordLocator: b.status === 'cancelled' ? old.recordLocator : b.recordLocator,
      clientId: b.status === 'cancelled' ? old.clientId : b.clientId,
      // Cancellation is a terminal state, not evidence of a new booking source.
      // Preserve original agency provenance even for internal callers that omit source.
      source: b.status === 'cancelled' ? old.source : b.source, status: b.status, revision, segments,
      receivedUtc: old?.receivedUtc ?? at, updatedUtc: at,
      history: [...(old?.history ?? []), { revision, at, change }].slice(-MAX_HISTORY),
    };
    const bookings = [...data.bookings];
    if (old) bookings[i] = record; else bookings.push(record);
    return { next: { ...data, bookings }, result: { change, booking: record, added, removed } };
}

export function upsertBooking(path, args) {
  return updatePrivateJson(path, EMPTY, checkStore, data => changeBooking(data, args));
}

// The result of an idempotent booking request and the booking mutation are
// committed in the SAME private file replacement. No raw request or API key is
// retained. Pending effects can be retried using the stored original result.
const MAX_REQUEST_RECEIPTS = 128;
// A client retries a request within minutes or hours, not days.
const RECEIPT_RETRY_HOURS = 72;
const digest = v => typeof v === 'string' && /^[0-9a-f]{64}$/.test(v);
function checkRequests(data) {
  const rows = data.requestReceipts ?? [];
  if (!Array.isArray(rows) || rows.length > MAX_REQUEST_RECEIPTS) throw Error('Unsupported booking receipt inventory');
  const seen = new Set();
  for (const r of rows) {
    if (!plainObject(r) || !digest(r.key) || seen.has(r.key) || !digest(r.fingerprint) ||
        !validAgencyId(r.agencyId) || !canonicalUtc(r.at) ||
        !plainObject(r.result) || !['created','updated','cancelled','unchanged','stale','unknown_cancel'].includes(r.result.change) ||
        !(r.result.change === 'unknown_cancel' ? r.result.booking === null :
          plainObject(r.result.booking) && r.result.booking.agencyId === r.agencyId && ID.test(r.result.booking.bookingId)) ||
        !(r.response === null || (plainObject(r.response) && [200,201,404,409].includes(r.response.status) && plainObject(r.response.body))))
      throw Error('Malformed booking request receipt');
    seen.add(r.key);
  }
  return rows;
}
// Aggregate, read-only operator view. Never expose receipt contents or booking IDs.
export function bookingReceiptCapacity(path) {
  const rows = checkRequests(checkStore(readPrivateJson(path, EMPTY)));
  const pending = rows.filter(r => r.response === null).length;
  return { limit: MAX_REQUEST_RECEIPTS, used: rows.length, pending,
    completed: rows.length - pending, remaining: MAX_REQUEST_RECEIPTS - rows.length,
    atCapacity: rows.length === MAX_REQUEST_RECEIPTS };
}
// Internal operator-only inventory; never exposed by the HTTP API.
export function pendingBookingRequests(path) {
  return checkRequests(checkStore(readPrivateJson(path, EMPTY))).filter(r=>r.response===null);
}
export function readBookingRequest(path, key, agencyId) {
  const data = checkStore(readPrivateJson(path, EMPTY));
  const r = checkRequests(data).find(x => x.key === key);
  if (r && r.agencyId !== agencyId) throw Error('Booking receipt agency mismatch');
  return r ?? null;
}
export function commitBookingRequest(path, args, {key, fingerprint, anonymous = false}) {
  if (!digest(key) || !digest(fingerprint)) throw Error('Invalid booking receipt digest');
  return updatePrivateJson(path, EMPTY, checkStore, data => {
    const receipts = checkRequests(data), prior = receipts.find(r => r.key === key);
    if (prior) {
      if (prior.agencyId !== args.agencyId) throw Error('Booking receipt agency mismatch');
      return {result: prior};
    }
    // When full, make room by dropping the oldest FINISHED request that had no
    // Idempotency-Key (nobody can ever replay it) or whose retry window has passed.
    // Unfinished requests and recent keyed receipts are never dropped.
    let kept = receipts;
    if (kept.length >= MAX_REQUEST_RECEIPTS) {
      const expired = args.now.getTime() - RECEIPT_RETRY_HOURS * 3_600_000;
      const spare = kept.findIndex(r => r.response !== null && (r.anonymous || Date.parse(r.at) < expired));
      if (spare >= 0) kept = kept.filter((_, i) => i !== spare);
    }
    if (kept.length >= MAX_REQUEST_RECEIPTS) throw Error('BOOKING_RECEIPT_CAPACITY: review retention before accepting more');
    const tx = changeBooking(data, args);
    const receipt = {key, fingerprint, agencyId: args.agencyId, at: args.now.toISOString(), result: tx.result, response: null, ...(anonymous ? {anonymous: true} : {})};
    return {next: {...(tx.next ?? data), requestReceipts: [...kept, receipt]}, result: receipt};
  });
}
export function completeBookingRequest(path, {key, fingerprint, agencyId, response}) {
  return updatePrivateJson(path, EMPTY, checkStore, data => {
    const receipts = checkRequests(data), r = receipts.find(x => x.key === key);
    if (!r || r.agencyId !== agencyId || r.fingerprint !== fingerprint) throw Error('Booking receipt completion mismatch');
    if (r.response !== null) return {result:r.response};
    return {next:{...data,requestReceipts:receipts.map(x=>x.key===key?{...x,response}:x)},result:response};
  });
}

export function readBookings(path) { return checkStore(readPrivateJson(path, EMPTY)).bookings; }
export function findBooking(path, agencyId, bookingId) {
  return readBookings(path).find(b => b.agencyId === agencyId && b.bookingId === bookingId) ?? null;
}
export function bookingByTripId(path, tripId) { return readBookings(path).find(b => b.tripId === tripId) ?? null; }

/** What the agency gets back about its own booking: no internal secrets. */
export function publicBooking(b) {
  return b && { bookingId: b.bookingId, recordLocator: b.recordLocator, clientId: b.clientId, source: b.source, status: b.status,
    revision: b.revision, segments: b.segments, receivedUtc: b.receivedUtc, updatedUtc: b.updatedUtc };
}

/**
 * Writes the live feed's schedule-only watchlist (the operating flight of a codeshare) (the legacy LIVE_WATCHLIST format:
 * {trips:[{id, flights}]}, no schema key) from confirmed API bookings, optionally
 * merged with the mailbox reader's trips. Trips whose last flight is more than
 * two days old are left out, so the 200-trip limit is spent on upcoming travel.
 */
function planWatchlist({ bookingsPath, mailboxTripsPath = null, today = new Date() }) {
  const cutoff = new Date(today.getTime() - 2 * 86_400_000).toISOString().slice(0, 10);
  const trips = readBookings(bookingsPath).filter(b => b.status === 'confirmed')
    .map(b => ({ id: b.tripId, flights: b.segments.map(watchedFlight) }));
  if (mailboxTripsPath) for (const t of readMailboxTrips(mailboxTripsPath))
    trips.push({ id: t.id, flights: t.flights.map(f => Object.fromEntries(BASE_FIELDS.map(k => [k, f[k]]))) });
  const upcoming = trips.filter(t => t.flights.some(f => f.date >= cutoff))
    .sort((a, b) => a.flights[0].date.localeCompare(b.flights[0].date) || a.id.localeCompare(b.id));
  if (new Set(upcoming.map(t => t.id)).size !== upcoming.length) throw Error('Duplicate trip identity across booking sources');
  const kept = upcoming.slice(0, MAX_WATCH);
  return {kept,upcoming};
}
export function writeWatchlist(path, options) {
  const {kept,upcoming}=planWatchlist(options);
  writePrivateJson(path,{trips:kept});
  return {written:kept.length,leftOut:upcoming.length-kept.length};
}

// Verify only this booking's desired membership and exact projection. The
// file being written does not establish feed ingestion or score availability.
// Never expose other trip IDs or the private projection to an agency caller.
export function bookingMonitoring(booking, {bookingsPath,watchlistPath,mailboxTripsPath=null,today=new Date()}) {
  if(!booking)return {status:'NOT_FOUND',projected:false,feedIngestionVerified:false};
  const result=status=>({status,projected:status==='PROJECTED',feedIngestionVerified:false});
  const {kept,upcoming}=planWatchlist({bookingsPath,mailboxTripsPath,today});
  const expected=kept.find(t=>t.id===booking.tripId);
  const data=readPrivateJson(watchlistPath,()=>null);
  if(data!==null&&(!plainObject(data)||Object.keys(data).length!==1||!Array.isArray(data.trips)||data.trips.length>MAX_WATCH||
    data.trips.some(t=>!plainObject(t)||typeof t.id!=='string'||!Array.isArray(t.flights))||new Set(data.trips.map(t=>t.id)).size!==data.trips.length))
    throw Error('Malformed agency watchlist projection');
  const actual=data?.trips.find(t=>t.id===booking.tripId);
  if(expected)return result(actual&&isDeepStrictEqual(actual,expected)?'PROJECTED':'PROJECTION_PENDING');
  if(actual)return result('REMOVAL_PENDING');
  if(booking.status==='cancelled')return result('CANCELLED');
  return result(upcoming.some(t=>t.id===booking.tripId)?'CAPACITY_HOLD':'OUTSIDE_WINDOW');
}
