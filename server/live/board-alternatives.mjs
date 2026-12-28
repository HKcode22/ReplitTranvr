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
const hhmm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const DEPARTED = new Set(['Departed', 'EnRoute', 'Approaching', 'Arrived', 'Diverted']);

/** Board files that can hold same-route departures for this alert (its UTC day -1 .. +1, both halves). */
export function boardPathsFor(alert) {
  if (!alert || typeof alert.origin !== 'string' || !/^[A-Z]{3}$/.test(alert.origin) || !Number.isFinite(alert.schedDep)) return [];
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
    nonstopOnly: true, inventoryVerified: false, priceVerified: false, bookingActionAuthorized: false });
  if (!alert || !Number.isFinite(alert.schedDep) || typeof alert.origin !== 'string' || typeof alert.dest !== 'string') return empty('ALERT_INVALID');
  const records = (Array.isArray(boards) ? boards : []).filter(r => r && Number.isFinite(r.pulledAt) && r.pulledAt <= now && Array.isArray(r.legs));
  if (!records.length) return empty('NO_SAVED_ORIGIN_BOARD');
  const boardReadAt = Math.max(...records.map(r => r.pulledAt));
  const alertKey = typeof alert.id === 'string' ? alert.id.split(':').slice(2).join(':') : '';
  const earliest = now + minLeadMinutes * MIN, latest = alert.schedDep + windowHours * HOUR;
  // A leg can appear in several board halves; keep the copy from the newest board.
  const byKey = new Map();
  for (const r of records.sort((a, b) => a.pulledAt - b.pulledAt)) for (const l of r.legs) {
    if (l && typeof l.key === 'string' && (l.seenAt == null || l.seenAt <= now)) byKey.set(l.key, { leg: l, readAt: r.pulledAt });
  }
  const sameMarketing = l => l.marketing === (alert.marketing ? alert.marketing.slice(0, 2) : String(alert.flight ?? '').slice(0, 2));
  const pool = [...byKey.values()].filter(({ leg: l }) =>
    l.origin === alert.origin && l.dest === alert.dest && l.key !== alertKey &&
    !(l.flight === alert.flight && l.schedDep === alert.schedDep) &&
    typeof l.marketing === 'string' && /^[A-Z0-9]{2}$/.test(l.marketing) &&
    typeof l.digits === 'string' && /^\d{1,4}$/.test(l.digits) && Number(l.digits) > 0 &&
    typeof l.originTz === 'string' && typeof l.destTz === 'string' &&
    Number.isFinite(l.schedDep) && Number.isFinite(l.schedArr) && l.schedArr > l.schedDep &&
    !l.cancelled && !l.cancelUncertain && !l.diverted && !l.identityConflict && !l.sourceStateConflict &&
    l.actDep == null && !DEPARTED.has(l.status) &&
    l.schedDep >= earliest && l.schedDep <= latest)
    .sort((a, b) => (sameMarketing(b.leg) - sameMarketing(a.leg)) || a.leg.schedDep - b.leg.schedDep)
    .slice(0, Math.max(0, Math.min(limit, 10)));
  const options = [], details = [];
  pool.forEach(({ leg: l, readAt }, i) => {
    const id = BOARD_OPTION_PREFIX + (i + 1);
    options.push({ id, priceUsd: null, seatsAvailable: null, segments: [{
      carrier: l.marketing, flightNumber: l.digits, date: localDate(l.schedDep, l.originTz),
      origin: l.origin, dest: l.dest,
      departureLocal: hhmm(localMinutes(l.schedDep, l.originTz)), arrivalLocal: hhmm(localMinutes(l.schedArr, l.destTz)) }] });
    details.push({ id, flight: `${l.marketing}${l.digits}`, sameAirline: sameMarketing(l),
      boardStatus: String(l.status ?? 'Unknown'),
      estimatedDepartureLocal: Number.isFinite(l.estDep) && l.estDep !== l.schedDep ? hhmm(localMinutes(l.estDep, l.originTz)) : null,
      boardReadAt: readAt });
  });
  return { source: BOARD_SOURCE, options, details, boardReadAt, reason: options.length ? null : 'NO_LATER_NONSTOP_ON_SAVED_BOARD',
    nonstopOnly: true, inventoryVerified: false, priceVerified: false, bookingActionAuthorized: false };
}

/** Ids of requested options whose flights match, segment for segment, a current board candidate. */
export function matchingBoardOptionIds(requested, current) {
  const sig = o => JSON.stringify((o?.segments ?? []).map(x => [x.carrier, x.flightNumber, x.date, x.origin, x.dest, x.departureLocal, x.arrivalLocal]));
  const onBoard = new Set((current?.options ?? []).map(sig));
  return new Set((Array.isArray(requested) ? requested : []).filter(o => typeof o?.id === 'string' && onBoard.has(sig(o))).map(o => o.id));
}
