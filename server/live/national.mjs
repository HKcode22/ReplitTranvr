// Dec 27: the national feed. Training read the airline's whole-network record, each plane's
// 30-day record and each airline-and-aircraft-model 60-day record from US DOT on-time data,
// which covers every domestic flight but arrives about two months late. Live, the feed pulls
// departure and arrival boards (AeroDataBox, 2 units per airport per half day) at the 30
// busiest US airports, once a day after each day ends, plus tomorrow's schedule, and keeps
// one small daily summary per date. Most US flights depart or arrive at one of these airports.
import { addDays, localDate, zonedToUtc, HOUR } from './util.mjs';
import { outcomeOf, legSeenBy } from './normalize.mjs';

/** The 30 busiest US airports by passengers (FAA large hubs). */
export const TOP30 = Object.freeze(['ATL', 'DFW', 'DEN', 'ORD', 'LAX', 'JFK', 'LAS', 'MCO', 'MIA', 'CLT',
  'SEA', 'PHX', 'EWR', 'SFO', 'IAH', 'BOS', 'FLL', 'MSP', 'LGA', 'DTW',
  'PHL', 'SLC', 'BWI', 'DCA', 'SAN', 'IAD', 'TPA', 'BNA', 'AUS', 'MDW']);
const TOP = new Set(TOP30);

/** Local date on which a leg's outcome is surely known (landing + 3 h), as in build_extra_hist.py kdi. */
// Dec 29: a day's boards count as final this many minutes after the next local midnight. A summary
// files outcomes known by scheduled arrival + 3 h (outcomeDay), so its last legs are due by 21:00 local
// and 02:00 leaves 5 h for late landings. The original 04:00 kept yesterday's national record unknown
// until 12:00 UTC (4 AM on the west coast), so every 2 h, 6 h and 24 h point before then lacked it.
// LIVE_NATIONAL_FINAL_MINUTES=240 restores the original rule.
export const NATIONAL_FINAL_MINUTES_DEFAULT = 120;
export function finalPullAfter(date, tz, minutes = NATIONAL_FINAL_MINUTES_DEFAULT) {
  return zonedToUtc(addDays(date, 1), minutes, tz);
}

export function outcomeDay(l) {
  if (!Number.isFinite(l?.schedDep) || !Number.isFinite(l?.schedArr) || l.schedArr <= l.schedDep) return null;
  return localDate(l.schedArr + 3 * HOUR, l.originTz ?? 'UTC');
}

/** The outcome a leg shows by cutoff B, only from events the provider reported after they happened. */
function outcomeBy(l, B) {
  const seen = (f) => Number.isFinite(l[f]) && l[f] <= l.seenAt && l[f] <= B;
  if ((l.actDep != null && !seen('actDep')) || (l.actArr != null && !seen('actArr'))) return null;
  if (l.cancelled === true || l.diverted === true) return outcomeOf(l);
  return seen('actArr') ? outcomeOf(l) : null;
}

const add = (m, k, o) => { if (!k) return; const r = (m[k] ??= { n: 0, b: 0, c: 0 }); r.n++; r.b += o.dot; r.c += o.cancel; };

/**
 * Daily summary for local date D, built at time B from legs seen by B.
 * Outcomes are filed under the day they were surely known (as training's rolling sums are),
 * schedule counts under the flight's origin-local service date.
 * outcomeCovered: airports whose both half-day boards for D and D-1 (late flights known on D)
 * were received after each half ended. scheduleCovered: airports with both halves of D received
 * at least once. Only a summary covering all 30 counts as national.
 */
// Dec 27: modelOf(reg) gives the FAA registry "mfr|model" string (training's type60 key) or null when the
// tail is not in the registry; without it the summary keys aircraft models by AeroDataBox's model name.
export function buildNationalDay(D, legs, B, { outcomeCovered = new Set(), scheduleCovered = new Set(), modelOf = null, modelKey = null } = {}) {
  const byCarrier = {}, byReg = {}, byCarrierModel = {}, schedByCarrier = {};
  const visible = legs.filter(l => !l.identityConflict && legSeenBy(l, B) && (TOP.has(l.origin) || TOP.has(l.dest)));
  for (const l of visible) {
    if (localDate(l.schedDep, l.originTz ?? 'UTC') === D) schedByCarrier[l.carrier] = (schedByCarrier[l.carrier] ?? 0) + 1;
    if (outcomeDay(l) !== D) continue;
    const o = outcomeBy(l, B);
    if (!o || !Number.isFinite(o.dot) || !Number.isFinite(o.cancel)) continue;
    add(byCarrier, l.carrier, o);
    add(byReg, l.reg, o);
    const m = modelOf ? (l.reg ? modelOf(l.reg) : null) : l.model;
    if (m) add(byCarrierModel, `${l.carrier}|${m}`, o);
  }
  const missingAirports = TOP30.filter(a => !outcomeCovered.has(a));
  const missingScheduleAirports = TOP30.filter(a => !scheduleCovered.has(a));
  return { schema: 'travnr-national-day-v1', date: D, builtAt: B, complete: missingAirports.length === 0,
    scheduleComplete: missingScheduleAirports.length === 0, missingAirports, missingScheduleAirports,
    legs: visible.length, byCarrier, byReg, byCarrierModel, schedByCarrier, modelKey: modelOf ? (modelKey ?? 'faa-registry') : 'adb' };
}

const r2 = (b, n) => (b + 2) / (n + 10);
const rc = (c, n) => (c + 0.2) / (n + 10);

/**
 * National inputs for one flight at cutoff T, from daily summaries (Map date -> summary).
 * Returns { z, missing }. A window with any day not fully covered leaves its inputs unknown.
 * day1: the last day fully over by T (flight date minus the lag, as in logFeatures).
 */
export function nationalFeatures(target, T, day1, flightDate, days, { tailReg = null, model = null, historyModels = [], modelKey = 'adb' } = {}) {
  const z = {}, missing = [];
  const ok = d => { const s = days.get(d); return s && s.complete === true && Number.isFinite(s.builtAt) && s.builtAt <= T ? s : null; };
  const span = (n, end = day1) => Array.from({ length: n }, (_, k) => addDays(end, -k));
  const sum = (dates, pick) => {
    let n = 0, b = 0, c = 0;
    for (const d of dates) { const s = ok(d); if (!s) return null; const r = pick(s); if (r) { n += r.n; b += r.b; c += r.c; } }
    return { n, b, c };
  };
  // airline's whole-network record yesterday and over the last 3 days
  for (const [name, w] of [['d1', 1], ['d3', 3]]) {
    const s = sum(span(w), d => d.byCarrier[target.carrier]);
    if (!s) { z[`z_car_${name}_rate`] = null; z[`z_car_${name}_canc`] = null; missing.push(`z_car_${name} (national feed)`); continue; }
    z[`z_car_${name}_rate`] = r2(s.b, s.n); z[`z_car_${name}_canc`] = rc(s.c, s.n);
  }
  // this plane's last 30 and 7 days (2 and 6 h heads; the plane is not firm at 24 h)
  if (tailReg) {
    const t30 = sum(span(30), d => d.byReg[tailReg]), t7 = sum(span(7), d => d.byReg[tailReg]);
    if (t30 && t7) {
      z.z_tail30_rate = r2(t30.b, t30.n); z.z_tail30_canc = rc(t30.c, t30.n); z.z_tail30_n = Math.log1p(t30.n);
      z.z_tail7_rate = (t7.b + 1) / (t7.n + 5);
    } else { for (const k of ['z_tail30_rate', 'z_tail30_canc', 'z_tail30_n', 'z_tail7_rate']) z[k] = null; missing.push('z_tail* (national feed)'); }
  } else { for (const k of ['z_tail30_rate', 'z_tail30_canc', 'z_tail30_n', 'z_tail7_rate']) z[k] = null; missing.push('z_tail* (plane registration unknown)'); }
  // this airline's record on this aircraft model over 60 days (NaN when it flew none, as in training)
  // every day of the window must key models the same way as the model asked for
  const sameKey = span(60).every(d => { const x = ok(d); return !x || (x.modelKey ?? 'adb') === modelKey; });
  const type60 = m => { const s = sameKey ? sum(span(60), d => d.byCarrierModel[`${target.carrier}|${m}`]) : null; return s ? (s.n > 0 ? { rate: r2(s.b, s.n), canc: rc(s.c, s.n) } : { rate: NaN, canc: NaN }) : null; };
  if (model) {
    const t = type60(model);
    if (t) { z.z_type60_rate = Number.isNaN(t.rate) ? null : t.rate; z.z_type60_canc = Number.isNaN(t.canc) ? null : t.canc; }
    else { z.z_type60_rate = null; z.z_type60_canc = null; missing.push('z_type60_* (national feed)'); }
  } else { z.z_type60_rate = null; z.z_type60_canc = null; missing.push('z_type60_* (aircraft model unknown)'); }
  // the planes this flight number usually gets: mean of their model's 60-day record
  const ftyp = [];
  let ftypKnown = true;
  for (const m of historyModels) { const t = type60(m); if (!t) { ftypKnown = false; break; } if (!Number.isNaN(t.rate)) ftyp.push(t.rate); }
  if (ftypKnown) z.z_ftyp_type60 = ftyp.length ? ftyp.reduce((a, b) => a + b, 0) / ftyp.length : null;
  else { z.z_ftyp_type60 = null; missing.push('z_ftyp_type60 (national feed)'); }
  // the airline's flights on the flight date vs the same weekday over the 4 weeks before
  const weeks = [7, 14, 21, 28].map(w => addDays(flightDate, -w));
  const sched = d => { const s = days.get(d); return s && s.scheduleComplete === true && Number.isFinite(s.builtAt) && s.builtAt <= T ? (s.schedByCarrier[target.carrier] ?? 0) : null; };
  const cur = sched(flightDate), prev = weeks.map(sched);
  if (cur === null || prev.some(v => v === null)) { z.z_car_day_vs_typ = null; missing.push('z_car_day_vs_typ (national schedule)'); }
  else z.z_car_day_vs_typ = cur / Math.max(prev.reduce((a, b) => a + b, 0) / 4, 1);
  return { z, missing };
}
