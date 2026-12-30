// Dec 30: operations-plan UNTIL lines (LIVE_FAA_UNTIL=on). Offline and SYNTHETIC, in the shape of
// the real FAA operations plan page. Off by default: parse and inputs stay exactly as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAdvisory, advisoryLines, faaFeatures, untilTime, faaUntilOn } from '../server/live/faa.mjs';

const H = 3_600_000;
const html = '<pre>ATCSCC ADVZY 027 DCC 12/25/2026 OPERATIONS PLAN\nTERMINAL PLANNED:\n' +
  'UNTIL 0200 -JFK GROUND STOP/DELAY PROGRAM POSSIBLE\nAFTER 1500 -ASE/EGE GROUND STOP/DELAY PROGRAM POSSIBLE\n' +
  'UNTIL 1300 -SFO DELAY PROGRAM EXPECTED\nEN ROUTE CONSTRAINTS:\n26/12/25 09:37  DCCOPS.lxstn35</pre>';
const sig = Date.parse('2026-12-25T09:37:00Z');
const withClock = plans => plans.map(p => ({ ...p, postedAt: sig + 5 * 60_000, receivedAt: sig + 6 * 60_000 }));
const at = (plans, T, origin = 'JFK', dest = 'SFO') =>
  faaFeatures({ events: [], plans: withClock(plans), complete: true }, { origin, dest, T, dep: T + 2 * H, arr: T + 7 * H, planNow: true });

test('switch is off unless LIVE_FAA_UNTIL=on', () => {
  assert.equal(faaUntilOn({}), false);
  assert.equal(faaUntilOn({ LIVE_FAA_UNTIL: '1' }), false);
  assert.equal(faaUntilOn({ LIVE_FAA_UNTIL: 'on' }), true);
});

test('off: UNTIL lines are ignored and the parse is unchanged', () => {
  const r = parseAdvisory(advisoryLines(html));
  assert.deepEqual(r.plans.map(p => p.apt).sort(), ['ASE', 'EGE']);
  assert.ok(r.plans.every(p => !('until' in p)));
  const z = faaFeatures({ events: [], plans: withClock(r.plans), complete: true },
    { origin: 'JFK', dest: 'SFO', T: sig + H, dep: sig + 3 * H, arr: sig + 8 * H, planNow: false });
  assert.ok(!('z_o_plan_now' in z) && !('z_d_plan_now' in z));
});

test('on: UNTIL lines become plans with an end time; old plan inputs do not move', () => {
  const on = parseAdvisory(advisoryLines(html), { untilPlans: true });
  const u = on.plans.filter(p => p.until);
  assert.deepEqual(u.map(p => [p.apt, p.lvl, new Date(p.end).toISOString()]).sort(), [
    ['JFK', 1, '2026-12-26T02:00:00.000Z'],   // 0200 is after the 09:37 signature, so the next day
    ['SFO', 2, '2026-12-25T13:00:00.000Z']]);
  const off = parseAdvisory(advisoryLines(html));
  const T = sig + H;
  const a = at(on.plans, T), b = at(off.plans, T);
  for (const k of Object.keys(b)) if (!k.endsWith('_plan_now')) assert.deepEqual(a[k], b[k], k);
  assert.equal(a.z_o_plan_now, 2);   // JFK, possible, in force until 02:00
  assert.equal(a.z_d_plan_now, 3);   // SFO, expected, until 13:00
  const later = at(on.plans, Date.parse('2026-12-25T14:00:00Z'));
  assert.equal(later.z_o_plan_now, 2);
  assert.equal(later.z_d_plan_now, 0);  // SFO window ended before T
  assert.equal(at(on.plans, T, 'ORD', 'ASE').z_o_plan_now, 0);
  assert.equal(at(on.plans, sig + 19 * H).z_o_plan_now, null);   // plan older than 18 h
  assert.equal(at(on.plans, sig - H).z_o_plan_now, null);        // nothing posted yet
});

test('untilTime rolls to the next day only when the clock time has passed', () => {
  const s = Date.parse('2026-12-25T09:37:00Z');
  assert.equal(untilTime(s, 1300), Date.parse('2026-12-25T13:00:00Z'));
  assert.equal(untilTime(s, 200), Date.parse('2026-12-26T02:00:00Z'));
  assert.equal(untilTime(s, 2460), null);
});
