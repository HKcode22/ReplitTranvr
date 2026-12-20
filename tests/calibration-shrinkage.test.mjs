import test from 'node:test';
import assert from 'node:assert/strict';
import {SHRINKAGE_ALPHAS,fitFrozenProbabilityShrinkage,auditFrozenProbabilityShrinkage} from '../server/ml/calibration-shrinkage.mjs';
const row=(date,i,label,score)=>({flightDate:date,identity:'flt-'+date+'-'+i,label,score});
const fitRows=Array.from({length:100},(_,i)=>row('2024-02-15',i,Number(i<20),0.9));
const devRows=[row('2024-03-01',1,1,0.8),row('2024-03-02',2,0,0.2)];
test('fixed grid shrinks gross overconfident calibration evidence without touching March',()=>{
 const fit=fitFrozenProbabilityShrinkage(fitRows,{trainPrevalence:.2,calibrationThrough:'2024-02-29'});
 assert.deepEqual(SHRINKAGE_ALPHAS,[0,.25,.5,.75,1]);
 assert.equal(fit.selectedAlpha,0);
 assert.equal(fit.calibrationPositives,20);
 assert.equal(fit.calibrationFitNotIndependentValidation,true);
 const audit=auditFrozenProbabilityShrinkage(fit,devRows);
 assert.equal(audit.rows,2);assert.equal(audit.positives,1);
 assert.ok(audit.brierImprovementOverOriginal<0,'out-of-period shrinkage must report negative result');
 assert.ok(Math.abs(audit.frozenShrinkage.brier-.34)<1e-12);
 assert.equal(audit.customerReady,false);
 assert.equal(audit.holdoutEvaluated,false);
});
test('perfectly ranked calibration scores may retain original raw model',()=>{
 const rows=Array.from({length:100},(_,i)=>row('2024-02-16',i,Number(i<50),i<50?.95:.05));
 const fit=fitFrozenProbabilityShrinkage(rows,{trainPrevalence:.5,calibrationThrough:'2024-02-29'});
 assert.equal(fit.selectedAlpha,1);
 assert.ok(auditFrozenProbabilityShrinkage(fit,devRows).frozenShrinkage.brier<1);
});
test('chronological leakage, identity repetition, unobserved labels, probability errors fail closed',()=>{
 const opts={trainPrevalence:.2,calibrationThrough:'2024-02-29'};
 const withFirst=(patch)=>[{...fitRows[0],...patch},...fitRows.slice(1)];
 for(const bad of [withFirst({flightDate:'2024-02-30'}),
   withFirst({flightDate:'2024-03-01'}),withFirst({label:null}),
   withFirst({score:NaN}),withFirst({score:1.1}),
   withFirst({identity:fitRows[1].identity})])
  assert.throws(()=>fitFrozenProbabilityShrinkage(bad,opts),/Invalid/);
 assert.throws(()=>fitFrozenProbabilityShrinkage(fitRows,{...opts,trainPrevalence:0}),/Frozen/);
 const fit=fitFrozenProbabilityShrinkage(fitRows,opts);
 assert.throws(()=>auditFrozenProbabilityShrinkage(fit,[row('2024-02-21',1,1,.9)]),/Invalid/);
 assert.throws(()=>auditFrozenProbabilityShrinkage({...fit,selectedAlpha:.3},devRows),/Unapproved/);
 assert.throws(()=>auditFrozenProbabilityShrinkage({...fit,customerReady:true},devRows),/Unapproved/);
 assert.throws(()=>auditFrozenProbabilityShrinkage(fit,[devRows[0],devRows[0]]),/duplicate/);
});

test('paired-date bootstrap preserves signed same-row Brier and input-order reproducibility',()=>{
 const fit=fitFrozenProbabilityShrinkage(fitRows,{trainPrevalence:.2,calibrationThrough:'2024-02-29'});
 const march=Array.from({length:60},(_,i)=>row('2024-03-'+String(i%20+1).padStart(2,'0'),
   i,Number(i%7===0),i%9===0?.95:.13));
 const a=auditFrozenProbabilityShrinkage(fit,march);
 const b=auditFrozenProbabilityShrinkage(fit,march.slice().reverse());
 for(const key of ['pairedShrinkageMinusOriginal','pairedShrinkageMinusTrainConstant']){
  // Floating-point accumulation of same-date rows can differ below 1e-15
  // under reversal; grouped resampling endpoints and metadata must match.
  const {pointDifference:pa,...ma}=a[key];
  const {pointDifference:pb,...mb}=b[key];
  assert.deepEqual(ma,mb,'same date blocks must resample identically');
  assert.ok(Math.abs(pa-pb)<=1e-12,'point change from row order must be rounding-only');
  assert.equal(a[key].status,'DESCRIPTIVE_PAIRED_DEVELOPMENT_ONLY');
  assert.equal(a[key].dateBlocks,20);
  assert.equal(a[key].replicates,320);
  assert.equal(a[key].rows,60);
  assert.equal(a[key].noPromotion,true);
  assert.equal(a[key].interval95.length,2);
  const target=key==='pairedShrinkageMinusOriginal'?
   a.frozenShrinkage.brier-a.originalCalibratedModel.brier:
   a.frozenShrinkage.brier-a.trainOnlyConstant.brier;
  assert.ok(Math.abs(a[key].pointDifference-target)<1e-10);
 }
});
