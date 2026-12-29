// Dec 28: Iowa State lists an upgraded watch with its end before its start, and keeps outlook rows back to
// 1997. Training kept the first and dropped old rows by date; the live code dropped the whole family.
import test from 'node:test';
import assert from 'node:assert/strict';
import { nwsFeatures, fetchPoint } from '../server/live/nws.mjs';

const H = 3_600_000;
const T = Date.parse('2026-12-28T22:00:00Z'), X = Date.parse('2026-12-29T20:00:00Z');
const upgradedWatch = { issue: '2026-12-28T09:00:00Z', expire: '2026-12-27T18:25:00Z', phenomena: 'HW', significance: 'A' };
const warning = { issue: '2026-12-28T15:00:00Z', expire: '2026-12-29T21:00:00Z', phenomena: 'HW', significance: 'W' };
const outlook = { utc_issue: '2026-12-29T12:00:00Z', utc_expire: '2026-12-30T12:00:00Z', utc_product_issue: '2026-12-28T06:00:00Z', threshold: 'MRGL' };
const old1997 = { utc_issue: '1997-06-16T02:00:00Z', utc_expire: '1997-06-16T12:00:00Z', utc_product_issue: '1997-06-17T02:27:00Z', threshold: 'MDT' };

test('an upgraded watch listed with its end before its start keeps the family known, as in training', () => {
  const pt = { spc1: [outlook], spc2: [], spc3: [], vtec: [upgradedWatch, warning] };
  const strict = nwsFeatures(pt, X, T);
  assert.equal(strict.vtecKnown, false);
  const f = nwsFeatures(pt, X, T, { trainingRows: true });
  assert.equal(f.known, true);
  assert.equal(f.wind, 3);
  assert.equal(f.spc, 2);
});

test('an end-before-start row counts only where the training rule would count it', () => {
  // training: T >= issue, issue <= X + 1 h, expire >= X - 1 h
  const near = { issue: '2026-12-28T20:00:00Z', expire: '2026-12-28T19:55:00Z', phenomena: 'FA', significance: 'Y' };
  const pt = { spc1: [], spc2: [], spc3: [], vtec: [near] };
  const at = x => nwsFeatures(pt, x, T, { trainingRows: true }).flood;
  assert.equal(at(Date.parse('2026-12-28T20:30:00Z')), 1);
  assert.equal(at(Date.parse('2026-12-28T21:30:00Z')), 0);
});

test('old outlook rows with a bad interval are dropped by date first, as training did; a bad clock still fails', async () => {
  const fetch = async url => ({ status: 200, ok: true, json: async () => url.includes('vtec') ? { events: [] } : { outlooks: [old1997, outlook] } });
  const loose = await fetchPoint({ lat: 32.9, lon: -97.04 }, T, { fetch, receivedAt: () => T, trainingRows: true });
  assert.deepEqual(loose.spc1, [outlook]);
  const strict = await fetchPoint({ lat: 32.9, lon: -97.04 }, T, { fetch, receivedAt: () => T });
  assert.equal(strict.spc1, null);
  const badClock = async url => ({ status: 200, ok: true, json: async () => url.includes('vtec') ? { events: [] } : { outlooks: [{ ...outlook, utc_expire: 'not-a-clock' }] } });
  const b = await fetchPoint({ lat: 32.9, lon: -97.04 }, T, { fetch: badClock, receivedAt: () => T, trainingRows: true });
  assert.equal(b.spc1, null);
});

test('unreadable clocks and unknown codes still mark the family unknown with training rows on', () => {
  for (const bad of [{ ...warning, issue: '2026-12-22T25:00:00Z' }, { ...warning, significance: 'Q' }, null]) {
    assert.equal(nwsFeatures({ spc1: [], spc2: [], spc3: [], vtec: [bad] }, X, T, { trainingRows: true }).vtecKnown, false);
  }
  assert.equal(nwsFeatures({ spc1: [{ ...outlook, threshold: 'UNRECOGNIZED' }], spc2: [], spc3: [], vtec: [] }, X, T, { trainingRows: true }).spcKnown, false);
});
