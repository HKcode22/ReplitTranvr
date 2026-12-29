// Picks the flights the 8-day shadow experiment watches: a fixed number of domestic departures per chosen airport
// and day, spread evenly across the day, operated by airlines and routes the model was trained on.
// Output is the schedule-only watchlist format the feed already reads (LIVE_WATCHLIST): no traveler data.
import { createHash } from 'node:crypto';
import { mergeLegs, legSeenBy, legFromAdb, isDomestic, boardResponseScopeQualified } from './normalize.mjs';
import { localDate, localMinutes, parseAdbTime, zonedToUtc } from './util.mjs';
import { readOrFetchAirport } from './airport-record.mjs';

const hhmm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/**
 * legs: legs from the airport's boards (normalize.legsFromBoard). Picks `count` departures from `airport` on `date`
 * (airport local), evenly spaced by scheduled time, skipping cancelled, already departed and out-of-support flights.
 * supported(leg) -> boolean says whether the model has enough history for the carrier, airports and route.
 */
// Dec 29: AeroDataBox can name a plane for a flight hours ahead by copying the plane that flew the same
// flight number the day before (AA1424 Dec 29: N818AW, last seen flying ORD to SLC overnight). Such a
// flight can never get its inbound inputs. A named plane counts only when its latest leg at the
// departure airport, on the boards already read, is an arrival there within 20 h before departure.
export function planeAtOrigin(l, rows, maxGapMs = 20 * 3_600_000) {
  if (!l?.reg || !Number.isFinite(l.schedDep)) return false;
  let last = null;
  for (const r of rows) {
    if (!r || r.reg !== l.reg || r.key === l.key || !Number.isFinite(r.schedDep) || r.schedDep >= l.schedDep) continue;
    if (r.origin !== l.origin && r.dest !== l.origin) continue;
    if (!last || r.schedDep > last.schedDep) last = r;
  }
  return Boolean(last && last.dest === l.origin && Number.isFinite(last.schedArr) && last.schedArr <= l.schedDep &&
    l.schedDep - last.schedDep <= maxGapMs);
}

// Dec 29: the same-day lane pulls fresh boards after its hour starts, so their rows carry a seenAt later
// than the lane's start time. pickDepartures drops rows seen after its clock (no future rows), so the lane
// picks at the latest moment it saw a board, never earlier than its start
export function sameDayPickTime(start, legs) {
  let t = start;
  for (const l of legs) if (Number.isFinite(l?.seenAt) && l.seenAt > t) t = l.seenAt;
  return t;
}

export function pickDepartures(legs, { airport, date, count, now, supported = () => true, minLeadMinutes = 24 * 60 + 20, maxLeadMinutes = Infinity }) {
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
    l.schedDep - now >= minLeadMinutes * 60_000 && l.schedDep - now <= maxLeadMinutes * 60_000 && supported(l))
    .sort((a, b) => a.schedDep - b.schedDep || a.flight.localeCompare(b.flight));
  if (pool.length <= count) return pool;
  // evenly spaced picks keep the sample spread over morning, midday and evening banks
  const out = [];
  for (let i = 0; i < count; i++) out.push(pool[Math.floor((i + 0.5) * pool.length / count)]);
  return out;
}

// Same-day selection with an explicit observed-board denominator. This does
// not establish complete airport schedule coverage or score availability.
// Keep original selection (1000 cap, first un-enrolled) unchanged.
export function sameDaySelection(legs,{airport,dates,now,minLeadMinutes,maxLeadMinutes,supported,enrolled=new Set(),added=[],planeRows=null}){
  const all=[],model=[],registered=[],capped=[];
  let planeElsewhere=0;
  for(const date of dates){
    const options={airport,date,now,minLeadMinutes,maxLeadMinutes};
    const eligible=pickDepartures(legs,{...options,count:Number.MAX_SAFE_INTEGER});
    const supportedRows=eligible.filter(supported);
    // Dec 29: with planeRows (the departure airport's boards already read), a named plane counts only
    // when it is at the airport (planeAtOrigin); a copied plane from yesterday's flight cannot score
    const named=l=>Boolean(l.reg)&&(!planeRows||planeAtOrigin(l,planeRows));
    const registeredRows=supportedRows.filter(named);
    // Same exact original predicate and sampling cap. No provider requests.
    const selected=pickDepartures(legs,{...options,count:1000,supported:l=>named(l)&&supported(l)});
    if(planeRows)planeElsewhere+=supportedRows.filter(l=>Boolean(l.reg)&&!named(l)).length;
    all.push(...eligible);model.push(...supportedRows);registered.push(...registeredRows);capped.push(...selected);
  }
  const candidates=capped.map(watchlistTrip);
  const pool=candidates.filter(t=>!enrolled.has(t.id)&&!added.some(a=>a.id===t.id));
  const pick=pool[0]??null;
  return {pick,census:{
    normalizedBoardRecords:legs.length,observedLeadEligible:all.length,
    modelSupported:model.length,modelUnsupported:all.length-model.length,
    registrationAvailable:registered.length,registrationMissing:model.length-registered.length,
    registrationShareAmongSupported:model.length?registered.length/model.length:null,
    afterPickerCap:capped.length,excludedByPickerCap:registered.length-capped.length,
    alreadyEnrolledOrAdded:candidates.length-pool.length,availableForEnrollment:pool.length,
    selected:pick?1:0,notSelectedAvailable:pool.length-(pick?1:0),
    namedPlaneNotAtOrigin:planeRows?planeElsewhere:null,
    denominator:'OBSERVED_NORMALIZED_BOARD_LEAD_ELIGIBLE_NOT_ALL_SCHEDULED',
    completeScheduleCensus:false,sourceReceiptQualificationVerified:false,
    feedIngestionVerified:false,independentOutcomeVerified:false,customerReady:false
  }};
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
    !Number.isFinite(keepAfter) || !Number.isSafeInteger(max) || max<1 || max>400)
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

// ---- Dec 27 fix: the sampler must know its own airport.
// AeroDataBox airport boards leave the queried airport out of each row (the
// feed already handles this with its airport cache). Without it every leg has
// no origin country or time zone, fails the US-domestic check, and the pick is
// empty. These helpers give the sampler the same airport facts the feed uses.

/** Same reader and cache files as the feed's airport() (airport-record.mjs). 1 unit on a cache miss. */
export function cachedAirport(store, adb, iata, io) {
  return readOrFetchAirport(store, adb, iata, io);
}

/** Opposite airports on departure rows that carry no country code, busiest first. */
export function unknownDestinations(board, known = {}) {
  const n = new Map();
  for (const f of board?.departures ?? []) {
    const a = f?.arrival?.airport;
    const iata = typeof a?.iata === 'string' ? a.iata.trim().toUpperCase() : null;
    if (!iata || !/^[A-Z]{3}$/.test(iata) || known[iata]) continue;
    if (typeof a.countryCode === 'string' && a.countryCode.trim()) continue;
    n.set(iata, (n.get(iata) ?? 0) + 1);
  }
  return [...n.entries()].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).map(([k]) => k);
}

/** Counts for the log, so an empty pick says why: rows, rows with a schedule, US-domestic legs. */
export function boardCensus(board) {
  const deps = board?.departures ?? [];
  const sched = deps.filter(f => f?.departure?.scheduledTime ?? f?.movement?.scheduledTime).length;
  const destCountry = deps.filter(f => typeof f?.arrival?.airport?.countryCode === 'string').length;
  return { departures: deps.length, arrivals: (board?.arrivals ?? []).length, withSchedule: sched, destWithCountry: destCountry };
}

/** Empty-pick retry: try again in 30 minutes, at most `max` empty tries per UTC day, so a bad setup spends little. */
export function nextSampleAfterEmpty(retry, now, { delayMin = 30, max = 6 } = {}) {
  const day = new Date(now).toISOString().slice(0, 10);
  const tries = retry && retry.day === day && Number.isSafeInteger(retry.tries) ? retry.tries + 1 : 1;
  return { day, tries, nextAt: tries >= max ? Date.parse(day + 'T00:00:00Z') + 86_400_000 : now + delayMin * 60_000 };
}

// ---- Dec 27 (third look): name the reason every departure row is dropped.
// Mirrors legsFromBoard row by row and counts the first rule each row fails, so the log
// says why a full board gives 0 legs. Counts and field names only, no flight values.

const shapeOf = v => v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v;
/** Top-level keys and value types of an object, e.g. "country:object,iata:string". */
export function shapeKeys(o) {
  return o && typeof o === 'object' ? Object.keys(o).sort().map(k => `${k}:${shapeOf(o[k])}`).join(',') : shapeOf(o);
}

export function dropReasons(board, { airport, known = {} }) {
  const self = known[airport] ?? { iata: airport };
  const reasons = {}, originCountries = {}, destCountries = {};
  const bump = (m, k) => { m[k] = (m[k] ?? 0) + 1; };
  for (const f of board?.departures ?? []) {
    if (!boardResponseScopeQualified({ departures: [f], arrivals: [] }, airport, {})) { bump(reasons, 'wrong airport scope'); continue; }
    const movement = f.departure ?? f.movement ?? {};
    const supplied = movement.airport ?? f.movement?.airport ?? {};
    const g = { ...f, departure: { ...movement, airport: { ...self, ...supplied, iata: airport } } };
    const leg = legFromAdb(g, { seenAt: 0, known });
    if (!leg) {
      const arr = g.arrival ?? {};
      const destIata = arr.airport?.iata ?? known[arr.airport?.iata]?.iata;
      bump(reasons, f.isCargo ? 'cargo'
        : !destIata ? 'no destination code'
        : parseAdbTime(g.departure.scheduledTime) === null ? 'departure time unreadable'
        : 'flight number unreadable');
      continue;
    }
    if (!isDomestic(leg)) {
      bump(reasons, 'not US-domestic');
      bump(originCountries, String(leg.originCountry)); bump(destCountries, String(leg.destCountry));
      continue;
    }
    bump(reasons, 'read');
  }
  return { reasons, originCountries, destCountries,
    origin: { country: self.country ?? null, countryVerified: self.countryVerified ?? null, tz: self.tz ?? null },
    firstRow: board?.departures?.[0] ? {
      row: shapeKeys(board.departures[0]),
      departure: shapeKeys(board.departures[0].departure),
      departureAirport: shapeKeys(board.departures[0].departure?.airport),
      scheduledTime: shapeKeys(board.departures[0].departure?.scheduledTime),
      arrivalAirport: shapeKeys(board.departures[0].arrival?.airport),
    } : null };
}

/**
 * Dec 29: a watched flight that left over `graceMs` ago has had every score it can get, and grading reads
 * the frozen scores, not the watch list. Dropping such flights keeps room for the next day's pick and the
 * same-day 2 h lane. Departure = the enrolled local date and time at the origin's time zone; a trip whose
 * time zone tzOf(iata) does not know stays.
 */
export function pruneDeparted(old, now, tzOf, graceMs = 3 * 3_600_000) {
  if (!old || !Array.isArray(old.trips)) return { kept: old, dropped: 0 };
  let dropped = 0;
  const trips = old.trips.filter(t => {
    const f = t?.flights?.[0]; const tz = f && tzOf(f.origin);
    const m = /^(\d{2}):(\d{2})$/.exec(f?.departureLocal ?? '');
    if (!tz || !m) return true;
    const dep = zonedToUtc(f.date, Number(m[1]) * 60 + Number(m[2]), tz);
    if (Number.isFinite(dep) && dep < now - graceMs) { dropped++; return false; }
    return true;
  });
  return { kept: { ...old, trips }, dropped };
}
