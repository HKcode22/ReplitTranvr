// Same-route rebooking candidates for an advisor alert, read from the airport
// departures boards the live feed has ALREADY saved (boards/<date>/<IATA>-<half>.json).
// Read-only: no AeroDataBox, GDS or airline call, no extra paid units, nothing
// written. Boards carry schedules and provider status only: no fares, seats,
// fare rules, interline eligibility or waiver facts. Every candidate is a
// suggestion the advisor must confirm in the authorized Travelport or Sabre
// system before it is offered to anyone. Nonstop flights only; connections
// still have to be built by hand.
import { localDate, localMinutes, addDays, HOUR, MIN } from './util.mjs';

export const BOARD_OPTION_PREFIX = 'BOARD-';
export const BOARD_SOURCE = 'DEPARTURES_BOARD_SCHEDULE_NOT_VERIFIED';
// Live board refresh is normally 30 minutes. An observation older than two
// hours is historical research/custody, NOT a current advisor alternative.
// Check BOTH enclosing board pulledAt AND the individual merged leg seenAt.
// A newer wrapper does not refresh an old merged leg or its original source.
export const BOARD_MAX_OBSERVATION_AGE_MINUTES = 120;
const hhmm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
// Legacy/malformed normalized rows can disagree with their status flags.
// Explicit terminal or uncertain statuses must never become alternatives.
const INELIGIBLE_STATUS = new Set(['departed','enroute','approaching','arrived','diverted','canceled','cancelled','canceleduncertain','cancelleduncertain','cancellationuncertain','canceledunknown','cancelledunknown','canceledunconfirmed','cancelledunconfirmed']);
const terminalStatus = value => typeof value === 'string' && INELIGIBLE_STATUS.has(value.toLowerCase().replace(/[\s_-]/g,''));
const validInstant = v => Number.isFinite(v) && Number.isFinite(new Date(v).getTime());
// Equal-time board copies may disagree about schedule, identity or eligibility.
// Compare the fields that actually affect the advisor option, not row order.
const BOARD_FIELDS = ['flight','marketing','digits','origin','dest','originTz','destTz','schedDep','schedArr',
  'cancelled','cancelUncertain','diverted','identityConflict','sourceStateConflict','actDep','status','estDep'];
const boardSignature = leg => JSON.stringify(BOARD_FIELDS.map(k => leg[k] ?? null));
function localSchedule(leg) {
  if (!validInstant(leg.schedDep) || !validInstant(leg.schedArr) || !leg.originTz || !leg.destTz) return null;
  try {
    return {date:localDate(leg.schedDep,leg.originTz),
      departureLocal:hhmm(localMinutes(leg.schedDep,leg.originTz)),
      arrivalLocal:hhmm(localMinutes(leg.schedArr,leg.destTz))};
  } catch { return null; } // One malformed saved row cannot break other valid options.
}

/** Board files that can hold same-route departures for this alert (its UTC day -1 .. +1, both halves). */
export function boardPathsFor(alert) {
  if (!alert || typeof alert.origin !== 'string' || !/^[A-Z]{3}$/.test(alert.origin) || !validInstant(alert.schedDep)) return [];
  const day = new Date(alert.schedDep).toISOString().slice(0, 10);
  return [-1, 0, 1].flatMap(n => [0, 1].map(h => `boards/${addDays(day, n)}/${alert.origin}-${h}.json`));
}

/**
 * boards: saved board records ({pulledAt, legs}) for the alert's origin.
 * Returns {options, details, boardReadAt, ...} where options use the rules
 * engine's operator option format and ids BOARD-1, BOARD-2, ...
 */
export function boardAlternatives(alert, boards, { now = Date.now(), limit = 6, minLeadMinutes = 45, windowHours = 24 } = {}) {
  const empty = reason => ({ source: BOARD_SOURCE, options: [], details: [], boardReadAt: null, reason,
    maxSourceAgeMinutes: BOARD_MAX_OBSERVATION_AGE_MINUTES,
    nonstopOnly: true, inventoryVerified: false, priceVerified: false, bookingActionAuthorized: false });
  if (!alert || !validInstant(alert.schedDep) || !validInstant(now) ||
      typeof alert.origin !== 'string' || typeof alert.dest !== 'string') return empty('ALERT_INVALID');
  const saved = (Array.isArray(boards) ? boards : []).filter(r =>
    r && validInstant(r.pulledAt) && r.pulledAt <= now && Array.isArray(r.legs));
  if (!saved.length) return empty('NO_SAVED_ORIGIN_BOARD');
  const maxAge = BOARD_MAX_OBSERVATION_AGE_MINUTES * MIN;
  const records = saved.filter(r => now - r.pulledAt <= maxAge);
  if (!records.length) return empty('NO_RECENT_ORIGIN_BOARD');
  const boardReadAt = records.reduce((m, r) => (r.pulledAt > m ? r.pulledAt : m), -Infinity);
  const alertKey = typeof alert.id === 'string' ? alert.id.split(':').slice(2).join(':') : '';
  const earliest = now + minLeadMinutes * MIN, latest = alert.schedDep + windowHours * HOUR;
  // A leg can appear in several board halves; newest copy wins only if
  // unambiguous. Contradictory equal-time copies are quarantined until a
  // genuinely newer board is observed (no fallback to an older version).
  const byKey = new Map();
  for (const r of records.sort((a, b) => a.pulledAt - b.pulledAt)) for (const l of r.legs) {
    // The feed carries old legs forward when it merges a fresh board with a
    // previous cache. Only a genuinely re-observed leg is usable; its own
    // clock must be present, not future, and independently within the TTL.
    if (!l || typeof l.key !== 'string' || !l.key ||
        !validInstant(l.seenAt) || l.seenAt > r.pulledAt ||
        l.seenAt > now || now - l.seenAt > maxAge) continue;
    const prior = byKey.get(l.key), sig = boardSignature(l);
    // A later refreshed wrapper can carry an older flight observation.
    // Prefer the actual source time; a cached copy must not reverse a
    // newer cancellation, schedule revision, or valid flight observation.
    // Equal observed timestamps cannot authenticate contradictory source
    // states. A newer wrapper is not a new flight observation; fail closed.
    if (!prior || l.seenAt > prior.observedAt)
      byKey.set(l.key,{leg:l,readAt:r.pulledAt,observedAt:l.seenAt,sig,conflict:false});
    else if (l.seenAt === prior.observedAt) {
      // One alleged source time, two different states: never choose one by
      // board file refresh order. A strictly newer source observation is
      // required to resolve the ambiguity and clear the quarantine.
      if (sig !== prior.sig) prior.conflict = true;
      if (r.pulledAt > prior.readAt) prior.readAt = r.pulledAt;
    }
  }
  const sameMarketing = l => l.marketing === (alert.marketing ? alert.marketing.slice(0, 2) : String(alert.flight ?? '').slice(0, 2));
  const pool = [...byKey.values()].filter(({ leg: l, conflict }) =>
    !conflict &&
    l.origin === alert.origin && l.dest === alert.dest && l.key !== alertKey &&
    !(l.flight === alert.flight && l.schedDep === alert.schedDep) &&
    typeof l.marketing === 'string' && /^[A-Z0-9]{2}$/.test(l.marketing) &&
    typeof l.digits === 'string' && /^\d{1,4}$/.test(l.digits) && Number(l.digits) > 0 &&
    typeof l.originTz === 'string' && typeof l.destTz === 'string' &&
    Number.isFinite(l.schedDep) && Number.isFinite(l.schedArr) && l.schedArr > l.schedDep &&
    !l.cancelled && !l.cancelUncertain && !l.diverted && !l.identityConflict && !l.sourceStateConflict &&
    l.actDep == null && !terminalStatus(l.status) &&
    l.schedDep >= earliest && l.schedDep <= latest &&
    // A revised departure can reduce practical lead time or move the flight
    // outside the bounded suggestion window. Do not let the nominal schedule
    // override a known revised time; missing estimates remain schedule-only.
    (l.estDep == null || (validInstant(l.estDep) && l.estDep >= earliest && l.estDep <= latest)))
    .map(entry => ({...entry, local:localSchedule(entry.leg)})).filter(entry=>entry.local!==null)
    // Stable tie-break independent of board wrapper/leg order, including at
    // the bounded option cutoff. IDs are local to this exact read only.
    .sort((a, b) => (sameMarketing(b.leg) - sameMarketing(a.leg)) || a.leg.schedDep - b.leg.schedDep ||
      (a.leg.key < b.leg.key ? -1 : a.leg.key > b.leg.key ? 1 : 0))
    .slice(0, Math.max(0, Math.min(limit, 10)));
  const options = [], details = [];
  pool.forEach(({ leg: l, readAt, local }, i) => {
    const id = BOARD_OPTION_PREFIX + (i + 1);
    options.push({ id, priceUsd: null, seatsAvailable: null, segments: [{
      carrier: l.marketing, flightNumber: l.digits, date: local.date,
      origin: l.origin, dest: l.dest,
      departureLocal: local.departureLocal, arrivalLocal: local.arrivalLocal }] });
    details.push({ id, flight: `${l.marketing}${l.digits}`, sameAirline: sameMarketing(l),
      boardStatus: String(l.status ?? 'Unknown'),
      estimatedDepartureLocal: validInstant(l.estDep) && l.estDep !== l.schedDep ? hhmm(localMinutes(l.estDep, l.originTz)) : null,
      boardReadAt: readAt, legObservedAt: l.seenAt });
  });
  return { source: BOARD_SOURCE, options, details, boardReadAt,
    reason: options.length ? null : byKey.size ? 'NO_LATER_NONSTOP_ON_SAVED_BOARD' : 'NO_RECENT_SOURCE_LEGS',
    maxSourceAgeMinutes: BOARD_MAX_OBSERVATION_AGE_MINUTES,
    nonstopOnly: true, inventoryVerified: false, priceVerified: false, bookingActionAuthorized: false };
}

/** Exact unmodified saved-board option, not a user-entered lookalike.
 * Option IDs are local to the current read. A matching flight schedule by
 * itself cannot establish board provenance (nor verify seats, fare, rights).
 * Fail closed for edited fields, duplicate IDs and ambiguous current options.
 */
const BOARD_OPTION_KEYS = ['id','priceUsd','seatsAvailable','segments'];
const BOARD_SEGMENT_KEYS = ['arrivalLocal','carrier','date','departureLocal','dest','flightNumber','origin'];
const exactKeys = (obj, expected) => obj && typeof obj === 'object' && !Array.isArray(obj) &&
  Object.keys(obj).sort().join('|') === expected.join('|');
const exactBoardOption = o => {
  if (!exactKeys(o, BOARD_OPTION_KEYS) || typeof o.id !== 'string' ||
      !/^BOARD-[1-9][0-9]*$/.test(o.id) || o.priceUsd !== null ||
      o.seatsAvailable !== null || !Array.isArray(o.segments) || o.segments.length !== 1 ||
      !exactKeys(o.segments[0], BOARD_SEGMENT_KEYS)) return null;
  const s = o.segments[0];
  if (!BOARD_SEGMENT_KEYS.every(k => typeof s[k] === 'string')) return null;
  return JSON.stringify([o.id,s.carrier,s.flightNumber,s.date,s.origin,s.dest,
    s.departureLocal,s.arrivalLocal]);
};
/** Current exact board IDs whose *entire schedule-only* payload remains intact.
 * Never turn arbitrary advisor-entered matching schedules into board evidence.
 */
export function matchingBoardOptionIds(requested, current) {
  const candidates = new Map(), bad = new Set(), count = new Map();
  for (const o of Array.isArray(current?.options) ? current.options : []) {
    if(typeof o?.id!=='string')continue;
    const signature = exactBoardOption(o);
    // A malformed record with the same ID is still contradictory evidence.
    // Quarantine it regardless of ordering; never recover from another copy.
    if (signature===null || candidates.has(o.id) || bad.has(o.id)) {
      candidates.delete(o.id); bad.add(o.id);
    } else candidates.set(o.id,signature);
  }
  for (const o of Array.isArray(requested) ? requested : [])
    if (typeof o?.id === 'string') count.set(o.id,(count.get(o.id) ?? 0)+1);
  return new Set((Array.isArray(requested) ? requested : []).filter(o => {
    const signature = exactBoardOption(o);
    return signature !== null && count.get(o.id) === 1 &&
      candidates.get(o.id) === signature && !bad.has(o.id);
  }).map(o => o.id));
}
