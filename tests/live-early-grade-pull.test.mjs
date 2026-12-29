// Dec 29: one arrival-board pull an hour after scheduled arrival grades on-time flights sooner; the 3 h pull stays.
import test from 'node:test';
import assert from 'node:assert/strict';
import { memoryStore, readJson, readJsonl } from '../server/live/store.mjs';
import { createFeed } from '../server/live/feed.mjs';
import { fakeAdb, fakeFetch, FAKE_NOW, FAKE_WATCHLIST } from '../server/live/fake-sources.mjs';
const MIN = 60_000, H = 60 * MIN;

async function frozenStore() {
  const store = memoryStore(), original = fakeAdb();
  const first = await createFeed({ adb: original.adb, store, fetch: fakeFetch(), now: () => FAKE_NOW, readTrips: () => FAKE_WATCHLIST.trips, env: {} }).runCycle();
  assert.equal(first.frozen, 1);
  const [frozen] = await readJsonl(store, 'scores/2026-12-22.jsonl');
  return { store, frozen };
}
const destPulls = calls => calls.filter(([kind, apt]) => kind === 'board' && apt === 'DEN').length;

test('an hour after scheduled arrival the destination board is pulled once, and the 3 h pull still follows', async () => {
  const { store, frozen } = await frozenStore();
  const at70 = frozen.scheduledArrival + 70 * MIN, p70 = fakeAdb({ now: at70 });
  await createFeed({ adb: p70.adb, store, now: () => at70, fetch: async () => { throw Error('no free calls'); }, readTrips: () => [], env: {} }).runCycle();
  assert.equal(destPulls(p70.calls), 1);
  const pending = await readJson(store, 'grading/pending.json', {});
  const done = await readJson(store, 'grading/done.json', {});
  if (done[frozen.hash] !== 'graded') {
    // not landed yet on that board: the early pull is spent once, the final pull waits for 3 h
    assert.ok(Number.isFinite(pending[frozen.flightKey].earlyPulled));
    assert.ok(!pending[frozen.flightKey].finalPulled);
    const at100 = frozen.scheduledArrival + 100 * MIN, p100 = fakeAdb({ now: at100 });
    await createFeed({ adb: p100.adb, store, now: () => at100, fetch: async () => { throw Error('no free calls'); }, readTrips: () => [], env: {} }).runCycle();
    assert.equal(destPulls(p100.calls), 0, 'no second early pull');
  }
});

test('LIVE_EARLY_GRADE_PULL_MINUTES=0 keeps only the 3 h pull', async () => {
  const { store, frozen } = await frozenStore();
  const at70 = frozen.scheduledArrival + 70 * MIN, p70 = fakeAdb({ now: at70 });
  await createFeed({ adb: p70.adb, store, now: () => at70, fetch: async () => { throw Error('no free calls'); }, readTrips: () => [], env: { LIVE_EARLY_GRADE_PULL_MINUTES: '0' } }).runCycle();
  assert.equal(destPulls(p70.calls), 0);
  const at4h = frozen.scheduledArrival + 4 * H, p4 = fakeAdb({ now: at4h });
  const out = await createFeed({ adb: p4.adb, store, now: () => at4h, fetch: async () => { throw Error('no free calls'); }, readTrips: () => [], env: { LIVE_EARLY_GRADE_PULL_MINUTES: '0' } }).runCycle();
  assert.equal(destPulls(p4.calls), 1);
  assert.equal(out.graded, 1, JSON.stringify(out));
});

test('an early pull that shows the landing grades the flight then', async () => {
  const { store, frozen } = await frozenStore();
  const at = frozen.scheduledArrival + 70 * MIN, p = fakeAdb({ now: at });
  const out = await createFeed({ adb: p.adb, store, now: () => at, fetch: async () => { throw Error('no free calls'); }, readTrips: () => [], env: {} }).runCycle();
  assert.equal(destPulls(p.calls), 1);
  assert.equal(out.graded, 1, JSON.stringify(out));
});
