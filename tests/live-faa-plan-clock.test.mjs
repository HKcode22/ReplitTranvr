// Dec 27: FAA plan inputs count live only when the FAA posting time and our receipt time are known.
// Offline and SYNTHETIC, plus one real FAA list row shape copied from the public page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { planClockQualified, advisoryListSendTimes, faaFeatures } from '../server/live/faa.mjs';

const H = 3_600_000, T = Date.parse('2026-12-27T18:00:00Z');
const plan = (o = {}) => ({ sig: T - 3 * H, apt: 'ORD', lvl: 1, postedAt: T - 3 * H, receivedAt: T - 2 * H, ...o });
const src = (plans, o = {}) => ({ events: [], plans, complete: true, fetchedAt: T - 60_000, coversFrom: T - 48 * H, ...o });

test('the FAA list gives each advisory its send time', () => {
  const html = '<tr><td><a href="/adv/adv_otherdis?adv_date=12272026&amp;advn=098">098</a></td><td>DCC</td><td>12/27/26</td><td>OPERATIONS PLAN</td><td>12/27/26 14:41</td></tr>';
  const t = advisoryListSendTimes(html);
  assert.equal(t.get('/adv/adv_otherdis?adv_date=12272026&advn=098'), Date.parse('2026-12-27T14:41:00Z'));
});

test('plans with posting and receipt times qualify; a missing or inverted clock does not', () => {
  assert.equal(planClockQualified(src([plan()]), T), true);
  assert.equal(planClockQualified(src([plan({ postedAt: null })]), T), false);
  assert.equal(planClockQualified(src([plan({ receivedAt: null })]), T), false);
  assert.equal(planClockQualified(src([plan({ postedAt: T - 4 * H })]), T), false);   // posted before signed
  assert.equal(planClockQualified(src([plan()], { coversFrom: T - 10 * H }), T), false); // 18 h not covered
  assert.equal(planClockQualified(src([plan()], { complete: false }), T), false);
});

test('a plan posted after the cutoff does not set the plan input', () => {
  const early = faaFeatures(src([plan()]), { origin: 'ORD', dest: 'STL', T, dep: T + 2 * H, arr: T + 3 * H });
  assert.equal(early.z_o_plan, 2);
  const late = faaFeatures(src([plan({ postedAt: T + 60_000, receivedAt: T + 120_000 })]), { origin: 'ORD', dest: 'STL', T, dep: T + 2 * H, arr: T + 3 * H });
  assert.equal(late.z_o_plan, null);
});
