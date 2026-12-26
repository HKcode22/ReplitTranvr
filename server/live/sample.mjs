// Picks the flights the 8-day shadow experiment watches: a fixed number of domestic departures per chosen airport
// and day, spread evenly across the day, operated by airlines and routes the model was trained on.
// Output is the schedule-only watchlist format the feed already reads (LIVE_WATCHLIST): no traveler data.
import { createHash } from 'node:crypto';
import { mergeLegs } from './normalize.mjs';
import { localDate, localMinutes } from './util.mjs';

const hhmm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/**
 * legs: legs from the airport's boards (normalize.legsFromBoard). Picks `count` departures from `airport` on `date`
 * (airport local), evenly spaced by scheduled time, skipping cancelled, already departed and out-of-support flights.
 * supported(leg) -> boolean says whether the model has enough history for the carrier, airports and route.
 */
export function pickDepartures(legs, { airport, date, count, now, supported = () => true, minLeadMinutes = 24 * 60 + 20 }) {
  const seen = new Set();
  const pool = mergeLegs(legs).filter(l => !l.identityConflict && !l.cancelUncertain && l.origin === airport && l.originTz && localDate(l.schedDep, l.originTz) === date &&
    !l.cancelled && l.actDep === null && l.schedArr !== null && l.destTz && l.schedDep - now >= minLeadMinutes * 60_000 && supported(l))
    .filter(l => { const k = `${l.marketing}${l.digits}|${l.origin}`; if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => a.schedDep - b.schedDep || a.flight.localeCompare(b.flight));
  if (pool.length <= count) return pool;
  // evenly spaced picks keep the sample spread over morning, midday and evening banks
  const out = [];
  for (let i = 0; i < count; i++) out.push(pool[Math.floor((i + 0.5) * pool.length / count)]);
  return out;
}

export function watchlistTrip(leg) {
  const f = {
    carrier: leg.marketing, flightNumber: String(Number(leg.digits)), date: localDate(leg.schedDep, leg.originTz),
    origin: leg.origin, dest: leg.dest, departureLocal: hhmm(localMinutes(leg.schedDep, leg.originTz)),
    arrivalLocal: hhmm(localMinutes(leg.schedArr, leg.destTz)),
  };
  const id = createHash('sha256').update(`${f.carrier}${f.flightNumber}|${f.origin}|${f.date}`).digest('hex').slice(0, 24);
  return { id, flights: [f] };
}

/** Keeps trips still worth watching (departing after `keepAfter`) and adds new ones, at most 200 (the feed's limit). */
export function mergeWatchlist(old, added, { keepAfter, max = 200 }) {
  const byId = new Map();
  for (const t of old?.trips ?? []) if (Date.parse(t.flights[0].date + 'T23:59:59Z') + 86_400_000 >= keepAfter) byId.set(t.id, t);
  for (const t of added) byId.set(t.id, t);
  return { trips: [...byId.values()].slice(-max) };
}
