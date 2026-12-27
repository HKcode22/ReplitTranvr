// Dec 27: AeroDataBox refused the 29-day history request with HTTP 400 (Ultra allows 14 days).
// Offline and SYNTHETIC.
import test from 'node:test';
import assert from 'node:assert/strict';
import { memoryStore } from '../server/live/store.mjs';
import { createFeed, historyRanges } from '../server/live/feed.mjs';
import { fakeAdb, fakeFetch, FAKE_NOW, FAKE_WATCHLIST } from '../server/live/fake-sources.mjs';

const days = ([a, b]) => (Date.parse(b) - Date.parse(a)) / 86_400_000 + 1;

test('the 29 days before a flight split into pieces no longer than the plan allows', () => {
  for (const max of [7, 14, 30]) {
    const r = historyRanges('2026-12-28', max);
    assert.equal(r[0][0], '2026-11-29');
    assert.equal(r.at(-1)[1], '2026-12-27');
    assert.ok(r.every(x => days(x) <= max));
    assert.equal(r.reduce((s, x) => s + days(x), 0), 29);
  }
  assert.equal(historyRanges('2026-12-28', 14).length, 3);
});

function limitedAdb(maxDays) {
  const { adb, calls } = fakeAdb();
  const original = adb.flightHistory.bind(adb);
  adb.flightHistory = async (number, from, to) => {
    if (days([from, to]) > maxDays) { calls.push(['history-refused', number, from, to]); throw Error('AeroDataBox history call failed with HTTP 400'); }
    return original(number, from, to);
  };
  return { adb, calls };
}

test('with a 14-day plan limit every history piece succeeds and the flight scores', async () => {
  const store = memoryStore();
  const { adb, calls } = limitedAdb(14);
  const feed = createFeed({ adb, store, fetch: fakeFetch(), now: () => FAKE_NOW, readTrips: () => FAKE_WATCHLIST.trips, env: {} });
  const r = await feed.runCycle();
  assert.deepEqual(r.errors, []);
  assert.equal(r.frozen, 1);
  assert.equal(calls.filter(c => c[0] === 'history-refused').length, 0);
  assert.equal(calls.filter(c => c[0] === 'history').length, 3);
});

test('a refused history piece is not bought again the same UTC day', async () => {
  const store = memoryStore();
  const { adb, calls } = limitedAdb(14);
  const env = { AERODATABOX_HISTORY_MAX_DAYS: '30' };   // too long for this plan
  const feed = createFeed({ adb, store, fetch: fakeFetch(), now: () => FAKE_NOW, readTrips: () => FAKE_WATCHLIST.trips, env });
  const first = await feed.runCycle();
  assert.ok(first.errors.some(e => /HTTP 400/.test(e)));
  const second = await feed.runCycle();
  assert.ok(second.errors.some(e => /already failed today/.test(e)));
  assert.equal(calls.filter(c => c[0] === 'history-refused').length, 1);
});

test('strict input policy: a flight with missing inputs is not frozen or alerted, and the log names them', async () => {
  const store = memoryStore();
  const { adb } = fakeAdb();
  const lines = [];
  const feed = createFeed({ adb, store, fetch: fakeFetch(), now: () => FAKE_NOW, readTrips: () => FAKE_WATCHLIST.trips,
    env: { LIVE_INPUT_POLICY: 'strict' }, log: (...x) => lines.push(x.join(' ')) });
  const r = await feed.runCycle();
  assert.equal(r.frozen, 0);
  assert.equal(r.alerts, 0);
  assert.equal(r.incompleteNotScored >= 1, true);
  assert.ok(r.incomplete[0].missing.includes('z_car_*'));
  assert.ok(r.incomplete[0].missing.includes('FAA plan posting chronology unknown'));
  assert.ok(lines.some(l => /^incomplete: .*z_car_/.test(l)));
});
