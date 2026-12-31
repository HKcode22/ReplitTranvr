import test from 'node:test';
import assert from 'node:assert/strict';
import {maskLamp,coherence,rankChange,archiveInputCensus} from '../scripts/audit-pilot-e08-lamp-candidate.mjs';

test('LAMP mask changes only the selected keys; finite zero counts and original stays intact',()=>{
 const source={extra:{z_o_lamp_cig:0,z_d_lamp_vis:7,z_o_plan:1},origin:'ORD'};
 const result=maskLamp(source,['z_o_lamp_cig','z_o_lamp_vis']);
 assert.equal(result.originalFiniteCells,1);assert.equal(result.maskedCells,2);
 assert.deepEqual(result.input.extra,{z_o_lamp_cig:null,z_o_lamp_vis:null,z_d_lamp_vis:7,z_o_plan:1});
 assert.equal(source.extra.z_o_lamp_cig,0);assert.equal(Object.hasOwn(source.extra,'z_o_lamp_vis'),false);
 for(const keys of [[],['z_o_plan'],['z_o_lamp_cig','z_o_lamp_cig']])assert.throws(()=>maskLamp(source,keys),/HOLD/);
 assert.throws(()=>maskLamp({},['z_o_lamp_cig']),/HOLD/);
});
test('nested cancellation/material counts violations without projecting or imposing DOT ordering',()=>{
 const a=[{cancel:.4,material:.2,dot:.1},{cancel:.1,material:.6,dot:0}];
 const r=coherence(a);assert.equal(r.strictViolations,1);assert.equal(r.toleranceViolations,1);
 assert.equal(r.maximumExcess,.2);assert.equal(r.meanPositiveExcess,.2);
 for(const bad of [[],[{cancel:NaN,material:.4,dot:.5}],[{cancel:.4,material:1.01,dot:.5}]])assert.throws(()=>coherence(bad),/HOLD/);
});
test('fixed top ten percent ranking handles ties and counts replacements on the same rows',()=>{
 const a=Array.from({length:10},()=>({cancel:.1})),b=a.map(x=>({...x}));b[9].cancel=.9;
 assert.equal(rankChange(a,a,'cancel').retained,1);
 const r=rankChange(a,b,'cancel');assert.equal(r.slots,1);assert.equal(r.retained,0);assert.equal(r.replaced,1);assert.equal(r.changedRows,1);
 assert.throws(()=>rankChange(a,b.slice(1),'cancel'),/HOLD/);
 assert.throws(()=>rankChange(a,[...b.slice(0,9),{cancel:Infinity}],'cancel'),/HOLD/);
});

test('archive census deduplicates identical inputs across heads without claiming operating flights',()=>{
 const x={extra:{b:1,a:0}},y={extra:{a:0,b:1}},z={extra:{a:2,b:1}};
 const r=archiveInputCensus([{head:'cancel',rows:[{input:x,p:.1},{input:z,p:.2}]},{head:'material',rows:[{input:y,p:.3},{input:z,p:.4}]}]);
 assert.equal(r.totalHeadInputReferences,4);assert.equal(r.distinctInputObjects,2);
 assert.equal(r.sameOrderedInputsAcrossHeads,true);assert.equal(r.uniqueOperatingFlights,null);
 const reversed=archiveInputCensus([{head:'cancel',rows:[{input:x},{input:z}]},{head:'material',rows:[{input:z},{input:y}]}]);
 assert.equal(reversed.sameOrderedInputsAcrossHeads,false);
 assert.throws(()=>archiveInputCensus([{head:'cancel',rows:[{}]}]),/HOLD/);
});
