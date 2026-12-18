import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {candidateProbability} from '../server/ml/portable-candidate.mjs';
const root=process.argv[2];if(!root)throw Error('Usage: verify-candidate.mjs DIR');
const model=JSON.parse(readFileSync(join(root,'candidate.json'),'utf8'));
const cases=JSON.parse(readFileSync(join(root,'candidate-parity.json'),'utf8'));
assert.equal(cases.length,4);
for(const c of cases){assert.ok(Math.abs(candidateProbability(model,c.tokens,{allowUnsupported:true}).probability-c.expected)<1e-10);}
assert.equal(candidateProbability(model,cases[3].tokens).probability,null);
console.log('PYTHON_NODE_SYNTHETIC_CANDIDATE_PARITY_PASS; not a serving promotion');
