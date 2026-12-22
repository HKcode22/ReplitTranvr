import test from 'node:test';
import assert from 'node:assert/strict';
import { createAeroDataBox, BudgetExceeded, memoryLedger } from '../server/live/aerodatabox.mjs';

const day = '2026-12-21';
const now = () => Date.parse(day + 'T20:00:00Z');
function make(cap, fetch, ledger = memoryLedger(), extra = {}) {
  return { ledger, adb: createAeroDataBox({ env: { AERODATABOX_API_KEY: 'synthetic', AERODATABOX_DAILY_UNIT_CAP: cap }, fetch, ledger, now, sleep: async () => {}, ...extra }) };
}

test('each retry is charged before dispatch and cannot exceed local cap', async () => {
  let calls = 0;
  const { adb, ledger } = make('4', async () => {
    calls++;
    assert.equal(await ledger.spent(day), calls * 2);
    return { status: 503 };
  });
  await assert.rejects(adb.flight('XX123', day), BudgetExceeded);
  assert.equal(calls, 2);
  assert.equal(await ledger.spent(day), 4);
});

test('uncertain transport failure retains reserved units, zero cap refuses all calls', async () => {
  let calls = 0;
  const fetch = async () => { calls++; throw Error('synthetic network loss'); };
  const { adb, ledger } = make('2', fetch);
  await assert.rejects(adb.flight('XX123', day), /synthetic network loss/);
  assert.equal(await ledger.spent(day), 2);
  await assert.rejects(adb.flight('XX123', day), BudgetExceeded);
  await assert.rejects(make('0', fetch).adb.airport('STL'), BudgetExceeded);
  assert.equal(calls, 1);
});

test('concurrent calls within one client cannot both reserve the last units', async () => {
  let calls = 0;
  const { adb, ledger } = make('2', async () => { calls++; return { status: 204 }; });
  const results = await Promise.allSettled([adb.flight('XX123', day), adb.flight('XX456', day)]);
  assert.equal(calls, 1);
  assert.equal(await ledger.spent(day), 2);
  assert.equal(results.filter(x => x.status === 'fulfilled').length, 1);
  assert.ok(results.find(x => x.status === 'rejected').reason instanceof BudgetExceeded);
});

test('invalid cap or ledger fails closed before any network call', async () => {
  let calls = 0;
  const fetch = async () => { calls++; return { status: 204 }; };
  for (const invalid of ['NaN', '-1', '1.5', 'Infinity']) {
    assert.throws(() => make(invalid, fetch), /nonnegative safe integer/);
  }
  const ledger = { spent: async () => NaN, add: async () => assert.fail('invalid ledger must not be changed') };
  await assert.rejects(make('10', fetch, ledger).adb.airport('STL'), /Invalid AeroDataBox unit ledger/);
  assert.equal(calls, 0);
});

test('failed durable reservation prevents dispatch', async () => {
  let calls = 0;
  const ledger = { spent: async () => 0, add: async () => { throw Error('synthetic disk failure'); } };
  await assert.rejects(make('10', async () => { calls++; }, ledger).adb.airport('STL'), /synthetic disk failure/);
  assert.equal(calls, 0);
});
