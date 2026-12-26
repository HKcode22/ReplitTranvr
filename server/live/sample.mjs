// Picks the flights the 8-day shadow experiment watches: a fixed number of domestic departures per chosen airport
// and day, spread evenly across the day, operated by airlines and routes the model was trained on.
// Output is the schedule-only watchlist format the feed already reads (LIVE_WATCHLIST): no traveler data.
import { createHash } from 'node:crypto';
import { mergeLegs, legSeenBy } from './normalize.mjs';
import { localDate, localMinutes } from './util.mjs';

const hhmm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/**
 * legs: legs from the airport's boards (normalize.legsFromBoard). Picks `count` departures from `airport` on `date`
 * (airport local), evenly spaced by scheduled time, skipping cancelled, already departed and out-of-support flights.
 * supported(leg) -> boolean says whether the model has enough history for the carrier, airports and route.
 */
export function pickDepartures(legs, { airport, date, count, now, supported = () => true, minLeadMinutes = 24 * 60 + 20 }) {
  // A marketing lookup key may point to multiple operating identities.
  // Count all visible candidates BEFORE eligibility filtering; a canceled or
  // unsupported alternative is still a conflicting identity, not a vote
  // for the remaining candidate. Future rows must not influence enrollment.
  const visible = legs.filter(l => legSeenBy(l,now) && l.origin === airport &&
    l.originTz && Number.isFinite(l.schedDep) && localDate(l.schedDep,l.originTz) === date);
  const marketingKey = l => JSON.stringify([l.marketing,l.digits,l.origin]);
  const candidates = new Map();
  for (const l of visible) {
    const k=marketingKey(l);
    if(!candidates.has(k))candidates.set(k,new Set());
    candidates.get(k).add(l.key);
  }
  const pool = mergeLegs(visible).filter(l => candidates.get(marketingKey(l))?.size===1 &&
    !l.identityConflict && !l.cancelUncertain && !l.cancelled && l.actDep === null &&
    Number.isFinite(l.schedArr) && l.schedArr>l.schedDep && l.destTz &&
    l.schedDep - now >= minLeadMinutes * 60_000 && supported(l))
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

/** Retain active enrollment. Do not silently replace its schedule or
 * discard existing members to satisfy the feed capacity. */
export function mergeWatchlist(old, added, { keepAfter, max = 200 }) {
  if((old!==null && (!old || !Array.isArray(old.trips))) || !Array.isArray(added) ||
    !Number.isFinite(keepAfter) || !Number.isSafeInteger(max) || max<1 || max>200)
    throw Error('EXPERIMENT_WATCHLIST_REFUSED: invalid enrollment input');
  const byId = new Map();
  const fields=['carrier','flightNumber','date','origin','dest','departureLocal','arrivalLocal'];
  const signature=t=>JSON.stringify(fields.map(k=>t.flights[0][k]));
  const add=(t,prior)=>{
    const f=t?.flights?.[0];
    if(!t||typeof t.id!=='string'||!/^[a-f0-9]{24}$/.test(t.id)||
      !Array.isArray(t.flights)||t.flights.length!==1||!f||
      !fields.every(k=>typeof f[k]==='string')||Object.keys(f).length!==fields.length||
      !/^\d{4}-\d{2}-\d{2}$/.test(f.date)||!Number.isFinite(Date.parse(f.date+'T00:00:00Z'))||
      new Date(f.date+'T00:00:00Z').toISOString().slice(0,10)!==f.date)
      throw Error('EXPERIMENT_WATCHLIST_REFUSED: malformed enrollment');
    if(prior && Date.parse(f.date+'T23:59:59Z')+86_400_000<keepAfter)return;
    if(byId.has(t.id)&&signature(byId.get(t.id))!==signature(t))
      throw Error('EXPERIMENT_WATCHLIST_REFUSED: conflicting enrolled schedule');
    if(!byId.has(t.id))byId.set(t.id,t);
  };
  for(const t of old?.trips??[])add(t,true);
  for(const t of added)add(t,false);
  if(byId.size>max)throw Error('EXPERIMENT_WATCHLIST_REFUSED: capacity would discard active enrollment');
  return {trips:[...byId.values()]};
}
