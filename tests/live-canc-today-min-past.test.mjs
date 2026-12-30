import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildInput } from '../server/live/inputs.mjs';

// Dec 30: the leak-fixed training counts a cancel in x_o/x_oc/x_d_canc_today only once its scheduled
// departure is 60+ min before T. LIVE_CANC_TODAY_MIN_PAST=60 makes live do the same; off by default.
const M = 60_000, T = Date.parse('2026-12-22T15:30:00Z');
const target = { key: 'WN999|STL|2026-12-22', flight: 'WN999', carrier: 'WN', origin: 'STL', dest: 'DEN', originTz: 'UTC', destTz: 'UTC',
  schedDep: T + 120 * M, schedArr: T + 225 * M, seenAt: T - 5 * M, status: 'Scheduled' };
const leg = (n, depMin, extra) => ({ ...target, key: `WN${n}|STL|2026-12-22`, flight: `WN${n}`, schedDep: T + depMin * M, schedArr: T + (depMin + 100) * M, seenAt: T - 2 * M, ...extra });
const network = [
  leg(1, -200, { status: 'Departed' }),
  leg(2, -90, { status: 'Canceled', cancelled: true }),  // 90 min before T: counts under both rules
  leg(3, -30, { status: 'Canceled', cancelled: true }),  // 30 min before T: only the original rule counts it
  leg(4, -20, { status: 'Departed' }),
];
const run = ctx => buildInput({ T, target, network, log: [], covered: () => true, ...ctx }).input.extra.x_o_canc_today;

test('off by default: both witnessed cancels count', () => {
  const a = run({}), b = run({ cancTodayMinPastMin: 0 });
  assert.equal(a, b);
});

test('at 60 min, a cancel 30 min before T counts as not cancelled, the denominator unchanged', () => {
  const off = run({}), on = run({ cancTodayMinPastMin: 60 });
  assert.ok(on < off, `${on} < ${off}`);
  const rc = (c, n) => (c + 0.2) / (n + 10);
  assert.ok(Math.abs(off - rc(2, 4)) < 1e-12, `off ${off}`);
  assert.ok(Math.abs(on - rc(1, 4)) < 1e-12, `on ${on}`);
});

test('the feed reads the switch and passes it to the inputs', () => {
  const src = readFileSync(new URL('../server/live/feed.mjs', import.meta.url), 'utf8');
  assert.match(src, /LIVE_CANC_TODAY_MIN_PAST/);
  assert.match(src, /cancTodayMinPastMin: cfg\.cancTodayMinPastMin/);
});
