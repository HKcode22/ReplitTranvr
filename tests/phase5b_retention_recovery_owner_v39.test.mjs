import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,mkdirSync,rmSync,existsSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import {verifyLatePrivateExpiryRecovery} from "../scripts/phase5b_retention_recovery_v39.mjs";
const observed=JSON.parse(readFileSync(new URL("./fixtures/phase5b_late_private_retention_receipt.json",import.meta.url)));
const log=f=>"2026-11-28T16:34:57.1192586Z "+JSON.stringify(f.primary)+"\n2026-11-28T16:34:57.7913265Z "+JSON.stringify(f.private)+"\n2026-11-28T16:34:57.8128448Z ##[error]Process completed with exit code 2.";
const head=observed.run.head_sha,script=new URL("../scripts/v39_phase5b_full_retention_baseline_owner.sh",import.meta.url).pathname;

test("T147 exact #985 deployment preserves the historical retention helper bytes",()=>{
 const deploy=readFileSync(new URL("../scripts/v39_phase5b_source_only_successor_owner.sh",import.meta.url),"utf8");
 const block=deploy.slice(deploy.indexOf('if [[ "$TARGET_PR" == 985 ]];then\n blob'),deploy.indexOf('else\n blob 8df852'));
 assert.ok(block.includes('blob acc63bb430cb57426a3c751b42df952a2678e531 "$TMP/retention.sh"'),
  "#985 must retain its immutable historical helper blob without requiring a full local Git clone");
 for(const [path,dest] of [["v39_phase5b_full_retention_baseline_owner.sh","retention.sh"],["v39_phase5b_retention_incident_readonly.mjs","v39_phase5b_retention_incident_readonly.mjs"],["phase5b_retention_recovery_v39.mjs","phase5b_retention_recovery_v39.mjs"]]){
  if(path==="v39_phase5b_full_retention_baseline_owner.sh")continue;
  const bytes=readFileSync(new URL("../scripts/"+path,import.meta.url));
  const sha=createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
  assert.ok(block.includes('blob '+sha+' "$TMP/'+dest+'"'),path+" must pin the tested bytes");
 }
});

test("T147 reconciles actual acknowledged late private cleanup without clearing its deadline failure",()=>{
 const receipt=verifyLatePrivateExpiryRecovery(observed.run,observed.jobs,log(observed),head,Date.now());
 assert.equal(receipt.cleanupReadbackVerified,true);assert.equal(receipt.deadlineIncidentPreserved,true);
 assert.equal(receipt.retentionDeadlineGuaranteed,false);assert.equal(observed.run.conclusion,"failure");
 for(const change of [f=>{f.private.receipts[0].commitAck=false;},f=>{f.private.receipts[1].independentAggregateReceiptVerified=false;},
  f=>{f.private.after.duePackets=1;},f=>{f.private.after.deletionStopUnresolved=true;},f=>{f.jobs.jobs[1].conclusion="failure";},
  f=>{f.run.run_attempt=2;},f=>{f.private.reviewedMainSha="a".repeat(40);},f=>{f.private.receipts[0].packets=129;}]){
  const f=structuredClone(observed);change(f);
  assert.throws(()=>verifyLatePrivateExpiryRecovery(f.run,f.jobs,log(f),head,Date.now()),/HOLD_FULL_RETENTION_RECOVERY_/);
 }
});

const ghMock=String.raw`
const fs=require('node:fs');
const f=JSON.parse(fs.readFileSync(process.env.P5B_RETENTION_FIXTURE,'utf8'));
const statePath=process.env.P5B_RETENTION_STATE,s=JSON.parse(fs.readFileSync(statePath,'utf8'));
const a=process.argv.slice(2),out=x=>process.stdout.write(typeof x==='string'?x+'\n':JSON.stringify(x)+'\n');
const save=()=>fs.writeFileSync(statePath,JSON.stringify(s));
const head=f.run.head_sha,old=f.run.id,newId=old+1;
const row=(id,conclusion)=>({databaseId:id,headSha:head,displayTitle:'P5 FULL RETENTION BACKSTOP CHILD',status:'completed',conclusion,createdAt:'2026-11-28T20:00:00Z'});
if(a[0]==='variable'&&a[1]==='get'){
 const key=a[2],pins=['P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA','P7_EXPIRY_APPROVED_MAIN_SHA','TRAVNR_APPROVED_TARGET_MAIN_SHA'];
 const values={P5_PRIMARY_FIDS_EXPIRY_APPROVAL:'APPLY_REVIEWED_PRIMARY_FIDS_EXPIRY_ONLY_NO_PROVIDER',P6_PRIVATE_EPOCH_EXPIRY_MODE:'APPLY_DUE_ONLY',P6_PRIVATE_EPOCH_EXPIRY_APPROVAL:'APPLY_REVIEWED_PRIVATE_EPOCH_EXPIRY_ONLY_NO_PROVIDER',P7_EXPIRY_APPROVAL:'APPLY_P7_DUE_ONLY_NO_PROVIDER'};
 out(pins.includes(key)?head:values[key]??'true');
}else if(a[0]==='run'&&a[1]==='list'){
 s.lists++;save();
 let rows=s.alreadyGreen?[row(newId,'success')]:s.empty?[]:[row(old,'failure')];
 if(s.dispatched&&!s.lostAck)rows.unshift(row(newId,s.failedNew?'failure':'success'));
 if(s.historyChanged&&s.lists>1)rows.unshift(row(newId+1,'success'));
 if(s.ambiguous&&s.dispatched)rows.unshift(row(newId+2,'success'));
 out(rows);
}else if(a[0]==='workflow'&&a[1]==='run'){
 if(a[2]!=='phase5-primary-fids-expiry-no-provider.yml'||!a.includes('confirm=APPLY_REVIEWED_FULL_RETENTION_BACKSTOP_NO_PROVIDER')||!a.includes('approved_main_sha='+head))process.exit(93);
 s.dispatched++;save();if(s.lostAck)process.exit(1);
}else if(a[0]==='run'&&a[1]==='watch'){s.watchCalls++;save();process.stderr.write('failed to get annotations: HTTP 502\n');process.exit(1);}
else if(a[0]==='api'){
 const p=a.filter(x=>x!=='--allow-escape-sequences')[1];
 if(p==='user')out('HKcode22');
 else if(p.endsWith('/git/ref/heads/main'))out(head);
 else if(p.endsWith('/actions/runs/'+old))out(f.run);
 else if(p.endsWith('/actions/runs/'+newId)){
  s.runReads++;save();
  if(s.metadataUnavailable)process.exit(1);
  const run={...f.run,id:newId,conclusion:s.failedNew?'failure':'success'};
  if(s.runDrift)run.head_sha='a'.repeat(40);
  if(s.cancelled)run.conclusion='cancelled';
  if(s.pendingOnce&&s.runReads===1){run.status='in_progress';run.conclusion=null;}
  out(run);
 }
 else if(p.includes('/actions/runs/'+old+'/jobs'))out(f.jobs);
 else if(p.includes('/actions/jobs/'+f.jobs.jobs[0].id+'/logs'))out(f.log);
 else if(p.includes('/actions/runs/'+newId+'/jobs')){
  const j=structuredClone(f.jobs);for(const x of j.jobs){x.run_id=newId;if(!s.failedNew){x.conclusion='success';for(const step of x.steps)if(step.conclusion==='failure')step.conclusion='success';}}out(j);
 }else process.exit(95);
}else process.exit(96);
`;
function world({change,empty=false,lostAck=false,ambiguous=false,historyChanged=false,failedNew=false,paused=false,alreadyGreen=false,runDrift=false,cancelled=false,metadataUnavailable=false,pendingOnce=false}={}){
 const root=mkdtempSync(join(tmpdir(),"p5b-retention-owner-")),bin=join(root,"bin"),fixture=join(root,"fixture.json"),state=join(root,"state.json");
 mkdirSync(bin);const f=structuredClone(observed);change?.(f);f.log=log(f);writeFileSync(fixture,JSON.stringify(f));
 writeFileSync(state,JSON.stringify({dispatched:0,lists:0,watchCalls:0,runReads:0,empty,lostAck,ambiguous,historyChanged,failedNew,alreadyGreen,runDrift,cancelled,metadataUnavailable,pendingOnce}));
 writeFileSync(join(bin,"gh"),'#!'+process.execPath+'\n'+ghMock,{mode:0o700});
 writeFileSync(join(bin,"sleep"),'#!/usr/bin/env bash\nexit 0\n',{mode:0o700});
 writeFileSync(join(bin,"date"),'#!/usr/bin/env bash\nprintf "%s\\n" '+Math.floor(Date.parse(observed.run.created_at)/1000)+'\n',{mode:0o700});
 // Execute the real durable-intent code against a private fixture path;
 // do not change HOME or write a test journal into the operator's home.
 writeFileSync(join(bin,"node"),'#!'+process.execPath+'\n'+String.raw`
const fs=require('node:fs'),cp=require('node:child_process'),path=require('node:path');
const a=process.argv.slice(2);let input;
if(a[0]==='--input-type=module'&&a[1]==='-'){a[2]=path.join(path.dirname(process.env.P5B_RETENTION_STATE),'intent.json');input=fs.readFileSync(0);}
const r=cp.spawnSync(process.execPath,a,{input,encoding:'utf8',env:process.env});
process.stdout.write(r.stdout??'');process.stderr.write(r.stderr??'');process.exit(r.status??99);
`,{mode:0o700});
 return {root,read:()=>JSON.parse(readFileSync(state)),intent:()=>existsSync(join(root,"intent.json"))?JSON.parse(readFileSync(join(root,"intent.json"))):null,
  run:()=>spawnSync("bash",[script,"ENSURE_EXACT_CURRENT_MAIN_FULL_RETENTION_BASELINE",head,...(paused?["PAUSED_CODE_CUTOVER_ALLOW_ACKNOWLEDGED_LATE_CLEANUP"]:[])],{encoding:"utf8",timeout:20000,
   env:{...process.env,PATH:bin+":"+process.env.PATH,P5B_RETENTION_FIXTURE:fixture,P5B_RETENTION_STATE:state}}),
  close:()=>rmSync(root,{recursive:true,force:true})};
}
test("T147 owner follows reconciled failure with one new due-only run, never reruns the incident",()=>{
 const w=world();try{const r=w.run();assert.equal(r.status,0,r.stderr+r.stdout);assert.match(r.stdout,/INCIDENT_PRESERVED/);assert.match(r.stdout,/CURRENT_MAIN_FULL_RETENTION_BASELINE_VERIFIED/);assert.equal(w.read().dispatched,1);assert.equal(w.intent().priorRunId,observed.run.id);}finally{w.close();}
});
test("T147 unknown cleanup or changed latest history cannot dispatch",()=>{
 for(const options of [{change:f=>{f.private.receipts[0].commitAck=false;}},{historyChanged:true}]){
  const w=world(options);try{assert.notEqual(w.run().status,0);assert.equal(w.read().dispatched,0);assert.equal(w.intent(),null);}finally{w.close();}
 }
});
test("T147 lost ACK cannot redispatch either the first baseline or a reviewed recovery",()=>{
 for(const empty of [false,true]){const w=world({empty,lostAck:true});try{
  assert.notEqual(w.run().status,0);assert.equal(w.read().dispatched,1);assert.equal(w.intent().automaticRetry,false);
  assert.equal(w.intent().priorRunId,empty?null:observed.run.id);
  const retry=w.run();assert.notEqual(retry.status,0);assert.match(retry.stderr,/PRIOR_RECOVERY_DISPATCH_REQUIRES_READONLY_RECONCILIATION/);assert.equal(w.read().dispatched,1);
 }finally{w.close();}}
});
test("T147 multiple newly visible runs are ambiguous and are never picked arbitrarily",()=>{
 const w=world({ambiguous:true});try{const r=w.run();assert.notEqual(r.status,0);assert.match(r.stderr,/AMBIGUOUS_NEW_RETENTION_NO_REPLAY/);assert.equal(w.read().dispatched,1);}finally{w.close();}
});

test("T147 only the scoped paused cutover can use a newly acknowledged late cleanup, never a generic green baseline",()=>{
 for(const paused of [false,true]){const w=world({failedNew:true,paused});try{
  const r=w.run();assert.equal(w.read().dispatched,1);
  if(paused){assert.equal(r.status,0,r.stderr+r.stdout);assert.match(r.stdout,/CURRENT_MAIN_FULL_RETENTION_CLEANUP_VERIFIED_DEADLINE_INCIDENT_PRESERVED/);assert.doesNotMatch(r.stdout,/CURRENT_MAIN_FULL_RETENTION_BASELINE_VERIFIED/);}
  else{assert.notEqual(r.status,0);assert.match(r.stderr,/FAILED_OR_PENDING_NO_REPLAY/);}
 }finally{w.close();}}
});

test("S009/T147 already successful exact run never depends on annotation retrieval or another dispatch",()=>{
 const w=world({alreadyGreen:true});try{const r=w.run();assert.equal(r.status,0,r.stderr+r.stdout);assert.match(r.stdout,/CURRENT_MAIN_FULL_RETENTION_BASELINE_VERIFIED/);assert.equal(w.read().dispatched,0);assert.equal(w.read().watchCalls,0);assert.equal(w.read().runReads,1);assert.equal(w.intent(),null);}finally{w.close();}
});
test("S009/T147 observe an existing pending run to completion without annotations or replay",()=>{
 const w=world({alreadyGreen:true,pendingOnce:true});try{const r=w.run();assert.equal(r.status,0,r.stderr+r.stdout);assert.equal(w.read().runReads,2);assert.equal(w.read().watchCalls,0);assert.equal(w.read().dispatched,0);}finally{w.close();}
});
test("S009/T147 refuse drift, cancellation or unavailable exact run metadata; do not retry mutation",()=>{
 for(const options of [{runDrift:true},{cancelled:true},{metadataUnavailable:true}]){const w=world({...options,alreadyGreen:true});try{const r=w.run();assert.notEqual(r.status,0);assert.doesNotMatch(r.stdout,/CURRENT_MAIN_FULL_RETENTION_BASELINE_VERIFIED/);assert.equal(w.read().watchCalls,0);assert.equal(w.read().dispatched,0);assert.equal(w.intent(),null);}finally{w.close();}}
});
