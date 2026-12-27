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
  const html=await page.text();assert.match(html,/Flight-risk pilot/);assert.match(html,/HYPOTHETICAL SCENARIO COMPARISON/);assert.match(html,/not bookable flights/);
  const lab=await (await fetch(base+'/api/decision-lab')).json();assert.equal(lab.mode,'SYNTHETIC_DECISION_POLICY_EXAMPLE');assert.equal(lab.actionAuthorized,false);assert.deepEqual(lab.reviewQueue,['B']);
  const visual=await fetch(base+'/agency-preview');
  assert.equal(visual.status,200);const agencyPreviewHtml=await visual.text();
  assert.ok(agencyPreviewHtml.includes('SYNTHETIC ONLY'));assert.ok(!agencyPreviewHtml.includes('travelerEmail'));
  assert.equal((await fetch(base+'/agency-preview.css')).status,200);
  const research=await fetch(base+'/research');
  assert.equal(research.status,200);
  const body=await research.text();
  assert.match(body,/0\.163130/);
  assert.match(body,/No customer-grade forecasts/);
  assert.match(body,/21\.36% recall/);
  assert.match(body,/BTS schedule-network support/);
  assert.match(body,/924 \/ 5,584/);
  assert.doesNotMatch(body,/<!-- MATCHED_RESEARCH_SCORECARD -->/);
  const matched=await (await fetch(base+'/api/research/matched-scorecard')).json();
  assert.equal(matched.customerReady,false);assert.equal(matched.studies[0].targets.material_60.delta.captures,7);
  assert.equal(matched.studies[0].targets.cancellation.challenger.precisionAtReviewBudget,175/5215);
  assert.equal((await fetch(base+'/server/demo/matched-research-scorecard.json')).status,404);
  const meta=await fetch(base+'/api/model-info');
  assert.equal(meta.status,200);
  const info=await meta.json();assert.equal(info.verified,false);assert.equal(info.customerReady,false);assert.equal(info.requiresToken,false);
  assert.equal((await fetch(base+'/demo.css')).status,200);
  assert.equal((await fetch(base+'/demo.js')).status,200);
  assert.equal((await fetch(base+'/models/REGISTRY.json')).status,404);
  const post=async payload=>fetch(base+'/score',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
  const accepted=await post(flight);
  assert.equal(accepted.status,200);
  assert.equal((await accepted.json()).policy.bookingAction,'NO_AUTOMATIC_PURCHASE_OR_REISSUE');
  const rejected=await post({...flight,passengerName:'private'});
  assert.equal(rejected.status,400);
  const wrong=await post({...flight,Origin:'STL<script>'});assert.equal(wrong.status,400);
  const arr=await post([flight]);assert.equal(arr.status,400);
  const noEstimate=await post({...flight,CRSDepTime:''});assert.equal(noEstimate.status,400);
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

test('public demo is explicitly anonymous without token; metadata does not fabricate verified evidence',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'travnr-public-preview-'));
 const modelPath=join(dir,'model.json');writeFileSync(modelPath,JSON.stringify(mock));
 const child=spawn(process.execPath,['server/demo-server.mjs','--model',modelPath,'--host','0.0.0.0','--port','0','--public-demo'],{env:{...process.env,PILOT_DEMO_TOKEN:'unused'},stdio:['ignore','pipe','pipe']});
 let timer;
 try{
  const port=await new Promise((resolve,reject)=>{
    let stdout='';timer=setTimeout(()=>reject(Error('Public preview startup timeout')),10000);
    child.on('exit',code=>reject(Error('Public preview exited '+code)));
    child.stdout.on('data',b=>{stdout+=b;const match=stdout.match(/http:\/\/0\.0\.0\.0:(\d+)/);if(match)resolve(match[1]);});
  });
  const base='http://127.0.0.1:'+port;
  const info=await (await fetch(base+'/api/model-info')).json();assert.equal(info.requiresToken,false);
  const res=await fetch(base+'/score',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(flight)});
  assert.equal(res.status,200);const out=await res.json();assert.equal(out.explanation.terms.length,9);
  assert.equal(out.explanation.liveForecast,false);assert.equal(out.advisorReviewSuggested,false);
 }finally{clearTimeout(timer);child.kill();rmSync(dir,{recursive:true,force:true});}
});

test('advisor policy uses normalized schedule carrier, not whitespace-sensitive input',()=>{
 const local=assessFlight(mock,{...flight,Reporting_Airline:' aa ',proposedCarrier:' AA '});
 assert.equal(local.policy.crossAirline,'SAME_CARRIER');
 assert.equal(local.riskProbability,0.5);
 assert.throws(()=>assessFlight(mock,{...flight,proposedCarrier:'<script>'}),/Invalid proposed carrier/);
});
test('partially specified support metadata cannot silently serve normal research probabilities',()=>{
 const supported={...mock,support:{carrier:{AA:200},origin:{STL:200},dest:{BOS:200},route:{'STL-BOS':200}},
  minimumSupport:{carrier:50,origin:25,dest:25,route:10}};
 assert.equal(assessFlight(supported,flight).applicability.status,'TRAINING_DOMAIN_SUPPORTED');
 for(const bad of [
  {...mock,support:supported.support},
  {...mock,minimumSupport:supported.minimumSupport},
  {...supported,minimumSupport:{carrier:50,origin:25,dest:25}},
  {...supported,support:{...supported.support,route:undefined}},
  {...supported,support:{...supported.support,carrier:{AA:'200'}}}
 ])assert.throws(()=>assessFlight(bad,flight),/support/);
});
