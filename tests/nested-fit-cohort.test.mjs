import test from 'node:test';
import assert from 'node:assert/strict';
import {nestedJanuaryCohorts} from '../server/ml/nested-fit-cohort.mjs';
const rows=[
 ...Array.from({length:12},(_,i)=>({identity:'jan-'+i,flightDate:'2024-01-01',label:i%2})),
 {identity:'feb',flightDate:'2024-02-29',label:0},
 {identity:'mar',flightDate:'2024-03-03',label:1},
 {identity:'apr',flightDate:'2024-04-01',get label(){throw Error('sealed label inspected')}}
];
test('nested fit size alone changes; later member identities and row references are fixed',()=>{
 const a=nestedJanuaryCohorts(rows,{smallTrainRows:5});
 assert.equal(a.small.length,8);assert.equal(a.expanded.length,15);
 for(const row of rows.slice(-3)){
  assert.ok(a.small.includes(row));assert.ok(a.expanded.includes(row));
 }
 assert.equal(a.manifest.smallTrainRows,5);
 assert.equal(a.manifest.expandedTrainRows,12);
 assert.equal(a.manifest.holdoutEvaluated,false);
 assert.equal(a.manifest.customerReady,false);
 const changed=rows.map(r=>({identity:r.identity,flightDate:r.flightDate,label:null}));
 const b=nestedJanuaryCohorts(changed.reverse(),{smallTrainRows:5});
 assert.deepEqual(a.manifest,b.manifest);
});
test('reject duplicate identities, invalid dates and empty or nonexpanded partitions',()=>{
 const opts={smallTrainRows:5};
 assert.throws(()=>nestedJanuaryCohorts([...rows,rows[0]],opts),/Unique/);
 assert.throws(()=>nestedJanuaryCohorts([...rows,{identity:'bad',flightDate:'2024-02-30'}],opts),/Invalid service date/);
 assert.throws(()=>nestedJanuaryCohorts(rows.slice(0,-1),opts),/all partitions/);
 assert.throws(()=>nestedJanuaryCohorts(rows,{smallTrainRows:12}),/exceed/);
});
