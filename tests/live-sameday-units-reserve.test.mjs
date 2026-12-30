import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sameDayLaneOpen } from '../server/live/experiment.mjs';

// Dec 30 (Karim: always keep units left): the same-day 2 h lane pauses once the run's units left
// under its total cap reach the reserve, so the watched flights keep what is left.
test('the lane runs while the day and the run both have room', () => {
  assert.equal(sameDayLaneOpen({ spentToday: 5000, spentTotal: 20000, dailyCap: 13000, experimentCap: 50000 }), true);
});

test('the lane pauses at 70% of the daily cap, as before', () => {
  assert.equal(sameDayLaneOpen({ spentToday: 9100, spentTotal: 20000, dailyCap: 13000, experimentCap: 50000 }), false);
});

test('the lane pauses once 2,000 or fewer units are left under the run cap', () => {
  assert.equal(sameDayLaneOpen({ spentToday: 100, spentTotal: 48000, dailyCap: 13000, experimentCap: 50000 }), false);
  assert.equal(sameDayLaneOpen({ spentToday: 100, spentTotal: 47999, dailyCap: 13000, experimentCap: 50000 }), true);
});

test('a chosen reserve replaces the default, and 0 keeps only the run cap', () => {
  assert.equal(sameDayLaneOpen({ spentToday: 0, spentTotal: 45000, dailyCap: 13000, experimentCap: 50000, stopUnitsLeft: 6000 }), false);
  assert.equal(sameDayLaneOpen({ spentToday: 0, spentTotal: 49999, dailyCap: 13000, experimentCap: 50000, stopUnitsLeft: 0 }), true);
});

test('unreadable numbers close the lane', () => {
  assert.equal(sameDayLaneOpen({ spentToday: NaN, spentTotal: 0, dailyCap: 13000, experimentCap: 50000 }), false);
});

test('the supervisor asks this check before each lane batch', () => {
  const src = readFileSync(new URL('../scripts/live-experiment.mjs', import.meta.url), 'utf8');
  assert.match(src, /sameDayLaneOpen\(\{ spentToday: laneSpent\.byDay\[today\(\)\] \?\? 0, spentTotal: laneSpent\.total \?\? 0/);
  assert.match(src, /LIVE_SAMEDAY_STOP_UNITS_LEFT/);
});
