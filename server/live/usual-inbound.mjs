// Dec 29: free "usual inbound" inputs for a 2 h model that does not need the plane named ahead.
// AeroDataBox names the plane for only ~5-20% of flights 3 h+ ahead, and often names yesterday's
// plane. Training (BTS) and the live boards both know, for every DEPARTED leg, which plane flew it.
// So for flight X at cutoff T we use:
//  - the flights that usually brought X's plane in over the last 28 days (pairs learned from
//    departed legs with a named plane: plane lands at X's origin on leg A, then flies X), and
//    today's copies of the top two, with their real status as seen by T;
//  - the carrier's flights due into X's origin 30-240 min before X (their real status by T).
// Every value is a real, time-stamped provider value about a real, named flight. Nothing is filled in
// and no plane is claimed: a flight with no pairing history has unknown (null) pairing inputs, as
// in training. Training builder: plane-source-research/build_ui_features.py (same definitions).
// A cancelled inbound counts as "not left" (training cannot know when a cancel was announced).
// Used only when LIVE_USUAL_INBOUND=on, and only written to shadow files (feed.mjs).
import { localDate, addDays } from './util.mjs';
import { legSeenBy } from './normalize.mjs';

const MIN = 60000;
export const UI_PAIR_DAYS = 28;
export const UI_FEATURES = Object.freeze([
  'ui1_share', 'ui1_found', 'ui1_left', 'ui1_dly', 'ui1_slack',
  'ui2_share', 'ui2_found', 'ui2_left', 'ui2_dly', 'ui2_slack',
  'uip_n', 'uip_n_left', 'uip_mean_dly', 'uip_max_dly', 'uip_min_slack', 'uip_n_tight', 'ui_has_pairs']);

const flightOf = l => l?.flight ?? (l?.carrier && l?.digits ? `${l.carrier}${l.digits}` : null);
const keyDate = l => String(l?.key ?? '').split('|')[2] ?? null;
const departed = l => l && !l.cancelled && Number.isFinite(l.actDep);

/**
 * Pairs for flights whose local date is D: [outKey, inKey] where outKey = "<flight>|<origin>" of the
 * flight X and inKey = "<flight>|<origin>" of the leg the same plane flew into X's origin just before.
 * legs: merged legs of D and D-1 (any airports). Only departed legs with a named plane count.
 */
export function dayPairs(legs, D) {
  const byReg = new Map();
  for (const l of legs ?? []) {
    if (!l || l.identityConflict || !l.reg || !departed(l) || !Number.isFinite(l.schedDep) || !flightOf(l)) continue;
    (byReg.get(l.reg) ?? byReg.set(l.reg, []).get(l.reg)).push(l);
  }
  const pairs = [];
  for (const list of byReg.values()) {
    list.sort((a, b) => a.schedDep - b.schedDep);
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1], b = list[i];
      if (keyDate(b) !== D || a.dest !== b.origin || a.carrier !== b.carrier) continue;
      if (!(b.schedDep - a.schedDep > 0 && b.schedDep - a.schedDep < 24 * 60 * MIN)) continue;
      pairs.push([`${flightOf(b)}|${b.origin}`, `${flightOf(a)}|${a.origin}`]);
    }
  }
  return { schema: 'travnr-ui-pairs-v1', date: D, pairs };
}

const weekdayOf = d => new Date(d + 'T00:00:00Z').getUTCDay();

/** Ranked usual inbound flights for target, from pairs of the 28 local days before its date. */
export function rankInbound(target, pairDays) {
  const D = localDate(target.schedDep, target.originTz ?? 'UTC');
  const outKey = `${flightOf(target)}|${target.origin}`;
  const all = new Map(), wd = new Map(), daysUsed = [];
  for (let k = 1; k <= UI_PAIR_DAYS; k++) {
    const d = addDays(D, -k), day = pairDays.get(d);
    if (!day) continue;
    daysUsed.push(d);
    const same = weekdayOf(d) === weekdayOf(D);
    for (const [o, i] of day.pairs) if (o === outKey) {
      all.set(i, (all.get(i) ?? 0) + 1);
      if (same) wd.set(i, (wd.get(i) ?? 0) + 1);
    }
  }
  const use = wd.size ? wd : all;
  const ranked = [...use.entries()].map(([k, n]) => { const [flight, origin] = k.split('|'); return { flight, origin, n }; })
    .sort((a, b) => b.n - a.n || (a.flight < b.flight ? -1 : a.flight > b.flight ? 1 : 0) || (a.origin < b.origin ? -1 : a.origin > b.origin ? 1 : 0));
  const total = ranked.reduce((s, r) => s + r.n, 0);
  return { ranked: ranked.map(r => ({ ...r, share: r.n / total })), daysUsed, sameWeekday: wd.size > 0 };
}

function leftAndDelay(y, T) {
  if (departed(y) && y.actDep <= T && legSeenBy(y, T)) return { left: 1, dly: (y.actDep - y.schedDep) / MIN };
  return { left: 0, dly: Math.max(0, (T - y.schedDep) / MIN) };
}

/**
 * Inputs for target at cutoff T. legs: merged legs around the target's date (the feed's network),
 * only rows seen by T are read. pairDays: Map(date -> dayPairs result).
 * Returns { inputs, provenance } with null for unknown values (never a guessed value).
 */
export function usualInboundInputs({ target, T, legs, pairDays }) {
  const seen = (legs ?? []).filter(l => l && !l.identityConflict && legSeenBy(l, T) && l.key !== target.key);
  const { ranked, daysUsed, sameWeekday } = rankInbound(target, pairDays);
  const inputs = {}, candidates = [];
  for (const k of [1, 2]) {
    const p = `ui${k}_`, r = ranked[k - 1];
    if (!r) {
      Object.assign(inputs, { [p + 'share']: ranked.length ? 0 : null, [p + 'found']: 0, [p + 'left']: 0, [p + 'dly']: null, [p + 'slack']: null });
      continue;
    }
    const y = seen.filter(l => flightOf(l) === r.flight && l.origin === r.origin && l.dest === target.origin &&
        l.carrier === target.carrier && Number.isFinite(l.schedArr) &&
        target.schedDep - l.schedArr >= 0 && target.schedDep - l.schedArr <= 20 * 60 * MIN)
      .sort((a, b) => b.schedArr - a.schedArr)[0];
    inputs[p + 'share'] = r.share;
    if (!y) { Object.assign(inputs, { [p + 'found']: 0, [p + 'left']: 0, [p + 'dly']: null, [p + 'slack']: null }); candidates.push({ inbound: `${r.flight} ${r.origin}`, share: r.share, found: false }); continue; }
    const { left, dly } = leftAndDelay(y, T);
    Object.assign(inputs, { [p + 'found']: 1, [p + 'left']: left, [p + 'dly']: dly,
      [p + 'slack']: left ? (target.schedDep - (y.schedArr + Math.max(0, dly) * MIN)) / MIN : null });
    candidates.push({ inbound: y.key, share: r.share, found: true, left: !!left, seenAt: y.seenAt, plane: left ? (y.reg ?? null) : null });
  }
  const pool = seen.filter(l => l.carrier === target.carrier && l.dest === target.origin && Number.isFinite(l.schedArr) &&
    l.schedArr >= target.schedDep - 240 * MIN && l.schedArr <= target.schedDep - 30 * MIN);
  const dls = [], sls = []; let nLeft = 0;
  for (const y of pool) {
    const { left, dly } = leftAndDelay(y, T); nLeft += left;
    dls.push(dly); sls.push((target.schedDep - (y.schedArr + Math.max(0, dly) * MIN)) / MIN);
  }
  Object.assign(inputs, {
    uip_n: dls.length, uip_n_left: nLeft,
    uip_mean_dly: dls.length ? dls.reduce((s, v) => s + v, 0) / dls.length : null,
    uip_max_dly: dls.length ? Math.max(...dls) : null,
    uip_min_slack: sls.length ? Math.min(...sls) : null,
    uip_n_tight: sls.filter(s => s < 30).length,
    ui_has_pairs: ranked.length ? 1 : 0 });
  return { inputs, provenance: { source: 'usual-inbound-v1', cutoff: T, pairDays: daysUsed.length, pairDaysFirst: daysUsed.at(-1) ?? null,
    pairDaysLast: daysUsed[0] ?? null, sameWeekday, candidates, poolFlights: pool.map(l => l.key) } };
}
