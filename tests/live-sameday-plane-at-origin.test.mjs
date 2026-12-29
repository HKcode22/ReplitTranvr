// Dec 29: AeroDataBox can name a plane early by copying yesterday's plane for the same flight number
// (AA1424 ORD: N818AW, which flew ORD to SLC overnight). The lane skips a flight whose named plane is
// not at the departure airport on the boards it already read.
import test from 'node:test';
import assert from 'node:assert/strict';
import { planeAtOrigin, sameDaySelection } from '../server/live/sample.mjs';

const H = 3_600_000;
const T = Date.parse('2026-12-29T14:05:00Z');
const row = (key, origin, dest, dep, arr, reg) => ({ key, origin, dest, schedDep: T + dep * H, schedArr: T + arr * H, reg });
const target = { ...row('AA1424|ORD|2026-12-29', 'ORD', 'FLL', 0, 3, 'N818AW'), flight: 'AA1424' };

test('a plane whose last leg at the airport is an arrival there is at the airport', () => {
  const rows = [row('AA1713|STL|x', 'STL', 'ORD', -13, -12.5, 'N818AW')];
  assert.equal(planeAtOrigin(target, rows), true);
});

test('a plane that left the airport after arriving is elsewhere (AA1424 Dec 29)', () => {
  const rows = [row('AA1713|STL|x', 'STL', 'ORD', -13, -12.5, 'N818AW'), row('AA980|ORD|x', 'ORD', 'SLC', -10.25, -7.3, 'N818AW')];
  assert.equal(planeAtOrigin(target, rows), false);
});

test('no leg of the plane at the airport, another plane, or a leg over 20 h old does not count', () => {
  assert.equal(planeAtOrigin(target, []), false);
  assert.equal(planeAtOrigin(target, [row('X|STL|x', 'STL', 'ORD', -5, -4, 'N1')]), false);
  assert.equal(planeAtOrigin(target, [row('Y|STL|x', 'STL', 'ORD', -21, -20, 'N818AW')]), false);
  assert.equal(planeAtOrigin({ ...target, reg: null }, []), false);
});

test('the lane selection counts a named plane only when it is at the airport, when given the boards', () => {
  const leg = { ...target, marketing: 'AA', carrier: 'AA', digits: '1424', originTz: 'America/Chicago', destTz: 'America/New_York',
    actDep: null, cancelled: false, cancelUncertain: false, identityConflict: false, seenAt: T - 3 * H };
  const now = T - 170 * 60_000;
  const opts = { airport: 'ORD', dates: ['2026-12-29'], now, minLeadMinutes: 140, maxLeadMinutes: 200, supported: () => true };
  assert.ok(sameDaySelection([leg], opts).pick);
  const away = [row('AA980|ORD|x', 'ORD', 'SLC', -10.25, -7.3, 'N818AW')];
  const r = sameDaySelection([leg], { ...opts, planeRows: [leg, ...away] });
  assert.equal(r.pick, null);
  assert.equal(r.census.namedPlaneNotAtOrigin, 1);
  const home = [row('AA1713|STL|x', 'STL', 'ORD', -13, -12.5, 'N818AW')];
  assert.ok(sameDaySelection([leg], { ...opts, planeRows: [leg, ...home] }).pick);
});
