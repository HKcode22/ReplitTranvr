import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {loadPublicCsv,normalizeFlight} from '../server/ml/model.mjs';

test('numeric extreme departure-delay minutes abstain instead of inventing 60-minute event',()=>{
 const raw={FlightDate:'2024-02-10',Reporting_Airline:'AA',Origin:'STL',Dest:'BOS',
  CRSDepTime:'0615',Flight_Number_Reporting_Airline:'20',
  Cancelled:'0',DepDel15:'',DepDelay:'999999999'};
 const r=normalizeFlight(raw);
 assert.equal(r.extremeDelayMinutes,true);
 assert.equal(r.label,null);
 assert.equal(r.operatedDelayMinutes,null);
 const cancelled=normalizeFlight({...raw,Cancelled:'1'});
 assert.equal(cancelled.cancelled,1);
 assert.equal(cancelled.label,1);
 assert.equal(cancelled.operatedDelayMinutes,null);
 assert.equal(normalizeFlight({...raw,DepDelay:'120'}).operatedDelayMinutes,120);
 assert.equal(normalizeFlight({...raw,DepDelay:'-1441'}).operatedDelayMinutes,null);
});
test('unsampled development source quality measures missing outcomes but seals protected months',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'pilot-qa-source-'));
 try{
  const path=join(dir,'example.csv');
  const header='FlightDate,Reporting_Airline,Flight_Number_Reporting_Airline,Origin,Dest,CRSDepTime,Cancelled,DepDel15,DepDelay,Distance';
  const row=(date,num,c,d15,delay,dist='100')=>
   [date,'AA',num,'STL','BOS','0615',c,d15,delay,dist].join(',');
  const lines=[header,row('2024-01-01',101,'0','0','0'),
   row('2024-01-02',102,'0','',''),
   row('2024-01-03',103,'0','1','0'),
   row('2024-01-04',104,'1','',''),
   row('2024-02-01',105,'0','','999999999'),
   row('2024-04-02',106,'1','','')];
  writeFileSync(path,lines.join('\n')+'\n');
  const a=await loadPublicCsv([path],{selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',
   auditThrough:'2024-03-31',sampleFraction:1,maxRows:20});
  assert.equal(a.rows.length,6);
  const audit=a.audit.sourceOutcomeAudit;
  assert.equal(audit.protectedHoldoutOutcomesAudited,false);
  assert.equal(Object.keys(audit.byServiceMonth).includes('2024-04'),false);
  const jan=audit.byServiceMonth['2024-01'];
  assert.equal(jan.validScheduleIdentityRows,4);
  assert.equal(jan.knownCancellation,4);
  assert.equal(jan.cancelled,1);
  assert.equal(jan.knownOperatedDelay,2);
  assert.equal(jan.unknownOperatedDelay,1);
  assert.equal(jan.contradictoryReportedDelay15,1);
  const feb=audit.byServiceMonth['2024-02'];
  assert.equal(feb.rejectedExtremeDelayMinutes,1);
  assert.equal(feb.unknownOperatedDelay,1);
  const altered=lines.map(x=>x.includes('2024-04-02')?
   row('2024-04-02',106,'0','0','0'):x);
  writeFileSync(path,altered.join('\n')+'\n');
  const b=await loadPublicCsv([path],{selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',
   auditThrough:'2024-03-31',sampleFraction:1,maxRows:20});
  assert.deepEqual(a.audit.sourceOutcomeAudit,b.audit.sourceOutcomeAudit,
   'protected April outcome changes must never affect development audit');
  await assert.rejects(()=>loadPublicCsv([path],{auditThrough:'BAD'}),/audit cutoff/);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
