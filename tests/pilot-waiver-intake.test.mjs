import test from 'node:test';
import assert from 'node:assert/strict';
import { checkWaiver, checkAll } from '../scripts/pilot-waiver-intake.mjs';

const good = { id: 'AA-1', carrier: 'AA', status: 'active', airports: ['ORD'], source: { url: 'https://example.com/waiver' },
  originalTravelStart: '2027-01-05', originalTravelEnd: '2027-01-07', rebookByDate: '2027-01-20', lastVerifiedAt: '2027-01-04T10:00:00Z' };

test('only a sourced, dated, recently verified, active waiver is usable', () => {
  const at = '2027-01-04T12:00:00Z';
  assert.equal(checkWaiver(good, at).state, 'USABLE');
  assert.equal(checkWaiver(good, '2027-01-06T12:00:00Z').state, 'RECHECK_REQUIRED');
  assert.equal(checkWaiver(good, '2027-01-21T12:00:00Z').state, 'EXPIRED');
  assert.equal(checkWaiver({ ...good, status: 'superseded' }, at).state, 'NOT_ACTIVE');
  for (const bad of [{ source: {} }, { lastVerifiedAt: null }, { originalTravelEnd: '2027-02-30' }, { airports: [] }, { lastVerifiedAt: '2027-02-01T00:00:00Z' }])
    assert.equal(checkWaiver({ ...good, ...bad }, at).state, 'INVALID', JSON.stringify(bad));
});

test('duplicate ids are refused and states are counted', () => {
  const report = checkAll([good, { ...good }], '2027-01-04T12:00:00Z');
  assert.deepEqual(report.counts, { USABLE: 1, INVALID: 1 });
  assert.throws(() => checkWaiver(good, 'not a date'));
});
