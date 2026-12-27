import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadCombined} from '../server/ml/combined/combined-model.mjs';
import {researchScoreCombinedAsOf} from '../scripts/research-score-combined-asof.mjs';
import {
  qualifiedPlanValue, researchScoreCombinedV31,
} from '../scripts/research-score-combined-v3-1.mjs';

const config = {scheduledDepartureUtc: '2026-12-21T02:00:00Z', horizonMinutes: 120};
const cutoff = Date.parse('2026-12-21T00:00:00Z');
const proof = {
  originalSha256: 'b'.repeat(64),
  observedAtUtc: '2026-12-20T22:30:00Z',
  publishedAtUtc: '2026-12-20T22:45:00Z',
  receivedAtUtc: '2026-12-20T23:00:00Z',
  durableAtUtc: '2026-12-20T23:01:00Z',
  validFromUtc: null, validToUtc: null, rightsScope: 'RESEARCH_ONLY',
};
const plan = {
  airport: 'ORD', level: 1,
  signedAtUtc: proof.observedAtUtc, postedAtUtc: proof.publishedAtUtc,
};
const batch = {complete: true, rows: [plan], proof};

test('FAA plan selection preserves agreed rows, explicit levels and known absence', () => {
  assert.equal(qualifiedPlanValue({...batch, rows: [plan, {...plan}]}, 'ORD', cutoff), 2);
  assert.equal(qualifiedPlanValue({...batch, rows: [{...plan, level: 0}]}, 'ORD', cutoff), 1);
  assert.equal(qualifiedPlanValue(batch, 'LAX', cutoff), 0);
});

test('unclear posting, conflicting levels, and unreceived batch remain unknown', () => {
  for (const row of [
    {...plan, postedAtUtc: null},
    {...plan, postedAtUtc: '2026-12-20T22:00:00Z'},
    {...plan, postedAtUtc: '2026-12-20T23:01:00Z'},
    {...plan, level: 2},
  ]) {
    assert.equal(qualifiedPlanValue({...batch, rows: [plan, row]}, 'ORD', cutoff), null);
    assert.equal(qualifiedPlanValue({...batch, rows: [row, plan]}, 'ORD', cutoff), null);
  }
  assert.equal(qualifiedPlanValue({...batch, complete: false}, 'ORD', cutoff), null);
  assert.equal(qualifiedPlanValue({...batch, proof: {
    ...proof, durableAtUtc: '2026-12-21T00:00:01Z',
  }}, 'ORD', cutoff), null);
  assert.equal(qualifiedPlanValue({...batch, rows: [plan, {
    ...plan, signedAtUtc: '2026-12-20T23:59:00Z',
    postedAtUtc: '2026-12-21T00:00:01Z', level: 2,
  }]}, 'ORD', cutoff), 2);
});

test('V3.1 scores the same T2 flight with saved V3 weights and quarantines raw overrides', () => {
  const model = loadCombined(fileURLToPath(new URL('../models/combined/v3/', import.meta.url)));
  const extra = {z_in_turn: 42, z_in_left: 0, z_in_late_vs_turn: -42, z_in_overdue: 0};
  const input = {carrier: 'AA', flight: 'AA100', origin: 'ORD', dest: 'LAX',
    date: '2026-12-20', depMin: 1200, distanceMiles: 1750, extra};
  const proofs = {schedule: proof, operatingTailAssignment: proof,
    ...Object.fromEntries(Object.keys(extra).map(key => ['extra.' + key, proof]))};
  const clean = researchScoreCombinedV31(model, input, proofs, config, {flight: batch});
  const legacy = researchScoreCombinedAsOf(model, {...input,
    extra: {...extra, z_o_plan: 2, z_d_plan: 0}}, {...proofs,
    'extra.z_o_plan': proof, 'extra.z_d_plan': proof}, config);
  assert.deepEqual(clean.score, legacy.score);
  const unresolved = researchScoreCombinedV31(model, {...input, extra: {
    ...extra, z_o_plan: 3, z_in_o_plan: 3,
  }}, {...proofs, 'extra.z_o_plan': proof, 'extra.z_in_o_plan': proof}, config, {
    flight: {...batch, rows: [plan, {...plan, postedAtUtc: null}]},
  });
  assert.deepEqual(unresolved.score, researchScoreCombinedAsOf(model, input, proofs, config).score);
  assert.equal(unresolved.planStatus.z_o_plan, 'UNKNOWN');
  assert.equal(unresolved.planStatus.z_in_o_plan, 'UNKNOWN');
  assert.equal(unresolved.customerReady, false);
  const abstain = researchScoreCombinedV31(model, input, {schedule: proof}, config, {flight: batch});
  assert.equal(abstain.noModelScore, true);
});
