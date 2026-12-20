// Combined disruption model v2 (round 2 inputs): the plain-Node scorer must reproduce the Python-trained models exactly.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { loadCombined, scoreCombined, pickHorizon } from '../server/ml/combined/combined-model.mjs';
import { featureVector } from '../server/ml/combined/features.mjs';
import { probability } from '../server/ml/combined/lightgbm-text.mjs';

const DIR = new URL('../models/combined/v2/', import.meta.url).pathname;
const bundle = loadCombined(DIR);
const fixtures = JSON.parse(gunzipSync(readFileSync(DIR + 'parity.json.gz')).toString('utf8'));

test('v2 loads all three horizons and heads', () => {
  assert.equal(bundle.manifest.version, 'travnr-combined-v2');
  assert.deepEqual(bundle.horizons.map(h => h.hours), [2, 6, 24]);
  assert.equal(pickHorizon(bundle, 5).hours, 6);
});

test('v2 24 h model leaves out inputs tied to the exact plane', () => {
  const hz = bundle.horizons.find(h => h.hours === 24);
  for (const head of ['dot', 'cancel', 'material']) {
    const f = hz.heads[head][0].meta.features;
    for (const name of ['z_tail30_rate', 'z_prev_last_arrdelay', 'z_legs_today', 'z_seats', 'z_age', 'z_model'])
      assert.ok(!f.includes(name), `${head} uses ${name}`);
  }
});

for (const fx of fixtures) {
  test(`v2 parity: ${fx.name} (${fx.rows.length} real flights)`, () => {
    assert.ok(fx.rows.length >= 30);
    const hz = bundle.horizons.find(h => h.hours === fx.hours);
    const comp = hz.heads[fx.head][fx.component];
    for (const r of fx.rows) {
      const p = probability(comp.model, featureVector(comp.meta, r.input));
      assert.ok(Math.abs(p - r.p) < 1e-6, `probability ${p} vs ${r.p}`);
    }
  });
}

test('v2 scores a flight with every head', () => {
  const r = fixtures[0].rows[0];
  const s = scoreCombined(bundle, r.input, 2);
  for (const k of ['dot', 'cancel', 'material']) assert.ok(s[k] >= 0 && s[k] <= 1, k);
});
