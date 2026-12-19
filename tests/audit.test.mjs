import test from 'node:test';
import assert from 'node:assert/strict';
import {calibrationAudit,thresholdAudit,subgroupAudit,monthlyAudit,dayBlockBrierInterval,validationAudit,pairedDayBlockBrierDifference} from '../server/ml/audit.mjs';
const w=new Array(8192).fill(0);
function examples(n=100) {
 return Array.from({length:n},(_,i)=>({
  flightDate:new Date(Date.UTC(2026,0,1+(i%25))).toISOString().slice(0,10),
  tokens:['carrier:'+(i%2?'AA':'DL'),'origin:'+(i%3?'STL':'BOS'),'dest:BOS','route:STL-BOS','hour:6'],
  label: i%5===0?1:0,cancelled:i%11===0?1:0,delay15:i%5===0?1:0
 }));
}
test('reliability bins include all examples and handle empty bins',()=>{
 const rows=examples(100);
 const a=calibrationAudit(rows,w);
 assert.equal(a.n,100);
 assert.equal(a.bins.reduce((s,x)=>s+x.count,0),100);
 assert.equal(a.bins[5].meanPredicted,0.5);
 assert.equal(a.bins[5].observedRate,0.2);
 assert.ok(Math.abs(a.expectedCalibrationError-0.3)<1e-9);
 assert.equal(a.bins[0].meanPredicted,null);
});
test('unselected thresholds and costs are not secretly optimized',()=>{
 const t=thresholdAudit(examples(100),w,[.35,.55]);
 assert.equal(t[0].tp,20);assert.equal(t[0].fp,80);
 assert.equal(t[1].tp,0);assert.equal(t[1].fn,20);
 assert.equal(t[0].precision,.2);
 assert.equal(t[1].precision,null);
});
test('small groups are suppressed and subgroup metric only uses permitted tokens',()=>{
 const g=subgroupAudit(examples(100),w,{tokenPrefix:'carrier:',minRows:45});
 assert.equal(g.reported.length,2);
 assert.ok(g.reported.every(x=>x.rows===50));
 assert.throws(()=>subgroupAudit(examples(100),w,{tokenPrefix:'passenger:'}));
});
test('monthly and date-block uncertainty remains explicitly descriptive',()=>{
 const sample=examples(100);
 assert.equal(monthlyAudit(sample,w).length,1);
 const interval=dayBlockBrierInterval(sample,w,{replicates:100});
 assert.equal(interval.status,'DESCRIPTIVE');
 assert.ok(interval.interval95[0]<=interval.interval95[1]);
 const a=validationAudit(sample,w,sample);
 assert.equal(a.customerReady,false);
 assert.ok(a.populationShift.trainPrevalence===0.2);
});

test('paired Brier date-block difference is deterministic and retains negative loss gains',()=>{
 const rs=Array.from({length:14},(_,day)=>Array.from({length:20},(_,i)=>({
  flightDate:new Date(Date.UTC(2024,2,1+day)).toISOString().slice(0,10),
  label:Number(i%5===0),candidateScore:i%5===0?0.5:0.1,
  referenceScore:0.5
 }))).flat();
 const a=pairedDayBlockBrierDifference(rs),b=pairedDayBlockBrierDifference([...rs].reverse());
 assert.deepEqual(a,b);
 assert.equal(a.dateBlocks,14);
 assert.equal(a.rows,280);
 assert.equal(a.noPromotion,true);
 assert.ok(a.pointDifference<0);
 assert.ok(a.interval95[1]<0);
 assert.equal(a.candidateAdvantageObserved,true);
 assert.equal(a.status,'DESCRIPTIVE_PAIRED_DEVELOPMENT_ONLY');
});
test('paired date-block difference preserves insufficient-day flag and rejects invalid labels',()=>{
 const rs=Array.from({length:5},(_,i)=>({
  flightDate:'2024-03-0'+(i+1),candidateScore:.3,referenceScore:.5,label:i%2
 }));
 const x=pairedDayBlockBrierDifference(rs);
 assert.equal(x.status,'INSUFFICIENT_DATE_BLOCKS');
 assert.equal(x.interval95,null);
 assert.equal(x.noPromotion,true);
 assert.throws(()=>pairedDayBlockBrierDifference([...rs,{...rs[0],label:null}]),/Paired Brier/);
 assert.throws(()=>pairedDayBlockBrierDifference([...rs,{...rs[0],candidateScore:NaN}]),/Paired Brier/);
 assert.throws(()=>pairedDayBlockBrierDifference([]),/Bounded matched/);
});
