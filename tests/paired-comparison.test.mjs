import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pairedComparison} from '../server/ml/paired-comparison.mjs';
const fixture=JSON.parse(readFileSync(new URL('../examples/paired-synthetic.json',import.meta.url),'utf8'));
test('paired lead time does not impute missing competitor notice as a win',()=>{
 const r=pairedComparison(fixture.cases);
 assert.deepEqual(r.pairedLeadMinutes,{n:1,median:60,min:60,max:60});
 assert.equal(r.counts.unknownMonitoring,1);assert.equal(r.counts.incumbentOnly,1);
 assert.equal(r.counts.travnrOnly,1);assert.equal(r.counts.materialObserved,2);
 assert.equal(r.counts.materialTravnrNotice,1);assert.equal(r.counts.materialIncumbentNotice,2);
 assert.equal(r.counts.nonmaterialTravnrNotice,1);
 assert.throws(()=>pairedComparison([...fixture.cases,fixture.cases[0]]),/duplicate/);
 assert.throws(()=>pairedComparison([{...fixture.cases[0],travnr:{status:'COMPARABLE_NOTICE',noticeUtc:'2026-04-01T08:00:00Z'}}]),/outside/);
});
