// Combined disruption model: the plain-Node scorer must reproduce the Python-trained models exactly.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { loadCombined, scoreCombined, pickHorizon } from '../server/ml/combined/combined-model.mjs';
import { featureVector } from '../server/ml/combined/features.mjs';
import { probability } from '../server/ml/combined/lightgbm-text.mjs';
import { hgbProbability } from '../server/ml/combined/hgb-json.mjs';
import { validateProbability } from '../server/ml/combined/combined-model.mjs';

const DIR = new URL('../models/combined/v1/', import.meta.url).pathname;
const bundle = loadCombined(DIR);
const fixtures = JSON.parse(gunzipSync(readFileSync(DIR + 'parity.json.gz')).toString('utf8'));

test('picks the horizon the way the shipped scorer does', () => {
  assert.equal(pickHorizon(bundle, 1).hours, 2);
  assert.equal(pickHorizon(bundle, 4).hours, 6);
  assert.equal(pickHorizon(bundle, 20).hours, 24);
  assert.equal(pickHorizon(bundle, 72).hours, 24);
});

for (const fx of fixtures) {
  test(`parity: ${fx.name} (${fx.rows.length} real flights)`, () => {
    const hz = bundle.horizons.find(h => h.hours === fx.hours);
    const comp = hz.heads[fx.head][fx.component];
    for (const r of fx.rows) {
      const x = featureVector(comp.meta, r.input);
      const p = comp.kind === 'lgbm' ? probability(comp.model, x) : hgbProbability(comp.model, x);
      assert.ok(Math.abs(p - r.p) < 1e-6, `probability ${p} vs ${r.p}`);
    }
  });
}

test('scores a flight with every head and flags unseen airports', () => {
  const r = fixtures[0].rows[0];
  const s = scoreCombined(bundle, r.input, 2);
  for (const k of ['dot', 'cancel', 'material']) assert.ok(s[k] >= 0 && s[k] <= 1, k);
  const odd = scoreCombined(bundle, { ...r.input, origin: 'ZZZ' }, 2);
  assert.ok(odd.outOfSupport.includes('origin') && odd.abstain);
});

test('model probability validator rejects NaN, Infinity and out-of-range outputs',()=>{
 for(const value of [NaN,Infinity,-Infinity,-0.001,1.001]){
  assert.throws(()=>validateProbability(value),/PILOT_MODEL_PROBABILITY_INVALID/);
 }
 for(const value of [0,0.5,1]) assert.equal(validateProbability(value),value);
});
