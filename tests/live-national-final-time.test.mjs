// Dec 29: a day's boards count as final at 02:00 local the next day (was 04:00), so yesterday's
// national record is ready by 10:00 UTC instead of 12:00 UTC; LIVE_NATIONAL_FINAL_MINUTES=240 restores it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { finalPullAfter } from '../server/live/national.mjs';
import { settings } from '../server/live/feed.mjs';

test('boards are final at 02:00 local the next day by default', () => {
  assert.equal(new Date(finalPullAfter('2026-12-28', 'America/Los_Angeles')).toISOString(), '2026-12-29T10:00:00.000Z');
  assert.equal(new Date(finalPullAfter('2026-12-28', 'America/New_York')).toISOString(), '2026-12-29T07:00:00.000Z');
  assert.equal(new Date(finalPullAfter('2026-12-28', 'America/Los_Angeles', 240)).toISOString(), '2026-12-29T12:00:00.000Z');
});

test('the setting defaults to 120 minutes and 240 restores the original rule', () => {
  assert.equal(settings({}).nationalFinalMin, 120);
  assert.equal(settings({ LIVE_NATIONAL_FINAL_MINUTES: '240' }).nationalFinalMin, 240);
  assert.equal(settings({ LIVE_NATIONAL_FINAL_MINUTES: 'x' }).nationalFinalMin, 120);
  assert.equal(settings({ LIVE_NATIONAL_FINAL_MINUTES: '9999' }).nationalFinalMin, 120);
});
