// Dec 30 LAMP 6 h candidate (no plane inputs, availability lag, 17 usual-inbound inputs, 22 NOAA LAMP inputs, data through Oct 2026): the plain-Node scorer reproduces the Python models.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { loadCombined, scoreCombined } from '../server/ml/combined/combined-model.mjs';
import { featureVector } from '../server/ml/combined/features.mjs';
import { probability } from '../server/ml/combined/lightgbm-text.mjs';

const DIR = new URL('../models/candidates/ui6h-lamp-2026-10/', import.meta.url).pathname;
const bundle = loadCombined(DIR);
const fixtures = JSON.parse(gunzipSync(readFileSync(DIR + 'parity.json.gz')).toString('utf8'));

test('candidate ui6h-lamp-2026-10 is marked as a candidate trained through Oct 2026', () => {
  assert.equal(bundle.manifest.candidate, true);
  assert.equal(bundle.manifest.liveTrainedThrough, '2026-10-31');
  assert.deepEqual(bundle.horizons.map(h => h.hours), [6]); assert.equal(bundle.manifest.shadowOnly, true);
});

for (const fx of fixtures) {
  test(`candidate parity: ${fx.name} (${fx.rows.length} real flights)`, () => {
    assert.ok(fx.rows.length >= 30);
    const comp = bundle.horizons.find(h => h.hours === fx.hours).heads[fx.head][fx.component];
    for (const r of fx.rows) assert.ok(Math.abs(probability(comp.model, featureVector(comp.meta, r.input)) - r.p) < 1e-6);
  });
}

test('candidate scores a flight with every head', () => {
  const s = scoreCombined(bundle, fixtures[0].rows[0].input, 6);
  for (const k of ['dot', 'cancel', 'material']) assert.ok(s[k] >= 0 && s[k] <= 1, k);
});

test('candidate ui6h-lamp reads the usual-inbound inputs and none of the plane inputs', () => {
  const feats = new Set(bundle.horizons[0].heads.dot.flatMap(c => c.meta.features));
  for (const f of ['z_ui1_share', 'z_ui1_dly', 'z_uip_n', 'z_ui_has_pairs', 'z_o_lamp_lp1', 'z_d_lamp_cig']) assert.ok(feats.has(f), f);
  for (const f of ['log_inbound_est', 'inbound_bucket', 'z_tail30_rate', 'z_in_turn', 'z_legs_today', 'x_up_today_rate']) assert.ok(!feats.has(f), f);
});
