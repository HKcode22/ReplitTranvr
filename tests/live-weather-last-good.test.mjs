// Dec 29: each feed cycle runs in a new process; the airport-weather last good copy now survives in the store.
import test from 'node:test';
import assert from 'node:assert/strict';
import { memoryStore, readJson } from '../server/live/store.mjs';
import { createFeed } from '../server/live/feed.mjs';
import { fakeAdb, fakeFetch, FAKE_NOW, FAKE_WATCHLIST } from '../server/live/fake-sources.mjs';

test('a weather request that fails in a later cycle reuses the stored copy from the cycle before', async () => {
  const store = memoryStore();
  await createFeed({ adb: fakeAdb().adb, store, fetch: fakeFetch(), now: () => FAKE_NOW, readTrips: () => FAKE_WATCHLIST.trips, env: {} }).runCycle();
  const saved = await readJson(store, 'weather/last-good.json');
  const stations = Object.keys(saved ?? {});
  assert.ok(stations.length >= 2, JSON.stringify(stations));
  assert.ok(stations.some(id => saved[id].metars.length > 0));
  // a new process (new feed) 10 minutes later, with aviationweather.gov failing
  const later = FAKE_NOW + 10 * 60_000, base = fakeFetch({ now: later });
  const failingAwc = async url => { if (String(url).includes('aviationweather.gov')) throw Error('fetch failed'); return base(url); };
  await createFeed({ adb: fakeAdb({ now: later }).adb, store, fetch: failingAwc, now: () => later, readTrips: () => FAKE_WATCHLIST.trips, env: {} }).runCycle();
  const kept = await readJson(store, 'weather/last-good.json');
  for (const id of stations) assert.equal(kept[id].metars.length, saved[id].metars.length, id);
});
