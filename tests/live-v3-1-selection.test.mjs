import test from 'node:test';
import assert from 'node:assert/strict';
import {loadModel, loadedModelIdentity, score} from '../server/live/scoring.mjs';

test('live feed loads saved V3 and scores under V3.1 FAA policy', () => {
  const bundle = loadModel();
  assert.equal(loadedModelIdentity(bundle).version, 'travnr-combined-v3');
  const input = {carrier:'AA', flight:'AA100', origin:'ORD', dest:'LAX',
    date:'2026-12-20', depMin:1200, distanceMiles:1750,
    extra:{z_o_plan:3, z_d_plan:3, z_in_o_plan:3}};
  const untrusted = score(bundle, input, 2, 2);
  const unknown = score(bundle, {...input, extra:{}}, 2, 2);
  assert.equal(untrusted.modelVersion, 'travnr-combined-v3.1-faa-plan');
  assert.equal(untrusted.faaPlanStatus, 'UNKNOWN_POSTING_CLOCK');
  assert.deepEqual([untrusted.dot,untrusted.cancel,untrusted.material],
    [unknown.dot,unknown.cancel,unknown.material]);
});
