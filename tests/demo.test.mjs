import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync,writeFileSync,rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { MODEL_SCHEMA } from '../server/ml/model.mjs';
import { assessFlight } from '../server/ml/assessment.mjs';
const flight={FlightDate:'2026-12-17',Reporting_Airline:'AA',Origin:'STL',Dest:'BOS',CRSDepTime:'0615',Distance:'1031',proposedCarrier:'DL'};
const mock={schema:MODEL_SCHEMA,dimensions:8192,weights:Array(8192).fill(0)};
test('single policy implementation fails closed on unverified waiver, pricing and corporate rules',()=>{
 const a=assessFlight(mock,flight);
 assert.equal(a.riskProbability,0.5);
 assert.equal(a.policy.corporatePolicy,'CHECK_REQUIRED');
 assert.equal(a.readiness,'EXPERIMENT_ONLY_NO_LIVE_ALERTS');
 assert.equal(a.advisorReviewSuggested,false);
 assert.equal(a.researchReviewCandidate,true);
 assert.equal(assessFlight(mock,{...flight,waiverVerified:true}).policy.airlineWaiver,'UNKNOWN_CHECK_AIRLINE',
   'A claimed waiver must never bypass external evidence review');
 assert.equal(a.policy.airlineWaiver,'UNKNOWN_CHECK_AIRLINE');
 assert.equal(a.policy.crossAirline,'SEPARATE_TICKET_AND_POLICY_APPROVAL_REQUIRED');
 assert.equal(a.policy.bookingAction,'NO_AUTOMATIC_PURCHASE_OR_REISSUE');
 assert.throws(()=>assessFlight(mock,{...flight,CRSDepTime:'9999'}));
});
test('local preview accepts anonymous schedules and rejects private identifiers',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'travnr-preview-'));
 const modelPath=join(dir,'model.json');
 writeFileSync(modelPath,JSON.stringify(mock));
 const proc=spawn(process.execPath,['server/demo-server.mjs','--model',modelPath,'--port','0'],{cwd:process.cwd(),stdio:['ignore','pipe','pipe']});
 let stderr='';proc.stderr.on('data',x=>{stderr+=x.toString()});
 let timeout;
 try {
  const port=await new Promise((resolve,reject)=>{
   let stdout='';
   timeout=setTimeout(()=>reject(new Error('Server did not start: '+stderr)),10000);
   proc.on('error',reject);
   proc.on('exit',code=>reject(new Error('Server exited '+code+': '+stderr)));
   proc.stdout.on('data',chunk=>{
    stdout+=chunk.toString();
    const match=stdout.match(/http:\/\/127\.0\.0\.1:(\d+)/);
    if(match)resolve(Number(match[1]));
   });
  });
  const base='http://127.0.0.1:'+port;
  const page=await fetch(base+'/');assert.equal(page.status,200);
  assert.match(await page.text(),/Flight-risk pilot/);
  const post=async payload=>fetch(base+'/score',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
  const accepted=await post(flight);
  assert.equal(accepted.status,200);
  assert.equal((await accepted.json()).policy.bookingAction,'NO_AUTOMATIC_PURCHASE_OR_REISSUE');
  const rejected=await post({...flight,passengerName:'private'});
  assert.equal(rejected.status,400);
  const waiverRejected=await post({...flight,waiverVerified:true});
  assert.equal(waiverRejected.status,400);
 }finally{clearTimeout(timeout);proc.kill();rmSync(dir,{recursive:true,force:true});}
});

test('newly trained coverage metadata abstains on unsupported carrier and route rather than false low risk',()=>{
 const supported={...mock,support:{
  carrier:{AA:700},origin:{STL:350},dest:{BOS:550},route:{'STL-BOS':180}
 },minimumSupport:{carrier:50,origin:25,dest:25,route:10}};
 const known=assessFlight(supported,flight);
 assert.equal(known.applicability.status,'TRAINING_DOMAIN_SUPPORTED');
 assert.equal(known.riskProbability,0.5);
 const unknown=assessFlight(supported,{...flight,Reporting_Airline:'XX',Origin:'ZZZ',Dest:'YYY'});
 assert.equal(unknown.riskProbability,null);
 assert.equal(unknown.riskBand,'NO_ESTIMATE_OUT_OF_DOMAIN');
 assert.equal(unknown.advisorReviewSuggested,false);
 assert.equal(unknown.applicability.status,'INSUFFICIENT_TRAINING_SUPPORT');
 assert.ok(unknown.applicability.unsupported.length>=3);
});
