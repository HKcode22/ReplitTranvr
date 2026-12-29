// Turns AeroDataBox board and flight-status answers into plain "leg" rows the feed and the outcome log share.
// A leg is one flight from one airport to another on one local date, identified by its operating carrier.
import { parseAdbTime, localDate, miles, MIN } from './util.mjs';
import { originalDesignatorStatus } from './original-designator.mjs';

// BTS reports regional flights under the operating carrier (for example OH5042, not AA5042).
// AeroDataBox lists the marketing number; the ICAO call sign prefix names the operator when it is known.
export const OPERATOR_BY_ICAO = {
  AAL: 'AA', DAL: 'DL', UAL: 'UA', SWA: 'WN', JBU: 'B6', ASA: 'AS', NKS: 'NK', FFT: 'F9', AAY: 'G4', HAL: 'HA', SCX: 'SY', MXY: 'MX',
  EDV: '9E', ENY: 'MQ', PDT: 'PT', JIA: 'OH', RPA: 'YX', SKW: 'OO', ASH: 'YV', GJS: 'G7', AWI: 'ZW', UCA: 'C5', QXE: 'QX', CPZ: 'C5',
};
const DEPARTED = new Set(['Departed', 'EnRoute', 'Approaching', 'Arrived', 'Diverted']);
const CANCELLED = new Set(['Canceled']);

function splitNumber(num, airline) {
  const s = String(num ?? '').trim().toUpperCase();
  const m = /^([A-Z0-9]{2})\s*0*(\d{1,4})[A-Z]?$/.exec(s);
  // A bare four-digit number is NOT a two-character numeric airline code.
  // At least one letter is required in a prefixed marketing designator;
  // numeric-only flight numbers use the separately qualified carrier field.
  if (m && /[A-Z]/.test(m[1])) return { marketing: m[1], digits: m[2] };
  // A free-text substring is not a flight number. "WN12345", "WN1234/2"
  // or arbitrary text with embedded digits used to masquerade as WN1234,
  // incorrectly joining different flights and even booked identities.
  // Only a completely numeric provider number, with optional suffix, may
  // borrow a separately validated two-character marketing carrier.
  const d = /^0*(\d{1,4})[A-Z]?$/.exec(s);
  const fallback = typeof airline?.iata === 'string' ? airline.iata.trim().toUpperCase() : '';
  return { marketing: /^[A-Z0-9]{2}$/.test(fallback) ? fallback : null,
    digits: d ? String(Number(d[1])) : null };
}

function airportInfo(a, fallback) {
  const x = a ?? {};
  return {
    iata: x.iata ?? fallback?.iata ?? null,
    icao: x.icao ?? fallback?.icao ?? null,
    tz: x.timeZone ?? fallback?.tz ?? null,
    // Dec 27: live AeroDataBox board rows send lowercase country codes ("us"); compare in uppercase.
    country: typeof x.countryCode === 'string' && x.countryCode.trim() ? x.countryCode.trim().toUpperCase() : (fallback?.country ?? null),
    loc: x.location && Number.isFinite(x.location.lat) ? { lat: x.location.lat, lon: x.location.lon } : (fallback?.loc ?? null),
  };
}

/**
 * One AeroDataBox flight object (board item with withLeg=true, or a flight-status answer) -> leg, or null.
 * known: map IATA -> {iata, icao, tz, country, loc} used when AeroDataBox leaves an airport field out.
 */
export function legFromAdb(f, { seenAt, known = {} } = {}) {
  if (!f || f.isCargo) return null;
  const dep = f.departure ?? {}, arr = f.arrival ?? {};
  const o = airportInfo(dep.airport, known[dep.airport?.iata]);
  const d = airportInfo(arr.airport, known[arr.airport?.iata]);
  if (!o.iata || !d.iata) return null;
  const { marketing, digits } = splitNumber(f.number, f.airline);
  if (!marketing || !digits) return null;
  const cs = String(f.callSign ?? '').toUpperCase();
  const op = OPERATOR_BY_ICAO[cs.slice(0, 3)] ?? OPERATOR_BY_ICAO[f.airline?.icao] ?? marketing;
  const schedDep = parseAdbTime(dep.scheduledTime), schedArr = parseAdbTime(arr.scheduledTime);
  if (schedDep === null) return null;
  const status = String(f.status ?? 'Unknown');
  const departed = DEPARTED.has(status) || parseAdbTime(dep.runwayTime) !== null;
  const arrived = status === 'Arrived' || parseAdbTime(arr.runwayTime) !== null;
  const revDep = parseAdbTime(dep.revisedTime), runDep = parseAdbTime(dep.runwayTime);
  const revArr = parseAdbTime(arr.revisedTime), runArr = parseAdbTime(arr.runwayTime);
  // A single provider response may contradict its own operational state.
  // Quarantine impossible physical events before any cross-board merge.
  const sourceStateConflict =
    ((status === 'Canceled' || status === 'CanceledUncertain') &&
     (runDep !== null || runArr !== null)) ||
    (runDep !== null && runArr !== null && runArr < runDep);
  const live = [dep.quality, arr.quality].flat().filter(Boolean).some(q => q === 'Live');
  const dist = f.greatCircleDistance?.mile ?? miles(o.loc, d.loc);
  return {
    key: `${op}${digits}|${o.iata}|${o.tz ? localDate(schedDep, o.tz) : new Date(schedDep).toISOString().slice(0, 10)}`,
    carrier: op, marketing, digits, flight: `${op}${digits}`,
    originalDesignatorStatus: originalDesignatorStatus(f,marketing,digits,op,OPERATOR_BY_ICAO),
    origin: o.iata, dest: d.iata, originTz: o.tz, destTz: d.tz, originCountry: o.country, destCountry: d.country,
    originLoc: o.loc, destLoc: d.loc, originIcao: o.icao, destIcao: d.icao,
    schedDep, schedArr,
    // These are *provider departure timing proxies*, NOT verified physical gate-out.
    // Revised time can be a provider estimate, runway time is take-off, never
    // treat either as BTS actual gate-out truth for material60 grading.
    actDep: sourceStateConflict ? null : (departed ? (revDep ?? runDep) : null),
    estDep: departed ? null : revDep,
    actArr: sourceStateConflict ? null : (arrived ? (revArr ?? runArr) : null),
    estArr: arrived ? null : revArr,
    taxiOutMin: !sourceStateConflict && departed && revDep !== null && runDep !== null && runDep > revDep && runDep - revDep < 120 * MIN ? (runDep - revDep) / MIN : null,
    status, cancelled: CANCELLED.has(status), cancelUncertain: status === 'CanceledUncertain', diverted: status === 'Diverted', live,
    reg: !sourceStateConflict && f.aircraft?.reg ? String(f.aircraft.reg).toUpperCase().replace(/\s+/g, '') : null,
    model: sourceStateConflict ? null : (f.aircraft?.model ?? null),
    ...(sourceStateConflict ? {identityConflict:true, sourceStateConflict:true} : {}),
    distanceMiles: Number.isFinite(dist) ? dist : null,
    seenAt: seenAt ?? Date.now(),
  };
}

/** Both requested directions must be explicitly present as arrays. An
 * empty array is allowed; a 204/404/null, error object or omitted direction
 * cannot establish a fresh observed board receipt. This is shape evidence,
 * not proof of pagination completeness or commercial source rights. */
function sideAirportMatches(a, requested, known) {
  if (a == null) return true; // documented board-side airport omission
  if (typeof a !== 'object' || Array.isArray(a)) return false;
  const eq=(value,expected)=>typeof value==='string' && value.trim().toUpperCase()===expected;
  if (a.iata != null && !eq(a.iata,requested)) return false;
  if (a.icao != null && known?.icao && !eq(a.icao,known.icao)) return false;
  if (a.countryCode != null && known?.country && !eq(a.countryCode,known.country)) return false;
  return true;
}
function boardRowScopeMatches(f,side,airport,known) {
  const key=side==='departures'?'departure':'arrival';
  return sideAirportMatches(f?.[key]?.airport,airport,known) &&
    sideAirportMatches(f?.movement?.airport,airport,known);
}
export function boardResponseScopeQualified(board, airport, known = {}) {
  return typeof airport==='string' && /^[A-Z]{3}$/.test(airport) &&
    boardResponseShapeQualified(board) &&
    ['departures','arrivals'].every(side=>board[side].every(row=>
      boardRowScopeMatches(row,side,airport,known[airport])));
}

export function boardResponseShapeQualified(board) {
  return Boolean(board && typeof board === 'object' && !Array.isArray(board) &&
    ['departures','arrivals'].every(side=>Array.isArray(board[side]) &&
      board[side].every(row=>row && typeof row === 'object' && !Array.isArray(row))));
}

/** Filter source versions BEFORE merging, so a later-received contradiction
 * cannot erase a genuinely visible earlier row during an as-of replay. */
export function mergeVisibleLegs(rows, cutoff) {
  return mergeLegs(rows.filter(row=>legSeenBy(row,cutoff)));
}

/** Board answer ({departures, arrivals}) -> legs, US domestic only (BTS covers domestic flights). */
export function legsFromBoard(board, { airport, seenAt, known = {} } = {}) {
  const out = [];
  const self = known[airport] ?? { iata: airport };
  for (const side of ['departures', 'arrivals']) {
    for (const f of board?.[side] ?? []) {
      if (!boardRowScopeMatches(f,side,airport,self)) continue;
      const g = { ...f };
      // Preserve explicitly supplied movement airport metadata. Fill a
      // genuinely omitted query-side airport only, never overwrite a conflict.
      const key=side==='departures'?'departure':'arrival';
      const movement=f[key]??f.movement??{};
      const supplied=movement.airport??f.movement?.airport??{};
      g[key]={...movement,airport:{...self,...supplied,iata:airport}};
      const leg = legFromAdb(g, { seenAt, known });
      if (leg && isDomestic(leg)) out.push(leg);
    }
  }
  return out;
}

// BTS is US-domestic only. Missing provider country metadata is UNKNOWN,
// never evidence that an airport is in the United States.
export const isDomestic = l => l?.originCountry === 'US' && l?.destCountry === 'US';

/**
 * An actual event first supplied in a response BEFORE its own occurrence is
 * not an observed event. In particular, never inherit that value into a
 * *later* board's first-seen time and accidentally "prove" it was available.
 * A later source must explicitly re-report the actual after its timestamp.
 */
function witnessedActual(leg, field) {
  const t = leg?.[field];
  return Number.isFinite(t) && Number.isFinite(leg?.seenAt) &&
    t <= leg.seenAt ? t : null;
}

/** Merge same-identity source boards, preserving only witnessed actual events. */
export function mergeLegs(...lists) {
  const m = new Map();
  for (const source of lists.flat()) {
    if (!source) continue;
    const actDep = witnessedActual(source, 'actDep');
    const actArr = witnessedActual(source, 'actArr');
    // This is a new immutable copy: do not mutate the original provider row.
    // If departure was not observed, its derived taxi duration is also unsafe.
    const leg = { ...source, actDep, actArr,
      taxiOutMin: actDep === null ? null : (source.taxiOutMin ?? null) };
    const old = m.get(leg.key);
    // A provider's flight number + origin + day is NOT a unique immutable
    // operating leg when destination or scheduled-flight version conflicts.
    // Never retain an earlier leg's actuals on a different route/schedule.
    // A flight-number/origin/service-date lookup key is NOT a schedule
    // version. Even a 5-minute scheduled departure revision can change the
    // booked T-2/T-6 cutoff and can make inherited departure/arrival actuals
    // belong to the old flight version. Arrival schedule revisions likewise
    // change observed on-time labels; never stitch two versions together.
    // Missing arrival time is unknown, not proof of a different schedule.
    // A quarantined source copy cannot be "healed" by merging it into a
    // different board copy in reverse receipt order. The conflict must be
    // preserved regardless of iteration order.
    const sameReceipt = old && Number.isFinite(old.seenAt) &&
      old.seenAt === leg.seenAt;
    // Simultaneous provider boards may disagree about a known actual or
    // cancellation/diversion. There is no temporal precedence at the same
    // first-seen instant: choosing either is an arbitrary label/feature.
    const contradictsActual = sameReceipt && (
      (Number.isFinite(old.actDep) && Number.isFinite(leg.actDep) &&
       old.actDep !== leg.actDep) ||
      (Number.isFinite(old.actArr) && Number.isFinite(leg.actArr) &&
       old.actArr !== leg.actArr));
    const contradictsState = sameReceipt && (
      (typeof old.cancelled === 'boolean' &&
       typeof leg.cancelled === 'boolean' &&
       old.cancelled !== leg.cancelled) ||
      (typeof old.diverted === 'boolean' &&
       typeof leg.diverted === 'boolean' &&
       old.diverted !== leg.diverted) ||
      ((old.status === 'CanceledUncertain' || old.cancelUncertain === true) !==
       (leg.status === 'CanceledUncertain' || leg.cancelUncertain === true)));
    // Departure and arrival boards can be received at exactly the same
    // instant yet disagree on whether the aircraft is still on the ground,
    // airborne, landed or unknown. Picking whichever array came last is
    // NOT source evidence of a departure delay or a completed arrival.
    // Tolerate different names within one observed operational phase
    // (Boarding vs Delayed, Departed vs EnRoute) but quarantine opposing
    // phases regardless of merge order. Unknown is never a vote for ground.
    const phase = status => {
      if (typeof status !== 'string') return null;
      if (['Scheduled','Delayed','Boarding','CheckIn','Expected'].includes(status))
        return 'ground';
      if (['Departed','EnRoute','Approaching'].includes(status))
        return 'in_flight';
      if (status === 'Arrived') return 'arrived';
      if (status === 'Diverted') return 'diverted';
      if (status === 'Canceled') return 'canceled';
      if (status === 'CanceledUncertain') return 'canceled_uncertain';
      return 'unknown';
    };
    const aPhase = sameReceipt ? phase(old.status) : null;
    const bPhase = sameReceipt ? phase(leg.status) : null;
    const contradictsPhase = aPhase !== null && bPhase !== null &&
      aPhase !== bPhase;
    const conflict = old && (old.identityConflict || leg.identityConflict ||
      old.origin !== leg.origin || old.dest !== leg.dest ||
      old.flight !== leg.flight || old.carrier !== leg.carrier ||
      !Number.isFinite(old.schedDep) || !Number.isFinite(leg.schedDep) ||
      old.schedDep !== leg.schedDep ||
      (Number.isFinite(old.schedArr) && Number.isFinite(leg.schedArr) &&
       old.schedArr !== leg.schedArr) ||
      contradictsActual || contradictsState || contradictsPhase);
    if (conflict) {
      const latest = (leg.seenAt ?? -Infinity) >= (old.seenAt ?? -Infinity) ? leg : old;
      m.set(leg.key,{...latest,identityConflict:true,
        sourceStateConflict: Boolean(old.sourceStateConflict || leg.sourceStateConflict ||
          contradictsPhase),actDep:null,actArr:null,
        taxiOutMin:null,reg:null,model:null});
      continue;
    }
    // Aircraft assignment is mutable. Never fill a newer missing registration
    // from an older board, and never choose one of two equally timed conflicting
    // assignments. Preserve flight outcome history separately.
    const sameTime = old && leg.seenAt === old.seenAt;
    const ambiguousTail = sameTime && (leg.reg ?? null) !== (old.reg ?? null);
    if (!old || leg.seenAt >= old.seenAt) {
      m.set(leg.key, old ? {
        ...leg,
        actDep: leg.actDep ?? old.actDep, actArr: leg.actArr ?? old.actArr,
        reg: ambiguousTail ? null : (leg.reg ?? null),
        model: ambiguousTail || !leg.reg ? null : (leg.model ?? null),
        distanceMiles: leg.distanceMiles ?? old.distanceMiles,
        originLoc: leg.originLoc ?? old.originLoc, destLoc: leg.destLoc ?? old.destLoc,
        originTz: leg.originTz ?? old.originTz, destTz: leg.destTz ?? old.destTz,
      } : leg);
    } else {
      m.set(leg.key, { ...old, actDep: old.actDep ?? leg.actDep, actArr: old.actArr ?? leg.actArr });
    }
  }
  return [...m.values()];
}

/**
 * Research-only aircraft rotation consistency. A registration endpoint is
 * not an airline-authenticated assignment. Do not use a response to that
 * endpoint as proof of a particular aircraft unless every row is timely,
 * explicit about the requested registration, and (for today's rotation)
 * contains the exact watched route and schedule version.
 * No source call or paid authorization is performed here.
 */
export function consistentRotationRows(rows, target, cutoff, { requireTarget = true, expectedDepartureDate = null, dropStaleFuture = false } = {}) {
  if (!Array.isArray(rows) || !rows.length || !target || target.identityConflict ||
      !legSeenBy(target, cutoff) || typeof target.reg !== 'string' || !target.reg ||
      !Number.isFinite(target.schedDep)) return null;
  const keys = new Set();
  let exact = false;
  for (const row of rows) {
    if (!row || row.identityConflict || !legSeenBy(row, cutoff) ||
        row.reg !== target.reg || typeof row.key !== 'string' || !row.key ||
        !Number.isFinite(row.schedDep) || keys.has(row.key)) return null;
    // Registration searches explicitly use dateLocalRole=Departure. Verify
    // each row's origin-local departure date, not the target airport's date
    // or UTC day; yesterday's unrelated return must never become a feature.
    if (expectedDepartureDate !== null) {
      if (typeof row.originTz !== 'string' || !row.originTz ||
          Math.abs(row.schedDep) > 8.64e15) return null;
      try { if (localDate(row.schedDep,row.originTz) !== expectedDepartureDate) return null; }
      catch { return null; }
    }
    keys.add(row.key);
    if (row.key === target.key) {
      if (row.flight !== target.flight || row.carrier !== target.carrier || row.origin !== target.origin ||
          row.dest !== target.dest || row.schedDep !== target.schedDep ||
          (Number.isFinite(row.schedArr) && Number.isFinite(target.schedArr) &&
           row.schedArr !== target.schedArr)) return null;
      exact = true;
    }
  }
  if (requireTarget && !exact) return null;
  // The same registration on two distinct overlapping scheduled legs is
  // ambiguous assignment evidence, not a verified physical rotation.
  // Canceled legs do not occupy the aircraft; an uncertain cancellation
  // is not enough to remove an overlap. Missing arrival is unknown, not
  // an invented block duration. Reject contradictory known schedules.
  const ordered = rows.filter(r=>!(r.cancelled === true &&
    r.status === 'Canceled' && r.cancelUncertain !== true))
    .slice().sort((a,b)=>a.schedDep-b.schedDep);
  // Dec 29 (dropStaleFuture): AeroDataBox can list a later, not-yet-flown leg on the plane's day
  // that it copied from yesterday's rotation (B6724 LAX-JFK 16:05-21:30Z with B6487 BOS 20:50Z on
  // N976JT). Such a row departs after the target, has no actual time and overlaps the leg before it.
  // With the option on, drop that row instead of refusing the whole day; any other overlap still
  // refuses. The legs before the target, which the inbound inputs read, are unchanged.
  const staleFuture = r => dropStaleFuture && r.key !== target.key && r.schedDep > target.schedDep &&
    r.actDep == null && r.actArr == null && (r.status === 'Expected' || r.status === 'Scheduled');
  const dropped = [];
  let latestEnd = -Infinity, previousDeparture = -Infinity;
  for (const row of ordered) {
    if (Number.isFinite(row.schedArr) && row.schedArr <= row.schedDep) return null;
    if (row.schedDep === previousDeparture || row.schedDep < latestEnd) {
      if (staleFuture(row)) { dropped.push(row.key); continue; }
      return null;
    }
    previousDeparture = row.schedDep;
    if (Number.isFinite(row.schedArr)) latestEnd = Math.max(latestEnd,row.schedArr);
  }
  if (!dropped.length) return rows;
  const kept = rows.filter(r => !dropped.includes(r.key));
  Object.defineProperty(kept, 'droppedStaleFuture', { value: dropped, enumerable: false });
  return kept;
}

// The live registration endpoint must not silently drop malformed rows.
// A partial rotation can conceal an overlapping assignment or the true predecessor.
// Dec 29: AeroDataBox puts an estimated runwayTime on legs that have not flown yet (status Expected
// or Scheduled, or EnRoute for the landing). legFromAdb reads any runwayTime as the movement, so a
// plane's day always held a "future actual" (its own next leg included) and the whole rotation was
// refused, which left every 2 h and 6 h score without plane inputs. With futureRunway 'estimate'
// (default) a future time whose status does not claim the movement is kept as an estimate, as training
// never saw it; a status that claims the movement with a future time is still refused.
// futureRunway 'reject' is Hamza's original rule (LIVE_ROTATION_FUTURE_RUNWAY=reject).
// A status that claims the movement while one of its times (runway or gate) is already past keeps the
// row too: the later time is not yet observed and stays unknown (a just-landed plane whose gate time
// is a minute ahead). Only a claimed movement with no observed time at all is refused.
function estimateFutureRunway(row, item, seenAt) {
  const seen = side => [item?.[side]?.runwayTime, item?.[side]?.revisedTime].map(parseAdbTime).some(t => t !== null && t <= seenAt);
  if (Number.isFinite(row.actDep) && row.actDep > seenAt) {
    if (!DEPARTED.has(row.status)) { row.estDep = row.estDep ?? row.actDep; row.actDep = null; row.taxiOutMin = null; }
    else if (seen('departure')) { row.actDep = null; row.taxiOutMin = null; }
  }
  if (Number.isFinite(row.actArr) && row.actArr > seenAt) {
    if (row.status !== 'Arrived') { row.estArr = row.estArr ?? row.actArr; row.actArr = null; }
    else if (seen('arrival')) row.actArr = null;
  }
  return row;
}
export function normalizeRotationResponse(raw, {seenAt, known = {}, futureRunway = 'estimate'} = {}) {
  if(!Number.isSafeInteger(seenAt))return null;
  const list=Array.isArray(raw)?raw:[raw];
  if(!list.length||list.length>400)return null;
  const rows=[];
  for(const item of list){
    if(!item||typeof item!=='object'||Array.isArray(item))return null;
    let row;
    try{row=legFromAdb(item,{seenAt,known});}catch{return null;}
    if(row&&futureRunway!=='reject')row=estimateFutureRunway(row,item,seenAt);
    if(!row||row.identityConflict||!isDomestic(row)||
       !Number.isSafeInteger(row.schedDep)||!Number.isSafeInteger(row.schedArr)||
       row.schedArr<=row.schedDep||!row.originTz||!row.destTz||
       ['actDep','actArr'].some(k=>row[k]!=null&&(!Number.isFinite(row[k])||row[k]>seenAt)))
      return null;
    rows.push(row);
  }
  return rows;
}

// Live feature admission, separate from the detailed original-audit statuses.
// Matching flight keys alone do not prove a still-operating assigned target.
export function liveRotationTargetCompatible(rows,target,cutoff){
  if(!Array.isArray(rows)||!target||!legSeenBy(target,cutoff))return false;
  const matches=rows.filter(r=>r.key===target.key);
  if(matches.length!==1)return false;
  const row=matches[0],open=['Scheduled','Delayed','Boarding','CheckIn','Expected'];
  return legSeenBy(row,cutoff)&&row.seenAt>=target.seenAt&&
    row.reg===target.reg&&row.originTz===target.originTz&&row.destTz===target.destTz&&
    Number.isSafeInteger(target.schedArr)&&target.schedArr>target.schedDep&&
    row.schedDep===target.schedDep&&row.schedArr===target.schedArr&&
    open.includes(row.status)&&row.cancelled!==true&&row.cancelUncertain!==true&&
    row.actDep==null&&row.actArr==null;
}

/** Qualify the two registration-query days independently, then reject
 * contradictions across their service-day boundary. Missing yesterday
 * alone must not erase an otherwise qualified current rotation. */
export function consistentRotationDays(todayRows, yesterdayRows, target, cutoff, todayDate, yesterdayDate, { dropStaleFuture = false } = {}) {
  const today = consistentRotationRows(todayRows, target, cutoff, {expectedDepartureDate: todayDate, dropStaleFuture});
  const yesterday = today ? consistentRotationRows(yesterdayRows, target, cutoff, {
    requireTarget: false, expectedDepartureDate: yesterdayDate
  }) : null;
  const crossDayConflict = Boolean(today && yesterday &&
    !consistentRotationRows([...today, ...yesterday], target, cutoff));
  return {today: crossDayConflict ? null : today,
    yesterday: crossDayConflict ? null : yesterday, crossDayConflict};
}

/** Outcome labels once a leg is over, matching the model heads. null while still unknown. */
export function outcomeOf(leg, at) {
  if (leg.identityConflict || leg.status === 'CanceledUncertain') return null;
  if (leg.cancelled) return { dot: 1, cancel: 1, material: 1, dep15: 1, depDelayMin: null, arrDelayMin: null };
  const depDelay = Number.isFinite(leg.actDep) && Number.isFinite(leg.schedDep) ? (leg.actDep - leg.schedDep) / MIN : null;
  const arrDelay = Number.isFinite(leg.actArr) && Number.isFinite(leg.schedArr) ? (leg.actArr - leg.schedArr) / MIN : null;
  if (leg.diverted) return { dot: 1, cancel: 0, material: null, dep15: null, depDelayMin: depDelay, arrDelayMin: null };
  if (arrDelay === null) {
    // Not landed (or not seen landing). Only a departure-side answer can be final before landing.
    if (depDelay === null) return null;
    if (at !== undefined && leg.schedArr !== null && at - leg.schedArr > 6 * 3_600_000) return null;
    return null;
  }
  return {
    // Even when we see a revision or take-off, it is not BTS gate-out. Thus
    // operated material60/dep15 are UNKNOWN, never silently predicted negative.
    dot: arrDelay >= 15 ? 1 : 0, cancel: 0, material: null,
    dep15: null, depDelayMin: depDelay, arrDelayMin: arrDelay,
  };
}

/**
 * Departure-side state of a leg as of instant T, from what had been seen by then:
 * bad = cancelled, or left 15+ minutes late, or still not gone 15+ minutes after its scheduled time.
 */
// A retrospective body with an event clock earlier than T may still have arrived
// after T. The receiver's own observed-at clock must be bounded independently.
export const legSeenBy = (leg, T) =>
  Number.isFinite(leg?.seenAt) && Number.isFinite(T) && leg.seenAt <= T;

export function depStateAt(leg, T) {
  if (!legSeenBy(leg,T) || leg.identityConflict || leg.status === 'CanceledUncertain' ||
      !Number.isFinite(leg.schedDep))
    return { due: false, bad: 0, unknown: true };
  if (leg.schedDep > T) return { due: false, bad: 0 };
  if (leg.cancelled && leg.seenAt <= T) return { due: true, bad: 1, cancelled: 1 };
  // A provider payload can contain a revised/actual event whose own clock
  // is later than the first receipt. That is NOT an observed past departure.
  // Likewise "Departed" without a timely actual clock cannot prove whether
  // the flight left before or after the 15-minute threshold.
  if (leg.actDep != null) {
    if (!Number.isFinite(leg.actDep) || leg.actDep > leg.seenAt || leg.actDep > T)
      return { due: false, bad: 0, unknown: true };
    return { due: true, bad: leg.actDep - leg.schedDep >= 15 * MIN ? 1 : 0, cancelled: 0 };
  }
  // The provider's explicit Unknown (or an unfamiliar new state) is NOT
  // evidence of an aircraft still on the ground.  Missing status is
  // tolerated only for historical synthetic legs; legFromAdb always emits
  // an explicit status, including 'Unknown' when the provider omits one.
  if (typeof leg.status === 'string' &&
      !['Scheduled','Delayed','Boarding','CheckIn','Expected'].includes(leg.status))
    return { due: false, bad: 0, unknown: true };
  // An old board snapshot from before scheduled departure (or before 15m)
  // is not proof that the aircraft remained on the ground through scoring T.
  // Positive lateness requires the receiver to have OBSERVED the still-open
  // state at or after the 15-minute threshold, not merely to be late now.
  if (leg.seenAt - leg.schedDep < 15 * MIN)
    return { due: false, bad: 0, unknown: true };
  return { due: true, bad: 1, cancelled: 0 };
}

/** Arrival-side state as of T: bad = cancelled, diverted, landed 15+ late,
 * or still not arrived 15+ minutes after schedule as last witnessed. */
export function arrStateAt(leg, T) {
  if (!legSeenBy(leg,T) || leg.identityConflict || leg.status === 'CanceledUncertain')
    return { due: false, bad: 0, unknown: true };
  if (!Number.isFinite(leg.schedArr)) return { due: false, bad: 0, unknown: true };
  if (leg.schedArr > T) return { due: false, bad: 0 };
  if ((leg.cancelled || leg.diverted) && leg.seenAt <= T)
    return { due: true, bad: 1 };
  if (leg.actArr != null) {
    if (!Number.isFinite(leg.actArr) || leg.actArr > leg.seenAt || leg.actArr > T)
      return { due: false, bad: 0, unknown: true };
    return { due: true, bad: leg.actArr - leg.schedArr >= 15 * MIN ? 1 : 0 };
  }
  // Unknown/provider-unrecognized and Arrived-without-actual are NOT
  // observed still-unlanded aircraft. A timely EnRoute/Approaching status
  // can be evidence that the flight had not landed at the source receipt.
  if (typeof leg.status === 'string' &&
      !['Scheduled','Delayed','Boarding','CheckIn','Expected',
        'Departed','EnRoute','Approaching'].includes(leg.status))
    return { due: false, bad: 0, unknown: true };
  // No inferred "not landed as of T" from a board received before the
  // threshold: absence of an event on an old payload is unknown, not bad.
  if (leg.seenAt - leg.schedArr < 15 * MIN)
    return { due: false, bad: 0, unknown: true };
  return { due: true, bad: 1 };
}
