// Dec 28: plane facts for retraining (scripts/export-tail-facts.mjs). Offline and SYNTHETIC.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRegistry } from '../server/live/faa-registry.mjs';
import { tailFacts } from '../scripts/export-tail-facts.mjs';

test('keeps only DOT tails, shares type rows and keeps a missing type as -1', () => {
  const acftref = 'CODE,MFR,MODEL,NO ENG,NO SEATS\n111,BOEING,737-8,2,189\n222,AIRBUS,A321,2,220\n';
  const master = 'N NUMBER,MFR MDL CODE,YEAR MFR\n100AA,111,2018\n200AA,111,2019\n300AA,999,2005\n400AA,222,2010\n';
  const reg = buildRegistry({ master, acftref });
  const f = tailFacts(reg, { months: ['2026_10'], tails: { '<NA>': [5], N100AA: [3], N200AA: [2], N300AA: [1], N999ZZ: [4] } });
  assert.deepEqual(Object.keys(f.tails).sort(), ['N100AA', 'N200AA', 'N300AA']);
  assert.equal(f.refs.length, 1);
  assert.deepEqual(f.refs[0], ['BOEING', '737-8', 189, 2]);
  assert.deepEqual(f.tails.N100AA, [0, 2018]);
  assert.deepEqual(f.tails.N300AA, [-1, 2005]);
});
