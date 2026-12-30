// Builds the v2 model input for one watched flight at scoring time T from what the live feed has seen by then.
// Each rule mirrors the training code it names; an input the feed cannot know yet stays null (the model treats it
// as unknown) and is listed in `missing`, so every score says how complete its inputs were.
import { localDate, localMinutes, MIN, HOUR, DAY, addDays, zonedToUtc } from './util.mjs';
import { depStateAt, arrStateAt, outcomeOf, legSeenBy, mergeLegs } from './normalize.mjs';
import { metarAt, tafAt } from './weather.mjs';
import { faaFeatures, planClockQualified } from './faa.mjs';
import { nwsFeatures, NWS_CATEGORIES } from './nws.mjs';
import { nationalFeatures } from './national.mjs';
import { registryFacts } from './faa-registry.mjs';

const r2 = (b, n) => (b + 2) / (n + 10);
const rc = (c, n) => (c + 0.2) / (n + 10);

// One arrival validity predicate for all dependent feature families.
const validArrival = l => Number.isFinite(l?.schedDep) && Number.isFinite(l?.schedArr) &&
  l.schedArr > l.schedDep && Math.abs(l.schedArr) <= 8.64e15;

// ---- US federal holidays as pandas' USFederalHolidayCalendar observes them, plus Dec 24 and Dec 31 (train_combined.py)
function nthWeekday(y, m, wd, n) { const d = new Date(Date.UTC(y, m, 1)); const off = (wd - d.getUTCDay() + 7) % 7; return Date.UTC(y, m, 1 + off + 7 * (n - 1)); }
function lastWeekday(y, m, wd) { const d = new Date(Date.UTC(y, m + 1, 0)); const off = (d.getUTCDay() - wd + 7) % 7; return Date.UTC(y, m + 1, -off); }
function observed(t) { const wd = new Date(t).getUTCDay(); return wd === 6 ? t - DAY : wd === 0 ? t + DAY : t; }
export function holidays(y) {
  const out = [observed(Date.UTC(y, 0, 1)), nthWeekday(y, 0, 1, 3), nthWeekday(y, 1, 1, 3), lastWeekday(y, 4, 1),
    observed(Date.UTC(y, 6, 4)), nthWeekday(y, 8, 1, 1), nthWeekday(y, 9, 1, 2), observed(Date.UTC(y, 10, 11)),
    nthWeekday(y, 10, 4, 4), observed(Date.UTC(y, 11, 25)), Date.UTC(y, 11, 24), Date.UTC(y, 11, 31)];
  if (y >= 2021) out.push(observed(Date.UTC(y, 5, 19)));
  return out;
}
export function daysToHoliday(date) {
  const t = Date.parse(date + 'T00:00:00Z'), y = new Date(t).getUTCFullYear();
  const all = [...holidays(y - 1), ...holidays(y), ...holidays(y + 1)];
  return Math.min(30, Math.min(...all.map(h => Math.abs(t - h) / DAY)));
}

// ---- the plane's previous leg (train_horizon.py add_dynamic + train_horizon_v3.py add_landed / add_chain)
export function inboundState(target, planeLegs, T) {
  const res = { inboundBucket: 'none_known', inboundDelayMin: 0, slackBucket: 'unknown', chainDelayMin: 0, chainCancelled: false, legsToday: null };
  if (!planeLegs?.length) return { ...res, known: false };
  // The target's schedule is supplied by the enrolled booking; predecessor
  // facts are usable only after we actually received the source row.
  const legs = [...planeLegs].filter(l => !l.identityConflict && (l.key === target.key || legSeenBy(l,T)))
    .sort((a, b) => a.schedDep - b.schedDep);
  res.legsToday = legs.filter(l => localDate(l.schedDep, l.originTz ?? 'UTC') === localDate(target.schedDep, target.originTz ?? 'UTC')).length;
  const i = legs.findIndex(l => l.key === target.key || (l.flight === target.flight && l.origin === target.origin && Math.abs(l.schedDep - target.schedDep) < 30 * MIN));
  // A genuine overnight inbound predecessor may have departed yesterday in
  // its own origin-local time zone and arrived before this morning's watched
  // flight. The old target-date filter discarded valid already-qualified
  // prior-day rotation rows. Limit the lookback to 24h and require actual
  // ordering; caller must supply two independently qualified days together.
  const before = (i >= 0 ? legs.slice(0, i) : legs.filter(l => l.schedDep < target.schedDep))
    .filter(l => Number.isFinite(l.schedDep) && l.schedDep < target.schedDep &&
      target.schedDep - l.schedDep <= DAY);
  const p = before.at(-1);
  if (!p || p.dest !== target.origin || !validArrival(p) || p.schedArr > target.schedDep) return { ...res, known: true };
  if (p.status === 'CanceledUncertain') return { ...res, known: true, sourceUncertain: true };
  const pCanc = p.cancelled && p.seenAt <= T;
  const left = !pCanc && Number.isFinite(p.actDep) &&
    p.actDep <= p.seenAt && p.actDep <= T;
  // A registration-board response from before the previous leg departed
  // cannot prove that aircraft was still waiting at a much later scoring T.
  // Source-received still-open status, not passage of time, supports delay.
  const waiting = !pCanc && !left && p.actDep == null &&
    ['Scheduled','Delayed','Boarding','CheckIn','Expected'].includes(p.status) &&
    p.schedDep <= p.seenAt && p.seenAt <= T;
  const knownCanc = pCanc && p.schedDep <= T;
  const est = left ? Math.max(0, (p.actDep - p.schedDep) / MIN) :
    waiting ? Math.max(0, (p.seenAt - p.schedDep) / MIN) : 0;
  const turn = (target.schedDep - p.schedArr) / MIN;
  let bucket = 'none_known';
  if (knownCanc) bucket = 'prev_cancelled';
  else if (left) bucket = est <= 0 ? 'left_0' : est < 15 ? 'left_1_15' : est < 30 ? 'left_15_30' : est < 60 ? 'left_30_60' : est < 120 ? 'left_60_120' : 'left_120p';
  else if (waiting) bucket = est < 15 ? 'late_0_15' : est < 30 ? 'late_15_30' : est < 60 ? 'late_30_60' : 'late_60p';
  const slackOf = s => s < 0 ? 'lt_0' : s < 15 ? '0_15' : s < 30 ? '15_30' : s < 60 ? '30_60' : '60p';
  let slack = (left || waiting) && est > 0 ? slackOf(turn - est) : 'unknown';
  let delay = est;
  // landed: use the actual arrival delay (TRAVNR_LANDED)
  if (!pCanc && Number.isFinite(p.actArr) &&
      p.actArr <= p.seenAt && p.actArr <= T) {
    const d = Math.max(0, (p.actArr - p.schedArr) / MIN);
    bucket = d <= 0 ? 'landed_0' : d < 15 ? 'landed_1_15' : d < 30 ? 'landed_15_30' : d < 60 ? 'landed_30_60' : 'landed_60p';
    delay = d; slack = d > 0 ? slackOf(turn - d) : 'unknown';
  }
  // chain: nearest earlier leg (walking back only through connected legs) that had left by T
  let chainDelay = 0, chainCanc = false, took = false;
  for (let k = before.length - 1, next = target; k >= 0 && k >= before.length - 6; k--) {
    const e = before[k];
    if (e.dest !== next.origin) break;
    const eCanc = e.cancelled && e.seenAt <= T;
    if (eCanc && e.schedDep <= T) chainCanc = true;
    if (!took && !eCanc && Number.isFinite(e.actDep) &&
        e.actDep <= e.seenAt && e.actDep <= T) {
      chainDelay = Math.max(0, (e.actDep - e.schedDep) / MIN); took = true;
    }
    next = e;
  }
  return { ...res, inboundBucket: bucket, inboundDelayMin: delay,
    slackBucket: slack, chainDelayMin: chainDelay, chainCancelled: chainCanc,
    sourceUncertain: !pCanc && !left && !waiting && p.schedDep <= T,
    prevLeg: p, known: true };
}

/** V3 numerical predecessor fields, only from a rotation already associated
 * with the target by the feed. A stale waiting observation does not prove
 * no departure at a later cutoff; use observed overdue floor, never future
 * actuals or a generic arrival. Earlier predecessor-origin FAA/NWS inputs
 * require a different historical cutoff and remain unavailable. */
export function v3InboundFields(target,inbound,T){
 const unknown=Object.fromEntries(['z_in_turn','z_in_left','z_in_depdelay','z_in_overdue','z_in_late_vs_turn'].map(k=>[k,null]));
 const p=inbound?.prevLeg;
 if(!inbound?.known||!p||p.identityConflict||!legSeenBy(p,T)||!validArrival(p)||
   !Number.isFinite(target?.schedDep)||p.dest!==target.origin||p.schedDep>=target.schedDep||
   target.schedDep-p.schedDep>20*HOUR||p.schedArr>target.schedDep||
   p.status==='CanceledUncertain')return unknown;
 const turn=(target.schedDep-p.schedArr)/MIN;
 const out={...unknown,z_in_turn:turn};
 if(p.actDep!=null){
   if(p.cancelled||!Number.isFinite(p.actDep)||p.actDep>p.seenAt||p.actDep>T)return out;
   const delay=(p.actDep-p.schedDep)/MIN;
   if(!Number.isFinite(delay)||delay< -1440||delay>2880)return out;
   return {...out,z_in_left:1,z_in_depdelay:delay,z_in_late_vs_turn:delay-turn};
 }
 if(p.cancelled===true||['Scheduled','Delayed','Boarding','CheckIn','Expected'].includes(p.status)){
   // At a known future scheduled departure, 0 is a legitimate overdue
   // observation only when the status itself was received at/before T.
   // Past scheduled departures require a contemporaneous observed status.
   if(!p.cancelled&&p.schedDep<=T&&p.seenAt<p.schedDep)return out;
   const overdue=Math.max(0,(p.seenAt-p.schedDep)/MIN);
   return {...out,z_in_left:0,z_in_overdue:overdue,z_in_late_vs_turn:overdue-turn};
 }
 return out;
}

/** Dec 29: which V3 inbound inputs are missing. Training (scripts/combined-round2/build_inbound.py)
 * leaves z_in_depdelay empty when the inbound has not left and z_in_overdue empty when it has, and
 * every inbound input empty when the flight has no inbound leg; faaFeatures leaves the delay-program
 * average empty when no program covers the time. Those empty values are what the model saw in
 * training, not gaps. An inbound leg whose state or origin sources are unknown is still a gap.
 * trainingNaN false restores the original check (any empty value is a gap). */
export function v3InboundGaps(v3, faa, planClock, nws, { trainingNaN = true } = {}) {
  const gaps = [];
  if (!trainingNaN) {
    if (Object.values(v3).some(v => v === null)) gaps.push('V3 inbound state partially unknown');
    if (['z_in_o_gs','z_in_o_gdp','z_in_o_dly','z_in_o_dly_avg','z_in_o_prog24'].some(k => faa[k] === null)) gaps.push('V3 predecessor-origin FAA unknown');
    if (!planClock) gaps.push('V3 predecessor-origin FAA plan posting times');
    if (Object.values(nws).some(v => v === null)) gaps.push('V3 predecessor-origin NWS unknown');
    return gaps;
  }
  // no qualifying inbound leg: training leaves all of these empty (an unknown rotation is reported
  // on its own, as 'plane legs today' or 'inbound upstream source')
  if (v3.z_in_turn === null) return gaps;
  const stateKnown = v3.z_in_left === 1 ? v3.z_in_depdelay !== null : v3.z_in_left === 0 ? v3.z_in_overdue !== null : false;
  if (!stateKnown || v3.z_in_late_vs_turn === null) gaps.push('V3 inbound state partially unknown');
  if (['z_in_o_gs','z_in_o_gdp','z_in_o_dly','z_in_o_prog24'].some(k => faa[k] === null)) gaps.push('V3 predecessor-origin FAA unknown');
  if (!planClock) gaps.push('V3 predecessor-origin FAA plan posting times');
  if (Object.values(nws).some(v => v === null)) gaps.push('V3 predecessor-origin NWS unknown');
  return gaps;
}

/**
 * Dec 27: v3 inbound-origin FAA inputs (z_in_o_gs, _gdp, _dly, _dly_avg, _prog24), live.
 * Training (scripts/combined-round2/build_inbound.py) copies the inbound leg's OWN z_o_* row,
 * computed at the inbound's own cutoff T_in = inbound scheduled departure - H. Live, H is the
 * time from scoring to this flight's departure, so T_in = inbound departure - (departure - T) <= T.
 * Only advisories signed by T_in count. The FAA fetch itself must finish by the scoring time T
 * (not by T_in): everything it holds was posted before T, so nothing after T reaches the score.
 * z_in_o_plan stays null (the official policy nulls plan fields); the four NWS fields stay null
 * because the feed holds no inbound-origin NWS history.
 */
export function v3InboundOriginFaa(faa, target, inbound, T) {
  const keys = ['z_in_o_gs','z_in_o_gdp','z_in_o_dly','z_in_o_dly_avg','z_in_o_prog24','z_in_o_plan'];
  const unknown = Object.fromEntries(keys.map(k => [k, null]));
  const p = inbound?.prevLeg;
  if (!faa || faa.complete === false || !Number.isFinite(faa.fetchedAt) || faa.fetchedAt > T ||
      !inbound?.known || !p || p.identityConflict || !legSeenBy(p, T) || p.dest !== target?.origin ||
      !Number.isFinite(p.schedDep) || !Number.isFinite(target?.schedDep) || p.schedDep >= target.schedDep ||
      target.schedDep - p.schedDep > 20 * HOUR || !p.origin) return unknown;
  const Tin = p.schedDep - (target.schedDep - T);
  if (!(Tin <= T)) return unknown;
  const z = faaFeatures({ events: faa.events, plans: faa.plans, complete: true },
    { origin: p.origin, dest: p.dest, T: Tin, dep: p.schedDep, arr: validArrival(p) ? p.schedArr : null });
  const clock = planClockQualified(faa, Tin);
  const out = { z_in_o_gs: z.z_o_gs, z_in_o_gdp: z.z_o_gdp, z_in_o_dly: z.z_o_dly,
    z_in_o_dly_avg: z.z_o_dly_avg, z_in_o_prog24: z.z_o_prog24, z_in_o_plan: clock ? z.z_o_plan : null };
  // Not a model input: whether the inbound plan value rests on known FAA posting times.
  Object.defineProperty(out, 'planClock', { value: clock, enumerable: false });
  return out;
}

/**
 * Dec 27: v3 inbound-origin weather inputs (z_in_o_spc, z_in_o_nws_svr, _winter, _trop), live.
 * Training copies the inbound leg's own z_o_* NWS row at its cutoff T_in = inbound departure - H.
 * The point (all SPC outlooks and VTEC events for the inbound origin) must be received by the
 * scoring time T; rows count only once issued by T_in, so nothing after T_in reaches the inputs.
 */
export function v3InboundOriginNws(nws, target, inbound, T, { trainingRows = false } = {}) {
  const keys = ['z_in_o_spc', 'z_in_o_nws_svr', 'z_in_o_nws_winter', 'z_in_o_nws_trop'];
  const unknown = Object.fromEntries(keys.map(k => [k, null]));
  const p = inbound?.prevLeg;
  if (!inbound?.known || !p || p.identityConflict || !legSeenBy(p, T) || p.dest !== target?.origin ||
      !Number.isFinite(p.schedDep) || !Number.isFinite(target?.schedDep) || p.schedDep >= target.schedDep ||
      target.schedDep - p.schedDep > 20 * HOUR || !p.origin) return unknown;
  const point = nws?.[p.origin];
  if (!point || !Number.isFinite(point.fetchedAt) || point.fetchedAt > T) return unknown;
  const Tin = p.schedDep - (target.schedDep - T);
  if (!(Tin <= T)) return unknown;
  const { fetchedAt: _received, ...rows } = point;
  const f = nwsFeatures(rows, p.schedDep, Tin, { trainingRows });
  return { z_in_o_spc: f.spcKnown ? f.spc : null,
    z_in_o_nws_svr: f.vtecKnown ? f.svr : null, z_in_o_nws_winter: f.vtecKnown ? f.winter : null,
    z_in_o_nws_trop: f.vtecKnown ? f.trop : null };
}

/** A schedule bank/day needs an actual receipt for every relevant local
 * board half. Unlike outcome coverage, a future half with no due movements
 * cannot prove that its future timetable is empty. Restrict bank windows
 * to the feature's service date and respect local DST boundaries. */
export function scheduleBoardCovered(pulls, apt, date, tz, T, window = null) {
  if (!tz || !date || !Number.isFinite(T)) return false;
  const bounds = [zonedToUtc(date,0,tz),zonedToUtc(date,720,tz),
    zonedToUtc(addDays(date,1),0,tz)];
  const relevant = [0,1].filter(h=>!window ||
    (window[0] < bounds[h+1] && window[1] >= bounds[h]));
  return relevant.length > 0 && relevant.every(h=>{
    const at = pulls.get(apt+'|'+date+'|'+h)?.pulledAt;
    return Number.isFinite(at) && at <= T;
  });
}

// ---- airport activity from the boards (train_horizon_v3.py window_count / arrival_count, build_features.py x_*)
function countsAt(network, target, T, { cancMinPastMin = 0 } = {}) {
  const oDate = localDate(target.schedDep, target.originTz), dTz = target.destTz ?? target.originTz;
  const hi = T - 15 * MIN;
  // An unresolved operating-route identity cannot contribute even a scheduled
  // bank count; uncertain cancellation alone still represents a known schedule.
  const visible = network.filter(l=>!l.identityConflict && legSeenBy(l,T));
  const depAt = (apt, tz, date) => visible.filter(l => l.origin === apt && localDate(l.schedDep, tz) === date);
  const arrAt = (apt, tz, date) => visible.filter(l => l.dest === apt && validArrival(l) && localDate(l.schedArr, tz) === date);
  const tally = (legs, lo, state = depStateAt, timeOf = l => l.schedDep) => {
    let n = 0, bad = 0;
    for (const l of legs) { const t = timeOf(l); if (t > hi || (lo !== null && t <= lo)) continue;
      const s = state(l,T); if (s.unknown) continue;
      n++; bad += s.bad;
    }
    return { n, bad };
  };
  const oDeps = depAt(target.origin, target.originTz, oDate);
  const dDate = localDate(target.schedDep, dTz);
  // Arrival activity is observed on the DESTINATION ARRIVAL date. The
  // destination departure bank remains anchored to forecast departure time.
  // For overnight flights these are distinct service dates.
  const dArrDate = validArrival(target) ? localDate(target.schedArr, dTz) : null;
  const dDeps = depAt(target.dest, dTz, dDate);
  const oArrs = arrAt(target.origin, target.originTz, oDate), dArrs = dArrDate === null ? [] : arrAt(target.dest, dTz, dArrDate);
  const counts = {
    o_today: tally(oDeps, null), d_today: tally(dDeps, null),
    o_hour: tally(oDeps, hi - HOUR), d_hour: tally(dDeps, hi - HOUR),
    oc_today: tally(oDeps.filter(l => l.carrier === target.carrier), null),
    o_arr_today: tally(oArrs, null, arrStateAt, l => l.schedArr), o_arr_hour: tally(oArrs, hi - HOUR, arrStateAt, l => l.schedArr),
    d_arr_today: tally(dArrs, null, arrStateAt, l => l.schedArr), d_arr_hour: tally(dArrs, hi - HOUR, arrStateAt, l => l.schedArr),
  };
  const canc = legs => { let n = 0, c = 0; for (const l of legs) {
    if (l.schedDep > hi || l.identityConflict ||
        !legSeenBy(l,T) || !Number.isFinite(l.schedDep) ||
        l.status === 'CanceledUncertain' || l.cancelUncertain === true) continue;
    // A witnessed explicit cancellation is independently positive even if
    // it was issued in advance of schedule. An old predeparture "not
    // canceled" status, or a provider Unknown, is NOT a witnessed negative
    // after the flight's scheduled time, so do not dilute the denominator.
    // Dec 30: the leak-fixed training (rt build_canc60.py) counts a cancel only once its scheduled departure
    // is cancMinPastMin (60) or more minutes before T; until then the flight counts as not cancelled.
    if (l.cancelled === true) { n++; if (!(cancMinPastMin > 0) || l.schedDep <= T - cancMinPastMin * MIN) c++; continue; }
    if (l.seenAt < l.schedDep || l.status === 'Unknown' ||
        (typeof l.status === 'string' &&
         !['Scheduled','Delayed','Boarding','CheckIn','Expected',
           'Departed','EnRoute','Approaching','Arrived','Diverted'].includes(l.status)))
      continue;
    n++;
  } return rc(c, n); };
  const win = (legs, center, timeOf) => legs.filter(l => { const t = timeOf(l); return t > center - 30 * MIN && t <= center + 30 * MIN; }).length;
  const hour = Math.floor(localMinutes(target.schedDep, target.originTz) / 60);
  const sameHour = oDeps.filter(l => Math.floor(localMinutes(l.schedDep, target.originTz) / 60) === hour);
  const extra = {
    x_origin_bank: Math.log1p(win(oDeps, target.schedDep, l => l.schedDep)),
    x_dest_arr_bank: validArrival(target) ? Math.log1p(win(dArrs, target.schedArr, l => l.schedArr)) : null,
    x_origin_daily_deps: Math.log1p(oDeps.length),
    x_o_canc_today: canc(oDeps), x_oc_canc_today: canc(oDeps.filter(l => l.carrier === target.carrier)), x_d_canc_today: canc(dDeps),
    h_origin_hour_deps: Math.log1p(sameHour.length),
    h_carrier_origin_hour_deps: Math.log1p(sameHour.filter(l => l.carrier === target.carrier).length),
    h_route_day_deps: Math.log1p(oDeps.filter(l => l.dest === target.dest).length),
  };
  return { counts, extra, nOrigin: oDeps.length, nDest: dDeps.length };
}

// ---- outcome-log inputs (build_extra_hist.py): only from days fully over by T, and only where the log covers them
function lagDays(target, T) { return localDate(T, target.originTz) === localDate(target.schedDep, target.originTz) ? 1 : 2; }
// Dec 30 (availability lag): with lagFinalAt (local date -> UTC ms when that day's national record is final),
// yesterday counts only once it is final everywhere; before then the outcome rollups use the day before. A 6 h
// point at 1:40 AM ET otherwise needs yesterday's west-coast flights, which are still flying.
export function outcomeLagDays(target, T, lagFinalAt = null) {
  const L = lagDays(target, T);
  if (L !== 1 || typeof lagFinalAt !== 'function') return L;
  const finalAt = lagFinalAt(addDays(localDate(target.schedDep, target.originTz), -1));
  return Number.isFinite(finalAt) && T >= finalAt ? 1 : 2;
}
function knownDay(l) { // the local date at the origin on which this leg's outcome is surely known (landing + 3 h)
  if (!Number.isFinite(l.schedDep) || !validArrival(l)) return null;
  const land = l.schedArr + 3 * HOUR;
  return localDate(land, l.originTz ?? 'UTC');
}
export function logFeatures(target, T, { log, covered, scheduleCovered = covered, lagFinalAt = null }) {
  const z = {}, missing = [];
  // Quarantined identities must not reappear in padding, taxi or timetable
  // history just because those features do not call outcomeOf().
  const visibleLog = (log ?? []).filter(l=>!l.identityConflict && legSeenBy(l,T));
  // First-seen-by-cutoff source receipt does not imply every event timestamp
  // inside the body was already known. A future gate/runway/arrival clock
  // cannot be fed back into historical delay rates, route padding or taxi.
  const observed = (l,field) => Number.isFinite(l[field]) &&
    l[field] <= l.seenAt && l[field] <= T;
  const originalOutcomeAtCutoff = l => {
    // Confirmed cancellation/diversion status was observed in the source body.
    // Do not credit any contradicted future actual in the same receipt.
    if ((l.actDep != null && !observed(l,'actDep')) ||
        (l.actArr != null && !observed(l,'actArr'))) return null;
    if (l.cancelled === true || l.diverted === true) return outcomeOf(l);
    // Arrival-based DOT is only a negative or positive when its arrival
    // event actually precedes BOTH provider first receipt and scoring T.
    return observed(l,'actArr') ? outcomeOf(l) : null;
  };
  const L = outcomeLagDays(target, T, lagFinalAt);
  const flightDate = localDate(target.schedDep, target.originTz);
  const day1 = addDays(flightDate, -L);
  const dayStats = (pred, apt) => {
    if (!covered(apt, day1)) return null;
    let n = 0, b = 0, c = 0;
    for (const l of visibleLog) {
      if (knownDay(l) !== day1 || !pred(l)) continue;
      const o = originalOutcomeAtCutoff(l);
      if (!o || !Number.isFinite(o.dot) || !Number.isFinite(o.cancel)) continue;
      n++; b += o.dot; c += o.cancel;
    }
    // No received outcomes is missing support, NOT zero disruptions.
    return n>0 ? { n, b, c } : null;
  };
  for (const [name, pred, apt] of [
    ['org', l => l.origin === target.origin, target.origin], ['dst', l => l.dest === target.dest, target.dest],
    ['orgcar', l => l.origin === target.origin && l.carrier === target.carrier, target.origin]]) {
    const s = dayStats(pred, apt);
    if (!s) { z[`z_${name}_d1_rate`] = null; z[`z_${name}_d1_canc`] = null; missing.push(`z_${name}_d1`); continue; }
    z[`z_${name}_d1_rate`] = r2(s.b, s.n); z[`z_${name}_d1_canc`] = rc(s.c, s.n);
  }
  // schedule padding and taxi-out need weeks of our own log on this route / airport
  const route = visibleLog.filter(l => l.carrier === target.carrier && l.origin === target.origin && l.dest === target.dest &&
    observed(l,'actDep') && observed(l,'actArr') && l.actArr >= l.actDep &&
    knownDay(l) <= day1 && knownDay(l) > addDays(day1, -60));
  if (route.length >= 5 && validArrival(target)) {
    const mean = route.reduce((s, l) => s + (l.actArr - l.actDep) / MIN, 0) / route.length;
    const crs = (target.schedArr - target.schedDep) / MIN;
    z.z_pad = crs - mean; z.z_pad_ratio = crs / mean;
  } else { z.z_pad = null; z.z_pad_ratio = null; missing.push('z_pad'); }
  const taxi = visibleLog.filter(l => l.origin === target.origin &&
    observed(l,'actDep') && Number.isFinite(l.taxiOutMin) && l.taxiOutMin >= 0 &&
    // Taxi is elapsed from the provider's departure proxy to runway-out.
    // Without the implied runway event time seen by the receiver, its value
    // might be from a later revision even if its row's seenAt is early.
    l.actDep + l.taxiOutMin * MIN <= l.seenAt &&
    knownDay(l) <= day1 && knownDay(l) > addDays(day1, -30));
  if (taxi.length) z.z_org_taxiout30 = taxi.reduce((s, l) => s + l.taxiOutMin, 0) / taxi.length; else { z.z_org_taxiout30 = null; missing.push('z_org_taxiout30'); }
  // busier than usual: this hour / day vs the same weekday over the 4 weeks before (timetable only)
  const vs = (apt, pick, hourOf, sel, key, serviceDate = flightDate) => {
    const weeks = [7, 14, 21, 28].map(w => addDays(serviceDate, -w));
    if (![serviceDate, ...weeks].every(d => scheduleCovered(apt, d))) { missing.push(key); return null; }
    const count = d => visibleLog.filter(l => sel(l) && pick(l) === d && hourOf(l)).length;
    const prev = weeks.reduce((s, d) => s + count(d), 0);
    return count(serviceDate) / Math.max(prev / 4, 1);
  };
  const oh = Math.floor(localMinutes(target.schedDep, target.originTz) / 60);
  z.z_org_hour_vs_typ = vs(target.origin, l => localDate(l.schedDep, target.originTz), l => Math.floor(localMinutes(l.schedDep, target.originTz) / 60) === oh, l => l.origin === target.origin, 'z_org_hour_vs_typ');
  const dTz = target.destTz ?? target.originTz;
  if (validArrival(target)) {
    const ah = Math.floor(localMinutes(target.schedArr, dTz) / 60);
    const arrivalDate = localDate(target.schedArr, dTz);
    z.z_dst_arrhour_vs_typ = vs(target.dest, l => validArrival(l) ? localDate(l.schedArr, dTz) : '',
      l => validArrival(l) && Math.floor(localMinutes(l.schedArr, dTz) / 60) === ah,
      l => l.dest === target.dest, 'z_dst_arrhour_vs_typ', arrivalDate);
  } else { z.z_dst_arrhour_vs_typ = null; missing.push('z_dst_arrhour_vs_typ'); }
  z.z_org_day_vs_typ = vs(target.origin, l => localDate(l.schedDep, target.originTz), () => true, l => l.origin === target.origin, 'z_org_day_vs_typ');
  // network-wide airline record and this plane's 30-day record need a national feed: not available live
  for (const k of ['z_car_d1_rate', 'z_car_d1_canc', 'z_car_d3_rate', 'z_car_d3_canc', 'z_car_day_vs_typ',
    'z_tail30_rate', 'z_tail30_canc', 'z_tail30_n', 'z_tail7_rate', 'z_type60_rate', 'z_type60_canc', 'z_model', 'z_ftyp_type60']) z[k] = null;
  missing.push('z_car_*', 'z_tail*', 'z_type60_*', 'z_model', 'z_ftyp_type60');
  return { z, missing };
}

/** Attach the persisted local receiver timestamp to aircraft metadata. The
 * cache envelope's clock is authoritative, not a provider body field.
 * Legacy cache records without a finite receiver timestamp stay unknown.
 * Do not rewrite or delete earlier cache bytes or make another paid call.
 */
export function normalizedRegistration(value) {
  if (typeof value !== 'string') return null;
  const reg = value.toUpperCase().replace(/\s+/g,'');
  return /^[A-Z0-9][A-Z0-9-]{0,15}$/.test(reg) ? reg : null;
}
export function aircraftResponseMatchesRegistration(body, requested) {
  const reg = normalizedRegistration(requested);
  if (!reg || !body || typeof body !== 'object' || Array.isArray(body)) return false;
  const supplied = [body.reg, body.registration].filter(x=>x!=null);
  // An endpoint parameter is not affirmative returned aircraft identity.
  return supplied.length>0 && supplied.every(x=>normalizedRegistration(x)===reg);
}
export function aircraftFactsReceipt(record, expectedRegistration = null) {
  if (!record?.data || typeof record.data !== 'object' ||
      Array.isArray(record.data) || !Number.isFinite(record.at)) return null;
  // Live consumers always supply the lookup identity. The one-argument
  // form remains available to explicitly synthetic standalone fixtures.
  if (expectedRegistration !== null && (!normalizedRegistration(expectedRegistration) ||
      record.responseRegistrationVerified !== true ||
      record.registration !== normalizedRegistration(expectedRegistration))) return null;
  return {...record.data, receiverObservedAtMs:record.at};
}

/** Plane facts from an AeroDataBox aircraft answer (build_extra_hist.py z_seats / z_age / z_eng / z_mfr). */
export function planeFacts(ac, flightDate, T) {
  // Untagged historical fixtures remain research-only inputs. Every live
  // acquisition/cache read must pass through aircraftFactsReceipt.
  if (!ac || (Object.hasOwn(ac,'receiverObservedAtMs') &&
      (!Number.isFinite(T) || !Number.isFinite(ac.receiverObservedAtMs) ||
       ac.receiverObservedAtMs > T)))
    return { z_seats: null, z_age: null, z_eng: null, z_mfr: null };
  const year = Number(flightDate.slice(0, 4));
  const built = ac.firstFlightDate ? Number(String(ac.firstFlightDate).slice(0, 4)) : ac.deliveryDate ? Number(String(ac.deliveryDate).slice(0, 4)) : null;
  let age = built ? year - built : Number.isFinite(ac.ageYears) ? Math.floor(ac.ageYears) : null;
  if (age !== null && (age < 0 || age > 60)) age = null;
  const mfrText = String(ac.manufacturer ?? ac.typeName ?? ac.model ?? '').toUpperCase();
  const mfr = /BOEING/.test(mfrText) ? 1 : /AIRBUS/.test(mfrText) ? 2 : /EMBRAER/.test(mfrText) ? 3 : /BOMBARDIER|CANADAIR|MITSUBISHI|CRJ/.test(mfrText) ? 4 : /MCDONNELL|DOUGLAS/.test(mfrText) ? 5 : mfrText ? 0 : null;
  return {
    z_seats: Number.isFinite(ac.numSeats) ? ac.numSeats : null, z_age: age,
    z_eng: Number.isFinite(ac.numEngines) ? ac.numEngines : Number.isFinite(ac.numOfEngines) ? ac.numOfEngines : null, z_mfr: mfr,
  };
}

/** The plane's last leg the evening before (only when T is on the flight's own date and that leg surely landed). */
export function eveningBefore(target, T, yLegs) {
  const none = { z_prev_last_arrdelay: null, z_prev_last_arr_late: null, z_prev_legs: null, z_prev_any_canc: null };
  if (!yLegs?.length || lagDays(target, T) !== 1) return none;
  const legs = [...yLegs].filter(l=>!l.identityConflict && legSeenBy(l,T))
    .sort((a,b)=>a.schedDep-b.schedDep);
  if(!legs.length) return none;
  const last = legs.at(-1);
  if (last.status === 'CanceledUncertain') return none;
  if (!validArrival(last)) return none;
  const land = last.schedArr + 3 * HOUR;
  if (land > T) return none;
  // The prior night's retrieved row can include an arrival event that is
  // later than the actual source receipt. Do not turn that unobserved clock
  // into yesterday's aircraft-arrival delay for this prediction.
  const arrObserved = Number.isFinite(last.actArr) &&
    last.actArr <= last.seenAt && last.actArr <= T;
  const o = arrObserved ? outcomeOf(last) : null;
  const arrMin = last.schedArr === null ? null : localMinutes(last.schedArr, last.destTz ?? target.originTz);
  return {
    z_prev_last_arrdelay: o && o.arrDelayMin !== null ? Math.min(300, Math.max(-60, o.arrDelayMin)) : null,
    z_prev_last_arr_late: arrMin === null ? null : (arrMin >= 1380 || arrMin < 180 ? 1 : 0),
    z_prev_legs: legs.length,
    // A known positive remains positive. But if ANY previous aircraft leg
    // has only an ambiguous cancellation/unknown provider state, absence
    // of confirmed cancellation on the other legs is not a proven zero.
    z_prev_any_canc: legs.some(l => l.cancelled === true) ? 1 :
      legs.some(l => l.status === 'CanceledUncertain' ||
        l.cancelUncertain === true || l.status === 'Unknown') ? null : 0,
  };
}

/** Exact route and operating identity for a historical single-flight-number
 * feature. A source flight-number search is not evidence that returned rows
 * all identify the same operating scheduled flight. */
export function sameFlightHistory(target,l) {
  return Boolean(target && l && !l.identityConflict &&
    typeof target.flight === 'string' && target.flight &&
    typeof target.carrier === 'string' && target.carrier &&
    typeof target.origin === 'string' && target.origin &&
    typeof target.dest === 'string' && target.dest &&
    l.flight === target.flight && l.carrier === target.carrier &&
    l.origin === target.origin && l.dest === target.dest &&
    Number.isFinite(l.schedDep) && Number.isFinite(target.schedDep) &&
    l.schedDep < target.schedDep);
}

/**
 * Dec 28: a next-day board row often has no call sign, so a regional flight keeps its selling
 * airline (UA6164) while the same flight's past legs carry the operator from their call signs
 * (OO6164, SkyWest). BTS, and so training, files it under the operator. When the target names
 * only the selling airline, return the operator its own past legs show: same selling airline,
 * number and route, received by T, in the 29 days before, at least minLegs of them, and all
 * naming one operator. Otherwise null (the target is left as it is).
 */
export function operatorFromHistory(target, legs, T, { minLegs = 3 } = {}) {
  if (!target || target.carrier !== target.marketing || !Number.isFinite(T)) return null;
  const tz = target.originTz ?? 'UTC';
  const date = localDate(target.schedDep, tz);
  const same = (legs ?? []).filter(l => l && !l.identityConflict &&
    l.marketing === target.marketing && l.digits === target.digits &&
    l.origin === target.origin && l.dest === target.dest &&
    Number.isFinite(l.schedDep) && l.schedDep < target.schedDep && legSeenBy(l, T) &&
    localDate(l.schedDep, tz) >= addDays(date, -29) && localDate(l.schedDep, tz) < date);
  if (same.length < minLegs) return null;
  const ops = new Set(same.map(l => l.carrier));
  if (ops.size !== 1) return null;
  const op = [...ops][0];
  if (!op || op === target.marketing || !/^[A-Z0-9]{2}$/.test(op)) return null;
  return { carrier: op, legs: same.length };
}

export function visibleFlightHistoryRows(target, history, T) {
  if (!Number.isFinite(T)) throw Error('Original history requires an explicit as-of cutoff');
  const tz = target.originTz ?? 'UTC';
  const date = localDate(target.schedDep,tz);
  // Reconcile on the target's independently known origin-local service date,
  // not an unverified timezone from each historical provider row.
  const eligible = (history ?? []).filter(l => sameFlightHistory(target,l) &&
    legSeenBy(l,T) && Math.abs(l.schedDep)<=8.64e15).map(l => ({...l,
      key: target.flight + '|' + target.origin + '|' + localDate(l.schedDep,tz)}));
  return mergeLegs(eligible).filter(l => !l.identityConflict &&
    localDate(l.schedDep,tz) >= addDays(date,-29) && localDate(l.schedDep,tz) < date);
}

/** A persisted history envelope cannot prove rows received after its own
 * original response or after the current source cutoff. Old bytes remain
 * untouched; unsupported rows never trigger additional aircraft lookups. */
export function historyReceiptRows(target,record,T) {
  if (!Number.isFinite(T) || !Number.isFinite(record?.pulledAt) ||
      record.pulledAt>T || !Array.isArray(record.legs)) return [];
  return visibleFlightHistoryRows(target,record.legs,record.pulledAt);
}

/** Flight number's recent record (train_model.py add_recent_record) and usual plane (z_ftyp_*), from its history. */
export function flightHistory(target, history, aircraftByReg, T, registry = null) {
  if (!Number.isFinite(T)) throw Error('Original history requires an explicit as-of cutoff');
  const date = localDate(target.schedDep, target.originTz);
  const recent = { n: 0, disrupted: 0 };
  const seats = [], ages = [];
  const unique = visibleFlightHistoryRows(target,history,T);
  for (const l of unique) {
    // The provider history endpoint is a *search*, not proof that every
    // returned item is the same operating flight and route. In particular,
    // marketing/operating codeshares and reused flight numbers may appear in
    // responses. Never use unrelated legs for this flight's disruption rate.
    if (!sameFlightHistory(target, l) || !legSeenBy(l,T)) continue;
    const d = localDate(l.schedDep, target.originTz ?? 'UTC');
    if (d >= date) continue;
    if (d >= addDays(date, -14)) {
      // A provider revised/arrival timestamp alone is not observed gate-out.
      // Future departure event clocks, even in a received response, cannot
      // establish a historical negative or a known delay at the cutoff.
      const departedByCutoff = Number.isFinite(l.actDep) &&
        l.actDep <= l.seenAt && l.actDep <= T;
      const cancelledByCutoff = l.cancelled === true && l.status !== 'CanceledUncertain';
      if (departedByCutoff || cancelledByCutoff) {
        recent.n++;
        if (cancelledByCutoff || l.actDep - l.schedDep >= 15 * MIN)
          recent.disrupted++;
      }
    }
    // Dec 27: with the FAA registry loaded, these come from it, as in training (z_ftyp_seats/age).
    if (d <= addDays(date, -2) && d >= addDays(date, -29) && l.reg && registry) {
      const f = registry.facts(l.reg, Number(d.slice(0, 4)));
      if (f.z_seats !== null) seats.push(f.z_seats);
      if (f.z_age !== null) ages.push(f.z_age);
    } else if (d <= addDays(date, -2) && d >= addDays(date, -29) && l.reg && aircraftByReg?.[l.reg]) {
      const f = planeFacts(aircraftByReg[l.reg], d, T);
      if (f.z_seats !== null) seats.push(f.z_seats);
      if (f.z_age !== null) ages.push(f.z_age);
    }
  }
  const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
  return { recent, known: unique.length > 0,
    z_ftyp_seats: mean(seats), z_ftyp_age: mean(ages) };
}

/**
 * ctx: { T, target (leg), network (legs seen at the airports), log (outcome log legs), covered(apt, date),
 *        planeLegs, planeLegsYesterday, aircraft, history, aircraftByReg, weather (by ICAO), faa {events, plans}, nws {IATA: point} }
 * Returns { input, missing, hoursUntilDeparture }.
 */
export function buildInput(ctx) {
  const { T, target } = ctx;
  const missing = [];
  const tz = target.originTz ?? 'UTC';
  const date = localDate(target.schedDep, tz);
  const { counts, extra } = countsAt(ctx.network ?? [], target, T, { cancMinPastMin: Number.isFinite(ctx.cancTodayMinPastMin) ? ctx.cancTodayMinPastMin : 0 });
  // A partly received airport board is not evidence of zero traffic.
  // Keep raw nulls for structural source-default auditing without altering
  // the original peer-trained numeric encoder or its saved model weights.
  const destTz = target.destTz ?? tz;
  const destDepDate = localDate(target.schedDep, destTz);
  const arrivalKnown = validArrival(target);
  const destArrDate = arrivalKnown ? localDate(target.schedArr, destTz) : null;
  const originCovered = ctx.covered?.(target.origin,date) === true;
  const destDeparturesCovered = ctx.covered?.(target.dest,destDepDate) === true;
  const destArrivalsCovered = arrivalKnown && ctx.covered?.(target.dest,destArrDate) === true;
  if (!arrivalKnown) missing.push('destination scheduled arrival');
  const scheduleCovered = ctx.scheduleCovered ?? ctx.covered ?? (()=>false);
  const bankWindow = center => [center - 30*MIN, center + 30*MIN];
  const departureHour = Math.floor(localMinutes(target.schedDep,tz)/60)*60;
  const hourStart = zonedToUtc(date,departureHour,tz);
  const unknownCount = () => ({n:null,bad:null});
  if (!originCovered) {
    missing.push('origin board');
    for (const k of ['o_today','o_hour','oc_today','o_arr_today','o_arr_hour'])
      counts[k] = unknownCount();
    for (const k of ['x_origin_bank','x_origin_daily_deps','x_o_canc_today',
      'x_oc_canc_today','h_origin_hour_deps','h_carrier_origin_hour_deps',
      'h_route_day_deps']) extra[k] = null;
  }
  if (!destDeparturesCovered) {
    missing.push('destination departure board');
    for (const k of ['d_today','d_hour']) counts[k] = unknownCount();
    extra.x_d_canc_today = null;
  }
  if (!destArrivalsCovered) {
    missing.push('destination board');
    for (const k of ['d_arr_today','d_arr_hour']) counts[k] = unknownCount();
    extra.x_dest_arr_bank = null;
  }
  // Timetable features need positive receipt evidence independently of
  // observed movement coverage. Preserve qualifying outcome counts.
  if (!scheduleCovered(target.origin,date,bankWindow(target.schedDep))) {
    extra.x_origin_bank = null; missing.push('origin schedule bank');
  }
  if (!scheduleCovered(target.origin,date,[hourStart,hourStart+HOUR-1])) {
    for (const k of ['h_origin_hour_deps','h_carrier_origin_hour_deps']) extra[k]=null;
    missing.push('origin schedule hour');
  }
  if (!scheduleCovered(target.origin,date)) {
    for (const k of ['x_origin_daily_deps','h_route_day_deps']) extra[k]=null;
    missing.push('origin schedule day');
  }
  if (arrivalKnown && !scheduleCovered(target.dest,destArrDate,bankWindow(target.schedArr))) {
    extra.x_dest_arr_bank = null; missing.push('destination schedule bank');
  }
  // The live feed qualifies each registration-response day and their joint
  // no-overlap identity first. Only combine yesterday if the current-day
  // assignment itself was verified; otherwise no historic inference.
  const qualifiedRotation = Array.isArray(ctx.planeLegs)
    ? [...ctx.planeLegs,...(Array.isArray(ctx.planeLegsYesterday) ? ctx.planeLegsYesterday : [])]
    : null;
  const inb = inboundState(target, qualifiedRotation, T);
  if (!inb.known) missing.push('plane legs today');
  if (inb.sourceUncertain) missing.push('inbound previous departure state');
  // where the inbound plane is coming from: that airport's departures so far today (build_features.py x_up_*)
  const up = inb.prevLeg?.origin;
  // Dec 29: build_features.py sets x_up_* to 0 when the plane has no same-date
  // predecessor into this origin (first flight of its day, or an overnight
  // inbound dated the day before). Live matches that instead of calling it
  // missing; the encoder already reads null as 0, so the score is unchanged.
  // LIVE_X_UP_TRAINING_ZERO=0 restores the original check.
  const noSameDayUp = inb.known && !inb.sourceUncertain &&
    (!inb.prevLeg || localDate(inb.prevLeg.schedDep, inb.prevLeg.originTz ?? tz) !== date);
  if (ctx.xUpTrainingZero !== false && noSameDayUp) {
    counts.x_up_today = { n: 0, bad: 0 }; counts.x_up_hour = { n: 0, bad: 0 };
  } else if (up && ctx.covered?.(up, localDate(T, inb.prevLeg.originTz ?? tz))) {
    const upDeps = (ctx.network ?? []).filter(l => legSeenBy(l,T) && l.origin === up && localDate(l.schedDep, inb.prevLeg.originTz ?? tz) === localDate(T, inb.prevLeg.originTz ?? tz));
    const hi = T - 15 * MIN; let n = 0, bad = 0, nh = 0, bh = 0;
    for (const l of upDeps) { if (l.schedDep > hi) continue; const s = depStateAt(l, T); if (s.unknown) continue; n++; bad += s.bad; if (l.schedDep > hi - HOUR) { nh++; bh += s.bad; } }
    counts.x_up_today = { n, bad }; counts.x_up_hour = { n: nh, bad: bh };
  } else {
    // Missing upstream identity or coverage is UNKNOWN, not true zero source.
    counts.x_up_today = {n:null,bad:null};
    counts.x_up_hour = {n:null,bad:null};
    missing.push(up ? 'inbound origin board' : 'inbound upstream source');
  }
  const wxO = ctx.weather?.[target.originIcao ?? 'K' + target.origin], wxD = ctx.weather?.[target.destIcao ?? 'K' + target.dest];
  // A missing booked/provider arrival cannot be replaced by a generic flight
  // duration for arrival-specific forecasts or operational programs.
  const arrT = arrivalKnown ? target.schedArr : null;
  const wxo = metarAt(wxO?.metars, T), wxd = metarAt(wxD?.metars, T);
  // Dec 28: ctx.tafTrainingTail reads a target past the forecast's end as training did (weather.mjs tafAt)
  const tafOpt = { trainingTail: ctx.tafTrainingTail === true, emptyVisibAbsent: ctx.tafEmptyVisibAbsent === true };
  const wxfo = tafAt(wxO?.tafs, T, target.schedDep, tafOpt), wxfd = arrivalKnown ? tafAt(wxD?.tafs, T, arrT, tafOpt) : tafAt([], T, target.schedDep, tafOpt);
  for (const [k, w] of Object.entries({ wxo, wxd, wxfo, wxfd })) if (!w.known) missing.push(k);
  const strip = w => {
    const { known, obsTime: _o, issueTime: _i, ...rest } = w;
    if (known) return rest;
    // The saved peer encoder is intentionally immutable: it maps null binary
    // flags to a numeric zero. Retain null source evidence here, so the
    // separate structural source-health audit can distinguish an imputed zero
    // from an observed weather-free zero. Do not invent clear conditions.
    return { ...rest, cat: 'UNKNOWN', ts: null, fz: null, windy: null,
      ...('tts' in rest ? { tts: null, tifr: null } : {}) };
  };
  const faa = ctx.faa ? faaFeatures(ctx.faa, { origin: target.origin, dest: target.dest, T, dep: target.schedDep, arr: arrT }) : null;
  if (!faa || ctx.faa?.complete === false) missing.push('FAA advisories');
  // Dec 27: FAA plan inputs count only when every plan carries the FAA posting time and our receipt time.
  const planClock = Boolean(faa) && planClockQualified(ctx.faa, T);
  if (faa && !planClock) { faa.z_o_plan = null; faa.z_d_plan = null; missing.push('FAA plan posting times');
    if ('z_o_plan_now' in faa) { faa.z_o_plan_now = null; faa.z_d_plan_now = null; } }
  // Dec 28: ctx.nwsTrainingRows reads Iowa State rows as training did (nws.mjs spcRow/vtecRow)
  const nwsOpt = { trainingRows: ctx.nwsTrainingRows === true };
  const nwsO = nwsFeatures(ctx.nws?.[target.origin], target.schedDep, T, nwsOpt), nwsD = nwsFeatures(arrivalKnown ? ctx.nws?.[target.dest] : null, arrT, T, nwsOpt);
  if (!nwsO.spcKnown) missing.push('NWS SPC origin');
  if (!nwsO.vtecKnown) missing.push('NWS VTEC origin');
  if (!nwsD.spcKnown) missing.push('NWS SPC destination');
  if (!nwsD.vtecKnown) missing.push('NWS VTEC destination');
  const zn = {};
  for (const [s, f] of [['o', nwsO], ['d', nwsD]]) {
    zn[`z_${s}_spc`] = f.spcKnown ? f.spc : null;
    for (const c of NWS_CATEGORIES) zn[`z_${s}_nws_${c}`] = f.vtecKnown ? f[c] : null;
  }
  const lf = logFeatures(target, T, { log: ctx.log ?? [], covered: ctx.covered ?? (() => false), scheduleCovered, lagFinalAt: ctx.lagFinalAt ?? null });
  if (ctx.national?.days) {
    // Dec 27: airline-wide, plane and aircraft-model records from the national feed (national.mjs).
    const nat = nationalFeatures(target, T, addDays(date, -outcomeLagDays(target, T, ctx.lagFinalAt ?? null)), date, ctx.national.days,
      { tailReg: ctx.national.tailReg, model: ctx.national.model, historyModels: ctx.national.historyModels ?? [], modelKey: ctx.national.modelKey ?? 'adb' });
    Object.assign(lf.z, nat.z);
    lf.missing = lf.missing.filter(m => !['z_car_*', 'z_tail*', 'z_type60_*', 'z_ftyp_type60'].includes(m)).concat(nat.missing);
  }
  // z_model is decided below, from the FAA registry when it is loaded
  missing.push(...lf.missing.filter(m => m !== 'z_model'));
  // Dec 27: with the FAA registry loaded (ctx.registry), plane facts and the aircraft-model code come
  // from it exactly as training built them; a tail the registry does not hold is unknown in training too.
  let plane, modelCode = {};
  const reg = ctx.registry ? (normalizedRegistration(target.reg) === target.reg ? target.reg : null) : null;
  if (ctx.registry && reg) {
    const f = ctx.registry.facts(reg, Number(date.slice(0, 4)));
    plane = { z_seats: f.z_seats, z_age: f.z_age, z_eng: f.z_eng, z_mfr: f.z_mfr };
    if (ctx.registry.list) modelCode = { z_model: f.z_model };
  } else {
    plane = planeFacts(ctx.registry ? null : ctx.aircraft, date, T);
    if (Object.values(plane).every(v=>v===null)) missing.push('plane facts');
  }
  if (ctx.registry && !reg) missing.push('z_model (plane registration unknown)');
  if (!ctx.registry?.list || !reg) missing.push('z_model');
  const eve = eveningBefore(target, T, ctx.planeLegsYesterday);
  const fh = flightHistory(target, ctx.history, ctx.aircraftByReg, T, ctx.registry ?? null);
  if (!fh.known) missing.push('flight number history');
  const inboundV3=v3InboundFields(target,inb,T);
  const inboundOriginFaa=v3InboundOriginFaa(ctx.faa,target,inb,T);
  const inboundPlanClock = inboundOriginFaa.planClock === true;
  const inboundOriginNws=v3InboundOriginNws(ctx.nws,target,inb,T,{trainingRows:ctx.nwsTrainingRows===true});
  missing.push(...v3InboundGaps(inboundV3,inboundOriginFaa,inboundPlanClock,inboundOriginNws,{trainingNaN:ctx.v3InboundTrainingNaN!==false}));
  const input = {
    carrier: target.carrier, origin: target.origin, dest: target.dest, flight: target.flight, date,
    // Dec 27: an unknown distance stays unknown (null), never a silent zero.
    depMin: localMinutes(target.schedDep, tz), distanceMiles: Number.isFinite(target.distanceMiles) ? target.distanceMiles : null,
    recent: fh.recent,
    inboundBucket: inb.inboundBucket, inboundDelayMin: inb.inboundDelayMin, slackBucket: inb.slackBucket,
    chainDelayMin: inb.chainDelayMin, chainCancelled: inb.chainCancelled,
    counts, weather: { wxo: strip(wxo), wxd: strip(wxd), wxfo: strip(wxfo), wxfd: strip(wxfd) },
    faaPlanClock: planClock ? 'POSTED_BY_CUTOFF' : 'UNKNOWN', faaInboundPlanClock: inboundPlanClock ? 'POSTED_BY_CUTOFF' : 'UNKNOWN',
    extra: {
      ...extra, h_days_to_holiday: daysToHoliday(date),
      ...(faa ?? {}), ...zn, ...lf.z, ...plane, ...modelCode, ...eve, ...inboundV3, ...inboundOriginFaa, ...inboundOriginNws,
      z_legs_today: inb.legsToday, z_ftyp_seats: fh.z_ftyp_seats, z_ftyp_age: fh.z_ftyp_age,
    },
  };
  // Dec 28: a loop, not Math.max(...t). Hub pairs hold 150,000+ log rows over 63 days, and spreading
  // that many arguments overflowed the call stack (DL751, F94131, UA2619 on folder -15).
  const latestSeen = rows => { let m = -Infinity; for (const l of rows ?? []) if (Number.isFinite(l?.seenAt) && l.seenAt > m) m = l.seenAt; return m === -Infinity ? null : m; };
  const nwsAt = apt => Number.isFinite(ctx.nws?.[apt]?.fetchedAt) ? ctx.nws[apt].fetchedAt : null;
  const nwsOldest = apt => Number.isFinite(ctx.nws?.[apt]?.oldestFamilyAt) ? ctx.nws[apt].oldestFamilyAt : nwsAt(apt);
  const faaSigned = (ctx.faa?.events ?? []).map(e => e.sig).filter(t => Number.isFinite(t) && t <= T);
  // Dec 27: where each input family came from, when we received it, and the time the data
  // describes. Times are epoch ms UTC; null means the feed holds no receipt for that family.
  const sourceTimes = {
    // seenAt is our first-known local receipt, not the airline-issued
    // schedule version/observation clock. Keep original data time unknown.
    targetFlight: { fetchedAt: Number.isFinite(target.seenAt) ? target.seenAt : null, dataTime: null },
    weatherOrigin: { observedAt: Number.isFinite(wxo.obsTime) ? wxo.obsTime : null, forecastIssuedAt: Number.isFinite(wxfo.issueTime) ? wxfo.issueTime : null },
    weatherDest: { observedAt: Number.isFinite(wxd.obsTime) ? wxd.obsTime : null, forecastIssuedAt: Number.isFinite(wxfd.issueTime) ? wxfd.issueTime : null },
    faaAdvisories: { fetchedAt: Number.isFinite(ctx.faa?.fetchedAt) ? ctx.faa.fetchedAt : null, latestSignedAt: faaSigned.length ? faaSigned.reduce((a, b) => (b > a ? b : a)) : null },
    nwsOrigin: { fetchedAt: nwsAt(target.origin), oldestFamilyAt: nwsOldest(target.origin) }, nwsDest: { fetchedAt: nwsAt(target.dest), oldestFamilyAt: nwsOldest(target.dest) },
    nwsInboundOrigin: { fetchedAt: inb.prevLeg?.origin ? nwsAt(inb.prevLeg.origin) : null },
    flightHistory: { fetchedAt: latestSeen(ctx.history) },
    planeLegs: { fetchedAt: latestSeen([...(ctx.planeLegs ?? []), ...(ctx.planeLegsYesterday ?? [])]) },
    inboundLeg: { fetchedAt: Number.isFinite(inb.prevLeg?.seenAt) ? inb.prevLeg.seenAt : null },
    aircraft: ctx.registry ? { fetchedAt: ctx.registry.fetchedAt ?? null, dataTime: Date.parse(ctx.registry.fileDate + 'Z'),
        source: 'FAA aircraft registry (ReleasableAircraft.zip: MASTER, DEREG, ACFTREF)', endpoint: ctx.registry.from ?? null }
      : { fetchedAt: Number.isFinite(ctx.aircraft?.receiverObservedAtMs) ? ctx.aircraft.receiverObservedAtMs : null },
    aircraftModelCode: ctx.registry?.list ? { fetchedAt: ctx.registry.fetchedAt ?? null, dataTime: Date.parse(ctx.registry.fileDate + 'Z'),
        endpoint: ctx.registry.from ?? null, list: ctx.registry.listSource ?? null } : { fetchedAt: null },
    ownOutcomeLog: { fetchedAt: latestSeen((ctx.log ?? []).filter(l => legSeenBy(l, T))) },
  };
  return { input, missing: [...new Set(missing)], sourceTimes, hoursUntilDeparture: (target.schedDep - T) / HOUR };
}

/** Scheduled departure instant of a booking-index flight ({date, departureLocal}) at its origin time zone. */
export const bookingDeparture = (f, tz) => zonedToUtc(f.date, Number(f.departureLocal.slice(0, 2)) * 60 + Number(f.departureLocal.slice(3, 5)), tz);
