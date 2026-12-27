// Combined disruption model v3.1 (v3 plus Hamza's FAA plan-conflict rule): the plain-Node scorer must reproduce the Python-trained models exactly.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { loadCombined, scoreCombined, pickHorizon } from '../server/ml/combined/combined-model.mjs';
import { featureVector } from '../server/ml/combined/features.mjs';
import { probability } from '../server/ml/combined/lightgbm-text.mjs';

const DIR = new URL('../models/combined/v3.1/', import.meta.url).pathname;
const bundle = loadCombined(DIR);
const fixtures = JSON.parse(gunzipSync(readFileSync(DIR + 'parity.json.gz')).toString('utf8'));

test('v3.1 loads all three horizons and heads', () => {
  assert.equal(bundle.manifest.version, 'travnr-combined-v3.1');
  assert.deepEqual(bundle.horizons.map(h => h.hours), [2, 6, 24]);
  assert.equal(pickHorizon(bundle, 5).hours, 6);
});

test('v3.1 24 h model leaves out inputs tied to the exact plane', () => {
  const hz = bundle.horizons.find(h => h.hours === 24);
  for (const head of ['dot', 'cancel', 'material']) {
    const f = hz.heads[head][0].meta.features;
    for (const name of ['z_tail30_rate', 'z_prev_last_arrdelay', 'z_legs_today', 'z_seats', 'z_age', 'z_model'])
      assert.ok(!f.includes(name), `${head} uses ${name}`);
  }
});

for (const fx of fixtures) {
  test(`v3.1 parity: ${fx.name} (${fx.rows.length} real flights)`, () => {
    assert.ok(fx.rows.length >= 30);
    const hz = bundle.horizons.find(h => h.hours === fx.hours);
    const comp = hz.heads[fx.head][fx.component];
    for (const r of fx.rows) {
      const p = probability(comp.model, featureVector(comp.meta, r.input));
      assert.ok(Math.abs(p - r.p) < 1e-6, `probability ${p} vs ${r.p}`);
    }
  });
}

test('v3.1 scores a flight with every head', () => {
  const r = fixtures[0].rows[0];
  const s = scoreCombined(bundle, r.input, 2);
  for (const k of ['dot', 'cancel', 'material']) assert.ok(s[k] >= 0 && s[k] <= 1, k);
});

test('v3.1 2 h and 6 h models use the inbound plane inputs', () => {
  for (const h of [2, 6]) {
    const f = bundle.horizons.find(x => x.hours === h).heads.dot[0].meta.features;
    assert.ok(f.includes('z_in_left') && f.includes('z_in_depdelay'), `${h} h`);
  }
});

test('v3.1 manifest records the FAA plan-conflict rule and leaves v3 in place', () => {
  assert.match(JSON.stringify(bundle.manifest), /plan-conflict/);
  const v3 = loadCombined(new URL('../models/combined/v3/', import.meta.url).pathname);
  assert.equal(v3.manifest.version, 'travnr-combined-v3');
});
