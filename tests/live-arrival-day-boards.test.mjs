import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { arrivalDayAtDest } from '../server/live/feed.mjs';

// Dec 30: WN1622 (Dec 30) lands after local midnight at its destination, so its 24 h point lacked the
// destination's next-day schedule; the feed now pulls that day's two halves once.
const dep = Date.parse('2026-12-31T02:15:00Z'); // 8:15 PM CT, 9:15 PM ET on Dec 30

test('an arrival clock before the departure clock at the destination is the next day', () => {
  assert.equal(arrivalDayAtDest('00:40', dep, 'America/New_York'), '2026-12-31');
});

test('a same-day arrival needs no extra pull', () => {
  assert.equal(arrivalDayAtDest('23:30', dep, 'America/New_York'), null);
  assert.equal(arrivalDayAtDest('22:05', dep, 'America/Chicago'), null);
});

test('unreadable clocks or zones give no pull', () => {
  for (const v of [undefined, '', '7:05', '25:00', '24:10']) assert.equal(arrivalDayAtDest(v, dep, 'America/New_York'), null);
  assert.equal(arrivalDayAtDest('00:40', NaN, 'America/New_York'), null);
  assert.equal(arrivalDayAtDest('00:40', dep, null), null);
});

test('the feed pulls the arrival day only when missing and behind a switch', () => {
  const src = readFileSync(new URL('../server/live/feed.mjs', import.meta.url), 'utf8');
  assert.match(src, /pullArrivalDay: env\.LIVE_PULL_ARRIVAL_DAY !== '0'/);
  assert.match(src, /if \(!\(await boardMeta\(a\.d\.iata, arrDay, half\)\)\)/);
});
