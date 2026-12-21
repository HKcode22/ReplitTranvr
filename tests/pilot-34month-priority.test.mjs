import test from 'node:test';
import assert from 'node:assert/strict';
import {checkOriginals,SOURCE_MONTHS,FEATURE_TOKENS,HEADS,splitLabelsByScope,modelToConstantImprovement,TRAIN_THROUGH,VALIDATE_THROUGH} from '../scripts/pilot-34month-priority.mjs';
import {loadPublicCsv} from '../server/ml/model.mjs';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const baseTokens=['carrier:AA','origin:STL','dest:BOS','route:STL-BOS','month:1','dow:1','hour:10','hourbin:2','distancebin:4'];
const record=(date,id,cancelled,delay)=>({flightDate:date,identity:id,tokens:baseTokens,
 cancelled,operatedDelayMinutes:delay});
test('34 months are exactly Jan 2024-Oct 2026; original source manifest SHAs not optional',()=>{
 assert.equal(SOURCE_MONTHS.length,34);
 assert.equal(SOURCE_MONTHS[0],'2024-01');
 assert.equal(SOURCE_MONTHS[33],'2026-10');
 assert.equal(HEADS.join(','),'cancellation,material_60');
 assert.equal(FEATURE_TOKENS.length,9);
 assert.equal(TRAIN_THROUGH,'2025-12-31');
 assert.equal(VALIDATE_THROUGH,'2026-06-30');
 const valid={sources:SOURCE_MONTHS.map(month=>({month,csv_sha256:'a'.repeat(64)}))};
 assert.deepEqual(checkOriginals(valid),SOURCE_MONTHS);
 assert.throws(()=>checkOriginals({sources:valid.sources.slice(1)}),/34 original/);
 assert.throws(()=>checkOriginals({sources:valid.sources.reverse()}),/source order/);
});
test('separate cancellation vs material>=60, ambiguous operated minutes never negative',()=>{
 const rows=[record('2025-03-02','a',0,61),
  record('2025-03-03','b',0,14),
  record('2025-03-04','c',1,null),
  record('2026-03-02','d',0,null),
  record('2026-03-03','e',0,80)];
 const assign=new Map(rows.map((r,i)=>[r.flightDate,i<3?'train':'validation']));
 const cancel=splitLabelsByScope(rows,assign,'cancellation');
 const material=splitLabelsByScope(rows,assign,'material_60');
 assert.deepEqual(cancel.train.map(x=>x.label),[0,0,1]);
 assert.deepEqual(material.train.map(x=>x.label),[1,0,1]);
 assert.equal(cancel.validation.length,2);
 assert.equal(material.validation.length,1);
 assert.equal(material.unknown.validation,1);
 assert.equal(modelToConstantImprovement(.1,.08),.020000000000000004);
});
test('true sealed Jul-Oct test date may not touch a label getter or final tail',()=>{
 const row=record('2026-08-16','heldout',0,0);
 Object.defineProperty(row,'cancelled',{get(){throw Error('Sealed outcome was accessed');}});
 Object.defineProperty(row,'operatedDelayMinutes',{get(){throw Error('Sealed delay was accessed');}});
 const r=splitLabelsByScope([record('2025-05-01','train',1,null),row],
   new Map([['2025-05-01','train'],['2026-08-16','test']]),'material_60');
 assert.equal(r.holdoutRows,1);
 assert.equal(r.train.length,1);
 assert.equal(r.train[0].label,1);
});

test('reserved original BTS month strips cancellation/delay outcomes before the cleaner can see them',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'pilot-34month-sealed-'));
 try{
  const path=join(dir,'bts_2026_07.csv');
  writeFileSync(path,[
   'FlightDate,Reporting_Airline,Flight_Number_Reporting_Airline,Origin,Dest,CRSDepTime,Cancelled,DepDel15,DepDelay,Distance',
   '2026-07-01,AA,123,STL,BOS,0800,1,1,95,1200',
   '2026-07-02,UA,456,ORD,SFO,0930,0,1,78,1600'
  ].join(String.fromCharCode(10))+String.fromCharCode(10));
  const x=await loadPublicCsv([path],{sampleFraction:1,maxRows:10,
    selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',auditThrough:'2026-06-30',
    sealedOutcomeFrom:'2026-07-01'});
  assert.equal(x.rows.length,2);
  assert.ok(x.rows.every(r=>r.cancelled===null&&r.delay15===null&&
    r.operatedDelayMinutes===null&&r.label===null));
  assert.ok(x.rows.every(r=>r.tokens.length===9));
  assert.equal(x.audit.sourceOutcomeAudit.protectedHoldoutOutcomesAudited,false);
  await assert.rejects(()=>loadPublicCsv([path],{sampleFraction:1,maxRows:10,
    selectionMode:'COMPOSITE_LABELED',sealedOutcomeFrom:'2026-07-01'}),/Masked outcomes/);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
