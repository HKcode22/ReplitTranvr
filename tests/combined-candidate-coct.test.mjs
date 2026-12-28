// Dec 28 retrained candidate (v3 recipe, data through Oct 2026): the plain-Node scorer reproduces the Python models.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { loadCombined, scoreCombined } from '../server/ml/combined/combined-model.mjs';
import { featureVector } from '../server/ml/combined/features.mjs';
import { probability } from '../server/ml/combined/lightgbm-text.mjs';

const DIR = new URL('../models/candidates/coct-2026-10/', import.meta.url).pathname;
const bundle = loadCombined(DIR);
const fixtures = JSON.parse(gunzipSync(readFileSync(DIR + 'parity.json.gz')).toString('utf8'));

test('candidate coct-2026-10 is marked as a candidate trained through Oct 2026', () => {
  assert.equal(bundle.manifest.candidate, true);
  assert.equal(bundle.manifest.liveTrainedThrough, '2026-10-31');
  assert.deepEqual(bundle.horizons.map(h => h.hours), [2, 6, 24]);
});

for (const fx of fixtures) {
  test(`candidate parity: ${fx.name} (${fx.rows.length} real flights)`, () => {
    assert.ok(fx.rows.length >= 30);
    const comp = bundle.horizons.find(h => h.hours === fx.hours).heads[fx.head][fx.component];
    for (const r of fx.rows) assert.ok(Math.abs(probability(comp.model, featureVector(comp.meta, r.input)) - r.p) < 1e-6);
  });
}

test('candidate scores a flight with every head', () => {
  const s = scoreCombined(bundle, fixtures[0].rows[0].input, 2);
  for (const k of ['dot', 'cancel', 'material']) assert.ok(s[k] >= 0 && s[k] <= 1, k);
});
