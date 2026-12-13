import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,mkdirSync,rmSync,existsSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {verifyLatePrivateExpiryRecovery} from "../scripts/phase5b_retention_recovery_v39.mjs";
const observed=JSON.parse(readFileSync(new URL("./fixtures/phase5b_late_private_retention_receipt.json",import.meta.url)));
const log=f=>"2026-11-28T16:34:57.1192586Z "+JSON.stringify(f.primary)+"\n2026-11-28T16:34:57.7913265Z "+JSON.stringify(f.private)+"\n2026-11-28T16:34:57.8128448Z ##[error]Process completed with exit code 2.";
const head=observed.run.head_sha,script=new URL("../scripts/v39_phase5b_full_retention_baseline_owner.sh",import.meta.url).pathname;

test("T147 exact #985 deployment preserves the historical retention helper bytes",()=>{
 const deploy=readFileSync(new URL("../scripts/v39_phase5b_source_only_successor_owner.sh",import.meta.url),"utf8");
 const block=deploy.slice(deploy.indexOf('if [[ "$TARGET_PR" == 985 ]];then\n blob'),deploy.indexOf('else\n blob 8df852'));
 assert.ok(block.includes('blob acc63bb430cb57426a3c751b42df952a2678e531 "$TMP/retention.sh"'),
  "#985 must retain its immutable historical helper blob without requiring a full local Git clone");
 // Historical #985 pins are immutable; current helper code may evolve.
 // These are the original exact reviewed blob IDs, not current file hashes.
 for(const [sha,dest] of [["9a5ae4a6de595c85d5978918d7d18cb4c57af5ae","v39_phase5b_retention_incident_readonly.mjs"],["4633d63300741ad34352a8dcaed324d6faafd3c5","phase5b_retention_recovery_v39.mjs"]]){
  assert.ok(block.includes('blob '+sha+' "$TMP/'+dest+'"'),dest+" must pin the historical tested bytes");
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

// Actual aggregate receipt evidence from Dec 10 UTC; no source payloads or credentials.
const dec10RecoveryFixtures=[
  {
    "run": {
      "id": 48459154096,
      "head_sha": "315693d7d48155405a7675c14086255e2e3804e0",
      "head_branch": "main",
      "path": ".github/workflows/phase5-primary-fids-expiry-no-provider.yml",
      "display_title": "P5 FULL RETENTION BACKSTOP CHILD",
      "event": "workflow_dispatch",
      "run_attempt": 1,
      "status": "completed",
      "conclusion": "failure",
      "created_at": "2026-12-10T02:46:15Z"
    },
    "jobs": {
      "total_count": 2,
      "jobs": [
        {
          "id": 148854814159,
          "name": "primary-fids-expiry",
          "run_id": 48459154096,
          "head_sha": "315693d7d48155405a7675c14086255e2e3804e0",
          "run_attempt": 1,
          "status": "completed",
          "conclusion": "failure",
          "started_at": "2026-12-10T02:47:13Z",
          "completed_at": "2026-12-10T02:47:44Z",
          "steps": [
            {
              "name": "Set up job",
              "status": "completed",
              "conclusion": "success",
              "number": 1,
              "started_at": "2026-12-10T02:47:14Z",
              "completed_at": "2026-12-10T02:47:15Z"
            },
            {
              "name": "Run actions/checkout@v4",
              "status": "completed",
              "conclusion": "success",
              "number": 2,
              "started_at": "2026-12-10T02:47:15Z",
              "completed_at": "2026-12-10T02:47:18Z"
            },
            {
              "name": "Run actions/setup-node@v4",
              "status": "completed",
              "conclusion": "success",
              "number": 3,
              "started_at": "2026-12-10T02:47:18Z",
              "completed_at": "2026-12-10T02:47:24Z"
            },
            {
              "name": "Run npm ci --include=dev --no-audit --no-fund",
              "status": "completed",
              "conclusion": "success",
              "number": 4,
              "started_at": "2026-12-10T02:47:24Z",
              "completed_at": "2026-12-10T02:47:37Z"
            },
            {
              "name": "Verify exact main and execute only bounded primary FIDS expiry",
              "status": "completed",
              "conclusion": "failure",
              "number": 5,
              "started_at": "2026-12-10T02:47:37Z",
              "completed_at": "2026-12-10T02:47:42Z"
            },
            {
              "name": "Post Run actions/setup-node@v4",
              "status": "completed",
              "conclusion": "skipped",
              "number": 9,
              "started_at": "2026-12-10T02:47:42Z",
              "completed_at": "2026-12-10T02:47:42Z"
            },
            {
              "name": "Post Run actions/checkout@v4",
              "status": "completed",
              "conclusion": "success",
              "number": 10,
              "started_at": "2026-12-10T02:47:42Z",
              "completed_at": "2026-12-10T02:47:42Z"
            },
            {
              "name": "Complete job",
              "status": "completed",
              "conclusion": "success",
              "number": 11,
              "started_at": "2026-12-10T02:47:42Z",
              "completed_at": "2026-12-10T02:47:42Z"
            }
          ]
        },
        {
          "id": 148854814560,
          "name": "phase7-expiry",
          "run_id": 48459154096,
          "head_sha": "315693d7d48155405a7675c14086255e2e3804e0",
          "run_attempt": 1,
          "status": "completed",
          "conclusion": "success",
          "started_at": "2026-12-10T02:48:35Z",
          "completed_at": "2026-12-10T02:49:01Z",
          "steps": [
            {
              "name": "Set up job",
              "status": "completed",
              "conclusion": "success",
              "number": 1,
              "started_at": "2026-12-10T02:48:36Z",
              "completed_at": "2026-12-10T02:48:36Z"
            },
            {
              "name": "Run actions/checkout@v4",
              "status": "completed",
              "conclusion": "success",
              "number": 2,
              "started_at": "2026-12-10T02:48:36Z",
              "completed_at": "2026-12-10T02:48:39Z"
            },
            {
              "name": "Run actions/setup-node@v4",
              "status": "completed",
              "conclusion": "success",
              "number": 3,
              "started_at": "2026-12-10T02:48:39Z",
              "completed_at": "2026-12-10T02:48:44Z"
            },
            {
              "name": "Run npm ci --include=dev --no-audit --no-fund",
              "status": "completed",
              "conclusion": "success",
              "number": 4,
              "started_at": "2026-12-10T02:48:44Z",
              "completed_at": "2026-12-10T02:48:57Z"
            },
            {
              "name": "Bounded derived research and temporary link due-only expiry",
              "status": "completed",
              "conclusion": "success",
              "number": 5,
              "started_at": "2026-12-10T02:48:57Z",
              "completed_at": "2026-12-10T02:48:59Z"
            },
            {
              "name": "Post Run actions/setup-node@v4",
              "status": "completed",
              "conclusion": "success",
              "number": 9,
              "started_at": "2026-12-10T02:48:59Z",
              "completed_at": "2026-12-10T02:48:59Z"
            },
            {
              "name": "Post Run actions/checkout@v4",
              "status": "completed",
              "conclusion": "success",
              "number": 10,
              "started_at": "2026-12-10T02:48:59Z",
              "completed_at": "2026-12-10T02:48:59Z"
            },
            {
              "name": "Complete job",
              "status": "completed",
              "conclusion": "success",
              "number": 11,
              "started_at": "2026-12-10T02:48:59Z",
              "completed_at": "2026-12-10T02:48:59Z"
            }
          ]
        }
      ]
    },
    "log": "2026-12-10T02:47:41.1046448Z {\"providerCalls\":0,\"objectDeletions\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false,\"distinctDbActorsVerified\":true,\"status\":\"PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED\",\"before\":{\"schema\":\"v39.phase5.primary-fids-expiry-status.v1\",\"observedAtUtc\":\"2026-12-10T02:47:40.054Z\",\"liveOriginals\":75,\"eligibleOriginals\":4,\"hardDueOriginals\":0,\"eligibleNextHour\":16,\"hardDueNextHour\":4,\"unboundLiveOriginals\":0,\"markedExpiredPayloadPresent\":0,\"unlinkedUnexpiredPopulation\":0,\"unexpiredPopulationWithoutLiveOriginal\":0,\"deletionStopUnresolved\":false,\"providerCalls\":0,\"databaseWrites\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false},\"after\":{\"schema\":\"v39.phase5.primary-fids-expiry-status.v1\",\"observedAtUtc\":\"2026-12-10T02:47:41.006Z\",\"liveOriginals\":71,\"eligibleOriginals\":0,\"hardDueOriginals\":0,\"eligibleNextHour\":16,\"hardDueNextHour\":0,\"unboundLiveOriginals\":0,\"markedExpiredPayloadPresent\":0,\"unlinkedUnexpiredPopulation\":0,\"unexpiredPopulationWithoutLiveOriginal\":0,\"deletionStopUnresolved\":false,\"providerCalls\":0,\"databaseWrites\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false},\"receipts\":[{\"runId\":\"P5-PRIMARY-FIDS-SWEEP-480122f1-0100-4c58-8656-c5f5124404d1\",\"originalsCleared\":4,\"populationCleared\":325,\"tombstones\":329,\"remainingEligibleAtCutoff\":0,\"remainingHardDueAtCutoff\":0,\"earliestClearedHardDeadlineUtc\":\"2026-12-10T03:45:05.962272+00:00\",\"commitAck\":true,\"independentReadback\":true,\"readbackObservedAtUtc\":\"2026-12-10T02:47:41.006Z\",\"deadlineEvidenceHold\":false}],\"deadlineEvidenceHold\":false,\"databaseWritesPossible\":true,\"reviewedMainSha\":\"315693d7d48155405a7675c14086255e2e3804e0\",\"primaryDeadlineProfile\":\"V0107_VERIFIED_FUTURE_POST_23H_MARGIN\"}\n2026-12-10T02:47:42.1678581Z {\"before\":{\"observedAtUtc\":\"2026-12-10T02:47:41.25575+00:00\",\"duePackets\":19,\"dueIndexes\":0,\"expiredHeads\":0,\"foreignDuePackets\":0,\"foreignDueIndexes\":0,\"claims\":10,\"dueOperationalMetadataPackets\":0,\"deletionStopUnresolved\":false},\"dueOperationalMetadataPackets\":0,\"deadlineDueObservedAtInitialRead\":true,\"providerCalls\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false,\"status\":\"PRIVATE_EXPIRY_DUE_AT_READBACK_CLEARED\",\"after\":{\"observedAtUtc\":\"2026-12-10T02:47:42.073034+00:00\",\"duePackets\":0,\"dueIndexes\":0,\"expiredHeads\":0,\"foreignDuePackets\":0,\"foreignDueIndexes\":0,\"claims\":10,\"dueOperationalMetadataPackets\":0,\"deletionStopUnresolved\":false},\"receipts\":[{\"runId\":\"P6-PRIVATE-SWEEP-21bfd4e3-4b15-4610-a35f-e44ca3cd207c\",\"observedAtUtc\":\"2026-12-10T02:47:41.568891+00:00\",\"packets\":19,\"indexRevisions\":0,\"earlierIndexRevisionsRetired\":0,\"claimsPreserved\":10,\"remainingDuePackets\":0,\"remainingExpiredHeads\":0,\"hardDueAtSweep\":19,\"commitAck\":true,\"independentAggregateReceiptVerified\":true}],\"deadlineDueObservedDuringSweep\":true,\"databaseWritesPossible\":true,\"reviewedMainSha\":\"315693d7d48155405a7675c14086255e2e3804e0\"}\n2026-12-10T02:47:42.2354700Z ##[error]Process completed with exit code 2."
  },
  {
    "run": {
      "id": 48496274187,
      "head_sha": "315693d7d48155405a7675c14086255e2e3804e0",
      "head_branch": "main",
      "path": ".github/workflows/phase5-primary-fids-expiry-no-provider.yml",
      "display_title": "Phase5 primary FIDS expiry (STOP default, no provider)",
      "event": "schedule",
      "run_attempt": 1,
      "status": "completed",
      "conclusion": "failure",
      "created_at": "2026-12-10T07:31:00Z"
    },
    "jobs": {
      "total_count": 2,
      "jobs": [
        {
          "id": 148979246608,
          "name": "phase7-expiry",
          "run_id": 48496274187,
          "head_sha": "315693d7d48155405a7675c14086255e2e3804e0",
          "run_attempt": 1,
          "status": "completed",
          "conclusion": "success",
          "started_at": "2026-12-10T07:31:05Z",
          "completed_at": "2026-12-10T07:31:32Z",
          "steps": [
            {
              "name": "Set up job",
              "status": "completed",
              "conclusion": "success",
              "number": 1,
              "started_at": "2026-12-10T07:31:06Z",
              "completed_at": "2026-12-10T07:31:07Z"
            },
            {
              "name": "Run actions/checkout@v4",
              "status": "completed",
              "conclusion": "success",
              "number": 2,
              "started_at": "2026-12-10T07:31:07Z",
              "completed_at": "2026-12-10T07:31:09Z"
            },
            {
              "name": "Run actions/setup-node@v4",
              "status": "completed",
              "conclusion": "success",
              "number": 3,
              "started_at": "2026-12-10T07:31:09Z",
              "completed_at": "2026-12-10T07:31:16Z"
            },
            {
              "name": "Run npm ci --include=dev --no-audit --no-fund",
              "status": "completed",
              "conclusion": "success",
              "number": 4,
              "started_at": "2026-12-10T07:31:16Z",
              "completed_at": "2026-12-10T07:31:28Z"
            },
            {
              "name": "Bounded derived research and temporary link due-only expiry",
              "status": "completed",
              "conclusion": "success",
              "number": 5,
              "started_at": "2026-12-10T07:31:28Z",
              "completed_at": "2026-12-10T07:31:30Z"
            },
            {
              "name": "Post Run actions/setup-node@v4",
              "status": "completed",
              "conclusion": "success",
              "number": 9,
              "started_at": "2026-12-10T07:31:30Z",
              "completed_at": "2026-12-10T07:31:30Z"
            },
            {
              "name": "Post Run actions/checkout@v4",
              "status": "completed",
              "conclusion": "success",
              "number": 10,
              "started_at": "2026-12-10T07:31:30Z",
              "completed_at": "2026-12-10T07:31:30Z"
            },
            {
              "name": "Complete job",
              "status": "completed",
              "conclusion": "success",
              "number": 11,
              "started_at": "2026-12-10T07:31:30Z",
              "completed_at": "2026-12-10T07:31:30Z"
            }
          ]
        },
        {
          "id": 148979247993,
          "name": "primary-fids-expiry",
          "run_id": 48496274187,
          "head_sha": "315693d7d48155405a7675c14086255e2e3804e0",
          "run_attempt": 1,
          "status": "completed",
          "conclusion": "failure",
          "started_at": "2026-12-10T07:31:05Z",
          "completed_at": "2026-12-10T07:31:36Z",
          "steps": [
            {
              "name": "Set up job",
              "status": "completed",
              "conclusion": "success",
              "number": 1,
              "started_at": "2026-12-10T07:31:06Z",
              "completed_at": "2026-12-10T07:31:07Z"
            },
            {
              "name": "Run actions/checkout@v4",
              "status": "completed",
              "conclusion": "success",
              "number": 2,
              "started_at": "2026-12-10T07:31:07Z",
              "completed_at": "2026-12-10T07:31:10Z"
            },
            {
              "name": "Run actions/setup-node@v4",
              "status": "completed",
              "conclusion": "success",
              "number": 3,
              "started_at": "2026-12-10T07:31:10Z",
              "completed_at": "2026-12-10T07:31:17Z"
            },
            {
              "name": "Run npm ci --include=dev --no-audit --no-fund",
              "status": "completed",
              "conclusion": "success",
              "number": 4,
              "started_at": "2026-12-10T07:31:17Z",
              "completed_at": "2026-12-10T07:31:30Z"
            },
            {
              "name": "Verify exact main and execute only bounded primary FIDS expiry",
              "status": "completed",
              "conclusion": "failure",
              "number": 5,
              "started_at": "2026-12-10T07:31:30Z",
              "completed_at": "2026-12-10T07:31:34Z"
            },
            {
              "name": "Post Run actions/setup-node@v4",
              "status": "completed",
              "conclusion": "skipped",
              "number": 9,
              "started_at": "2026-12-10T07:31:34Z",
              "completed_at": "2026-12-10T07:31:34Z"
            },
            {
              "name": "Post Run actions/checkout@v4",
              "status": "completed",
              "conclusion": "success",
              "number": 10,
              "started_at": "2026-12-10T07:31:34Z",
              "completed_at": "2026-12-10T07:31:34Z"
            },
            {
              "name": "Complete job",
              "status": "completed",
              "conclusion": "success",
              "number": 11,
              "started_at": "2026-12-10T07:31:34Z",
              "completed_at": "2026-12-10T07:31:34Z"
            }
          ]
        }
      ]
    },
    "log": "2026-12-10T07:31:34.5429508Z {\"providerCalls\":0,\"objectDeletions\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false,\"distinctDbActorsVerified\":true,\"status\":\"PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED\",\"before\":{\"schema\":\"v39.phase5.primary-fids-expiry-status.v1\",\"observedAtUtc\":\"2026-12-10T07:31:32.106Z\",\"liveOriginals\":87,\"eligibleOriginals\":52,\"hardDueOriginals\":52,\"eligibleNextHour\":0,\"hardDueNextHour\":0,\"unboundLiveOriginals\":0,\"markedExpiredPayloadPresent\":0,\"unlinkedUnexpiredPopulation\":0,\"unexpiredPopulationWithoutLiveOriginal\":0,\"deletionStopUnresolved\":false,\"providerCalls\":0,\"databaseWrites\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false},\"after\":{\"schema\":\"v39.phase5.primary-fids-expiry-status.v1\",\"observedAtUtc\":\"2026-12-10T07:31:34.458Z\",\"liveOriginals\":35,\"eligibleOriginals\":0,\"hardDueOriginals\":0,\"eligibleNextHour\":0,\"hardDueNextHour\":0,\"unboundLiveOriginals\":0,\"markedExpiredPayloadPresent\":0,\"unlinkedUnexpiredPopulation\":0,\"unexpiredPopulationWithoutLiveOriginal\":0,\"deletionStopUnresolved\":false,\"providerCalls\":0,\"databaseWrites\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false},\"receipts\":[{\"runId\":\"P5-PRIMARY-FIDS-SWEEP-65783ba0-41ee-48d0-9975-73c62e8b13c0\",\"originalsCleared\":32,\"populationCleared\":2600,\"tombstones\":2632,\"remainingEligibleAtCutoff\":20,\"remainingHardDueAtCutoff\":20,\"earliestClearedHardDeadlineUtc\":\"2026-12-10T04:00:01.551289+00:00\",\"commitAck\":true,\"independentReadback\":true,\"readbackObservedAtUtc\":\"2026-12-10T07:31:33.538Z\",\"deadlineEvidenceHold\":true},{\"runId\":\"P5-PRIMARY-FIDS-SWEEP-1d957b93-6058-4bb8-89e5-335263288572\",\"originalsCleared\":20,\"populationCleared\":1625,\"tombstones\":1645,\"remainingEligibleAtCutoff\":0,\"remainingHardDueAtCutoff\":0,\"earliestClearedHardDeadlineUtc\":\"2026-12-10T06:00:05.374047+00:00\",\"commitAck\":true,\"independentReadback\":true,\"readbackObservedAtUtc\":\"2026-12-10T07:31:34.458Z\",\"deadlineEvidenceHold\":true}],\"deadlineEvidenceHold\":true,\"databaseWritesPossible\":true,\"reviewedMainSha\":\"315693d7d48155405a7675c14086255e2e3804e0\",\"primaryDeadlineProfile\":\"V0107_VERIFIED_FUTURE_POST_23H_MARGIN\"}\n2026-12-10T07:31:34.5438449Z {\"status\":\"PRIVATE_EXPIRY_SKIPPED_PRIMARY_HOLD\",\"providerCalls\":0,\"phase6PaidGo\":false}\n2026-12-10T07:31:34.5997133Z ##[error]Process completed with exit code 2."
  }
];

test("Dec10 on-time primary plus late private, and late primary plus explicit private skip both permit only the next fresh sweep",()=>{
 for(const f of dec10RecoveryFixtures){
  const q=verifyLatePrivateExpiryRecovery(f.run,f.jobs,f.log,f.run.head_sha,Date.parse("2026-12-10T08:25:00.000Z"));
  assert.equal(q.cleanupReadbackVerified,true);
  assert.equal(q.deadlineIncidentPreserved,true);
  assert.equal(q.retentionDeadlineGuaranteed,false);
  assert.equal(f.run.conclusion,"failure");
  if(f.run.id===48496274187){assert.equal(q.privateExpirySkippedAfterPrimaryDeadlineIncident,true);assert.equal(q.fullRetentionCleanupVerified,false);}
 }
});
test("Dec10 positive primary sweep proof refuses uncertain or inconsistent receipts",()=>{
 for(const f of dec10RecoveryFixtures){
  for(const [a,b] of [
   ['"commitAck":true','"commitAck":false'],['"independentReadback":true','"independentReadback":false'],
   ['"remainingEligibleAtCutoff":0','"remainingEligibleAtCutoff":1'],['"deletionStopUnresolved":false','"deletionStopUnresolved":true'],
   ['"originalsCleared":'+(f.run.id===48459154096?4:32),'"originalsCleared":33'],
   ['"databaseWritesPossible":true','"databaseWritesPossible":false'],
   ['"deadlineEvidenceHold":'+(f.run.id===48459154096?'false':'true'),'"deadlineEvidenceHold":'+(f.run.id===48459154096?'true':'false')],
   ['exit code 2.','exit code 1.']
  ]){
   const changed=f.log.replace(a,b);assert.notEqual(changed,f.log);
   assert.throws(()=>verifyLatePrivateExpiryRecovery(f.run,f.jobs,changed,f.run.head_sha,Date.parse("2026-12-10T08:25:00.000Z")),/HOLD_FULL_RETENTION_RECOVERY_/);
  }
 }
});

test("new primary-only cleanup cannot certify newly dispatched full retention in paused cutover",()=>{
 const cli=readFileSync(new URL("../scripts/v39_phase5b_retention_incident_readonly.mjs",import.meta.url),"utf8");
 assert.ok(cli.includes("if(notBeforeSeconds!==undefined&&receipt.privateExpirySkippedAfterPrimaryDeadlineIncident===true)hold();"));
});

// Actual aggregate-only incident 48730919838; no source content or credentials.
const uv007ExpiryReceipt={
  "run": {
    "id": 48730919838,
    "head_sha": "ab2f162828691adc5a2e7a9ebe8a4573f9a5e2df",
    "head_branch": "main",
    "path": ".github/workflows/phase5-primary-fids-expiry-no-provider.yml",
    "display_title": "P5 FULL RETENTION BACKSTOP CHILD",
    "event": "workflow_dispatch",
    "run_attempt": 1,
    "status": "completed",
    "conclusion": "failure",
    "created_at": "2026-12-11T06:46:15Z"
  },
  "jobs": {
    "total_count": 2,
    "jobs": [
      {
        "id": 149799771480,
        "name": "primary-fids-expiry",
        "run_id": 48730919838,
        "head_sha": "ab2f162828691adc5a2e7a9ebe8a4573f9a5e2df",
        "run_attempt": 1,
        "status": "completed",
        "conclusion": "failure",
        "started_at": "2026-12-11T06:46:18Z",
        "completed_at": "2026-12-11T06:46:46Z",
        "steps": [
          {
            "name": "Set up job",
            "status": "completed",
            "conclusion": "success",
            "number": 1,
            "started_at": "2026-12-11T06:46:19Z",
            "completed_at": "2026-12-11T06:46:20Z"
          },
          {
            "name": "Run actions/checkout@v4",
            "status": "completed",
            "conclusion": "success",
            "number": 2,
            "started_at": "2026-12-11T06:46:20Z",
            "completed_at": "2026-12-11T06:46:22Z"
          },
          {
            "name": "Run actions/setup-node@v4",
            "status": "completed",
            "conclusion": "success",
            "number": 3,
            "started_at": "2026-12-11T06:46:22Z",
            "completed_at": "2026-12-11T06:46:27Z"
          },
          {
            "name": "Run npm ci --include=dev --no-audit --no-fund",
            "status": "completed",
            "conclusion": "success",
            "number": 4,
            "started_at": "2026-12-11T06:46:27Z",
            "completed_at": "2026-12-11T06:46:40Z"
          },
          {
            "name": "Verify exact main and execute only bounded primary FIDS expiry",
            "status": "completed",
            "conclusion": "failure",
            "number": 5,
            "started_at": "2026-12-11T06:46:40Z",
            "completed_at": "2026-12-11T06:46:45Z"
          },
          {
            "name": "Post Run actions/setup-node@v4",
            "status": "completed",
            "conclusion": "skipped",
            "number": 9,
            "started_at": "2026-12-11T06:46:45Z",
            "completed_at": "2026-12-11T06:46:45Z"
          },
          {
            "name": "Post Run actions/checkout@v4",
            "status": "completed",
            "conclusion": "success",
            "number": 10,
            "started_at": "2026-12-11T06:46:45Z",
            "completed_at": "2026-12-11T06:46:45Z"
          },
          {
            "name": "Complete job",
            "status": "completed",
            "conclusion": "success",
            "number": 11,
            "started_at": "2026-12-11T06:46:45Z",
            "completed_at": "2026-12-11T06:46:45Z"
          }
        ]
      },
      {
        "id": 149799772038,
        "name": "phase7-expiry",
        "run_id": 48730919838,
        "head_sha": "ab2f162828691adc5a2e7a9ebe8a4573f9a5e2df",
        "run_attempt": 1,
        "status": "completed",
        "conclusion": "success",
        "started_at": "2026-12-11T06:46:19Z",
        "completed_at": "2026-12-11T06:46:49Z",
        "steps": [
          {
            "name": "Set up job",
            "status": "completed",
            "conclusion": "success",
            "number": 1,
            "started_at": "2026-12-11T06:46:20Z",
            "completed_at": "2026-12-11T06:46:20Z"
          },
          {
            "name": "Run actions/checkout@v4",
            "status": "completed",
            "conclusion": "success",
            "number": 2,
            "started_at": "2026-12-11T06:46:20Z",
            "completed_at": "2026-12-11T06:46:24Z"
          },
          {
            "name": "Run actions/setup-node@v4",
            "status": "completed",
            "conclusion": "success",
            "number": 3,
            "started_at": "2026-12-11T06:46:24Z",
            "completed_at": "2026-12-11T06:46:30Z"
          },
          {
            "name": "Run npm ci --include=dev --no-audit --no-fund",
            "status": "completed",
            "conclusion": "success",
            "number": 4,
            "started_at": "2026-12-11T06:46:30Z",
            "completed_at": "2026-12-11T06:46:42Z"
          },
          {
            "name": "Bounded derived research and temporary link due-only expiry",
            "status": "completed",
            "conclusion": "success",
            "number": 5,
            "started_at": "2026-12-11T06:46:42Z",
            "completed_at": "2026-12-11T06:46:46Z"
          },
          {
            "name": "Post Run actions/setup-node@v4",
            "status": "completed",
            "conclusion": "success",
            "number": 9,
            "started_at": "2026-12-11T06:46:46Z",
            "completed_at": "2026-12-11T06:46:46Z"
          },
          {
            "name": "Post Run actions/checkout@v4",
            "status": "completed",
            "conclusion": "success",
            "number": 10,
            "started_at": "2026-12-11T06:46:46Z",
            "completed_at": "2026-12-11T06:46:46Z"
          },
          {
            "name": "Complete job",
            "status": "completed",
            "conclusion": "success",
            "number": 11,
            "started_at": "2026-12-11T06:46:46Z",
            "completed_at": "2026-12-11T06:46:47Z"
          }
        ]
      }
    ]
  },
  "log": "2026-12-11T06:46:44.8018605Z {\"providerCalls\":0,\"objectDeletions\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false,\"distinctDbActorsVerified\":true,\"status\":\"PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED\",\"before\":{\"schema\":\"v39.phase5.primary-fids-expiry-status.v1\",\"observedAtUtc\":\"2026-12-11T06:46:43.417Z\",\"liveOriginals\":18,\"eligibleOriginals\":3,\"hardDueOriginals\":0,\"eligibleNextHour\":0,\"hardDueNextHour\":3,\"unboundLiveOriginals\":0,\"markedExpiredPayloadPresent\":0,\"unlinkedUnexpiredPopulation\":0,\"unexpiredPopulationWithoutLiveOriginal\":0,\"deletionStopUnresolved\":false,\"providerCalls\":0,\"databaseWrites\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false},\"after\":{\"schema\":\"v39.phase5.primary-fids-expiry-status.v1\",\"observedAtUtc\":\"2026-12-11T06:46:44.776Z\",\"liveOriginals\":15,\"eligibleOriginals\":0,\"hardDueOriginals\":0,\"eligibleNextHour\":0,\"hardDueNextHour\":0,\"unboundLiveOriginals\":0,\"markedExpiredPayloadPresent\":0,\"unlinkedUnexpiredPopulation\":0,\"unexpiredPopulationWithoutLiveOriginal\":0,\"deletionStopUnresolved\":false,\"providerCalls\":0,\"databaseWrites\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false},\"receipts\":[{\"runId\":\"P5-PRIMARY-FIDS-SWEEP-716a9f35-b51a-42a4-b6d6-f61621f655d6\",\"originalsCleared\":3,\"populationCleared\":205,\"tombstones\":208,\"remainingEligibleAtCutoff\":0,\"remainingHardDueAtCutoff\":0,\"earliestClearedHardDeadlineUtc\":\"2026-12-11T07:45:02.293853+00:00\",\"commitAck\":true,\"independentReadback\":true,\"readbackObservedAtUtc\":\"2026-12-11T06:46:44.776Z\",\"deadlineEvidenceHold\":false}],\"deadlineEvidenceHold\":false,\"databaseWritesPossible\":true,\"reviewedMainSha\":\"ab2f162828691adc5a2e7a9ebe8a4573f9a5e2df\",\"primaryDeadlineProfile\":\"V0107_VERIFIED_FUTURE_POST_23H_MARGIN\"}\n2026-12-11T06:46:45.1897472Z {\"before\":{\"observedAtUtc\":\"2026-12-11T06:46:44.832417+00:00\",\"duePackets\":16,\"dueIndexes\":0,\"expiredHeads\":0,\"foreignDuePackets\":0,\"foreignDueIndexes\":0,\"claims\":11,\"dueOperationalMetadataPackets\":0,\"deletionStopUnresolved\":false},\"dueOperationalMetadataPackets\":0,\"deadlineDueObservedAtInitialRead\":true,\"providerCalls\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false,\"status\":\"PRIVATE_EXPIRY_DUE_AT_READBACK_CLEARED\",\"after\":{\"observedAtUtc\":\"2026-12-11T06:46:45.166696+00:00\",\"duePackets\":0,\"dueIndexes\":0,\"expiredHeads\":0,\"foreignDuePackets\":0,\"foreignDueIndexes\":0,\"claims\":11,\"dueOperationalMetadataPackets\":0,\"deletionStopUnresolved\":false},\"receipts\":[{\"runId\":\"P6-PRIVATE-SWEEP-5ebd8b79-de20-4a80-828a-33fa1f647e5b\",\"observedAtUtc\":\"2026-12-11T06:46:45.030777+00:00\",\"packets\":16,\"indexRevisions\":0,\"earlierIndexRevisionsRetired\":0,\"claimsPreserved\":11,\"remainingDuePackets\":0,\"remainingExpiredHeads\":0,\"hardDueAtSweep\":16,\"commitAck\":true,\"independentAggregateReceiptVerified\":true}],\"deadlineDueObservedDuringSweep\":true,\"databaseWritesPossible\":true,\"reviewedMainSha\":\"ab2f162828691adc5a2e7a9ebe8a4573f9a5e2df\"}\n2026-12-11T06:46:45.2091199Z ##[error]Process completed with exit code 2."
};
const uv007ExpiryNow=Date.parse("2026-12-11T06:48:00.000Z");
test("F015/T147 V0107 early eligible originals may reach their hard deadline next hour",()=>{
 const f=uv007ExpiryReceipt;
 const verified=verifyLatePrivateExpiryRecovery(f.run,f.jobs,f.log,f.run.head_sha,uv007ExpiryNow);
 assert.equal(verified.priorRunId,48730919838);
 assert.equal(verified.cleanupReadbackVerified,true);
 assert.equal(verified.deadlineIncidentPreserved,true);
 assert.equal(verified.retentionDeadlineGuaranteed,false);
 assert.equal(f.run.conclusion,"failure");
});
test("F015/T147 cumulative expiry buckets reject impossible counts and uncertain cleanup",()=>{
 const f=uv007ExpiryReceipt;
 for(const change of [v=>v.before.hardDueNextHour=4,v=>v.before.eligibleNextHour=19,
  v=>v.before.hardDueOriginals=4,v=>v.receipts[0].commitAck=false,v=>v.after.eligibleOriginals=1]){
  let changed=false;
  const log=f.log.split("\n").map(line=>{
   if(changed||!line.includes('"status":"PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED"'))return line;
   const i=line.indexOf("{");const v=JSON.parse(line.slice(i));change(v);changed=true;
   return line.slice(0,i)+JSON.stringify(v);
  }).join("\n");
  assert.equal(changed,true);assert.notEqual(log,f.log);
  assert.throws(()=>verifyLatePrivateExpiryRecovery(f.run,f.jobs,log,f.run.head_sha,uv007ExpiryNow),/HOLD_FULL_RETENTION_RECOVERY_/);
 }
});

test("F015 current readback flag is accepted without erasing deadline evidence or weakening receipt checks",()=>{
 const f=structuredClone(observed);
 f.private.deadlineDueObservedAtReadback=false;
 const verify=()=>verifyLatePrivateExpiryRecovery(f.run,f.jobs,log(f),head,Date.now());
 assert.equal(verify().deadlineIncidentPreserved,true);
 f.private.deadlineDueObservedAtReadback=true;assert.equal(verify().retentionDeadlineGuaranteed,false);
 f.private.deadlineDueObservedAtReadback="false";assert.throws(verify,/HOLD_FULL_RETENTION_RECOVERY_/);
 f.private.deadlineDueObservedAtReadback=false;f.private.unreviewedField=true;assert.throws(verify,/HOLD_FULL_RETENTION_RECOVERY_/);
});
test("F015 current acknowledged late primary continuation and exact private zero-work census are reconciled, never reclassified green",()=>{
 const f=dec10RecoveryFixtures.find(x=>x.run.id===48496274187);
 const lines=f.log.split("\n"),primary=JSON.parse(lines[0].slice(lines[0].indexOf(" {")+1)),stamp=lines[1].split(" ")[0];
 const marker={status:"PRIMARY_DEADLINE_INCIDENT_RETAINED_PRIVATE_FRESH_DUE_ONLY_ALLOWED",providerCalls:0,phase6PaidGo:false};
 const zero={observedAtUtc:stamp,duePackets:0,dueIndexes:0,expiredHeads:0,foreignDuePackets:0,foreignDueIndexes:0,claims:10,dueOperationalMetadataPackets:0,deletionStopUnresolved:false};
 const p={...structuredClone(observed.private),reviewedMainSha:f.run.head_sha,before:zero,after:{...zero},
  dueOperationalMetadataPackets:0,deadlineDueObservedAtInitialRead:false,deadlineDueObservedDuringSweep:false,deadlineDueObservedAtReadback:false,receipts:[],databaseWritesPossible:false};
 const wire=()=>[lines[0],stamp+" "+JSON.stringify(marker),stamp+" "+JSON.stringify(p),lines[2]].join("\n");
 const verify=()=>verifyLatePrivateExpiryRecovery(f.run,f.jobs,wire(),f.run.head_sha,Date.parse("2026-12-10T08:25:00.000Z"));
 assert.equal(primary.deadlineEvidenceHold,true);
 const out=verify();assert.equal(out.cleanupReadbackVerified,true);assert.equal(out.deadlineIncidentPreserved,true);assert.equal(out.retentionDeadlineGuaranteed,false);
 assert.equal(out.privateExpirySkippedAfterPrimaryDeadlineIncident,undefined);
 p.after.duePackets=1;assert.throws(verify,/HOLD_FULL_RETENTION_RECOVERY_/);p.after.duePackets=0;
 marker.providerCalls=1;assert.throws(verify,/HOLD_FULL_RETENTION_RECOVERY_/);marker.providerCalls=0;
 p.deadlineDueObservedAtReadback=true;assert.throws(verify,/HOLD_FULL_RETENTION_RECOVERY_/);p.deadlineDueObservedAtReadback=false;
 p.databaseWritesPossible=true;assert.throws(verify,/HOLD_FULL_RETENTION_RECOVERY_/);
});


test("F015/W067/H067 I258/T255 T147: target owner recovery accepts the same accounted modern empty sweep as relay",()=>{
 const f=structuredClone(observed);f.private.deadlineDueObservedAtReadback=true;
 const empty={...f.private.receipts[1],runId:"P6-PRIVATE-SWEEP-00000000-0000-4000-8000-000000000031",
  observedAtUtc:"2026-11-28T16:34:57.680Z",packets:0,indexRevisions:0,hardDueAtSweep:0,
  remainingDuePackets:0,remainingExpiredHeads:0,independentAggregateReceiptVerified:false};
 const fresh={...f.private.receipts[1],runId:"P6-PRIVATE-SWEEP-00000000-0000-4000-8000-000000000032",
  observedAtUtc:"2026-11-28T16:34:57.720Z",packets:1,hardDueAtSweep:1};
 f.private.receipts.push(empty,fresh);
 const verify=x=>verifyLatePrivateExpiryRecovery(x.run,x.jobs,log(x),head,Date.now());
 assert.equal(verify(f).cleanupReadbackVerified,true);assert.equal(verify(f).retentionDeadlineGuaranteed,false);
 const end=structuredClone(f);end.private.receipts.pop();assert.equal(verify(end).cleanupReadbackVerified,true);
 for(const mutate of [
  x=>delete x.private.deadlineDueObservedAtReadback,
  x=>x.private.receipts[2].commitAck=false,
  x=>x.private.receipts[2].independentAggregateReceiptVerified=true,
  x=>x.private.receipts[2].remainingDuePackets=1,
  x=>x.private.receipts[2].remainingExpiredHeads=1,
  x=>x.private.receipts[2].hardDueAtSweep=1,
  x=>x.private.receipts[2].observedAtUtc=x.private.receipts[1].observedAtUtc,
  x=>x.private.receipts[3].observedAtUtc=x.private.receipts[2].observedAtUtc,
  x=>x.private.receipts[1].remainingDuePackets=1,
  x=>x.private.receipts[1].remainingExpiredHeads=1,
  x=>x.private.receipts[1].packets=74,
  x=>x.private.receipts[0].indexRevisions=0,
  x=>x.private.receipts[2].runId=x.private.receipts[1].runId,
  x=>x.private.receipts[3]={...x.private.receipts[2],runId:fresh.runId,observedAtUtc:fresh.observedAtUtc},
  x=>x.private.receipts.splice(1,1),
  x=>x.private.receipts[2].extra="unreviewed"
 ]){
  const bad=structuredClone(f);mutate(bad);assert.throws(()=>verify(bad),/HOLD_FULL_RETENTION_RECOVERY_/);
 }
});


// Actual UV019 2026-12-13 production metadata and two aggregate receipt
// records only, from run 49066026575. No provider contents or credentials.
const uv019Dec13RetentionIncident={
  "run": {
    "id": 49066026575,
    "head_sha": "2b0bfc93f010cb2ce7165c924be7af9688204b4d",
    "head_branch": "main",
    "path": ".github/workflows/phase5-primary-fids-expiry-no-provider.yml",
    "event": "workflow_dispatch",
    "display_title": "P5 FULL RETENTION BACKSTOP CHILD",
    "run_attempt": 1,
    "status": "completed",
    "conclusion": "failure",
    "created_at": "2026-12-13T04:19:38Z"
  },
  "jobs": {
    "total_count": 2,
    "jobs": [
      {
        "id": 150928442193,
        "run_id": 49066026575,
        "head_sha": "2b0bfc93f010cb2ce7165c924be7af9688204b4d",
        "run_attempt": 1,
        "name": "phase7-expiry",
        "status": "completed",
        "conclusion": "success",
        "started_at": "2026-12-13T04:19:41Z",
        "completed_at": "2026-12-13T04:20:07Z",
        "steps": [
          {
            "number": 1,
            "name": "Set up job",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T04:19:42Z",
            "completed_at": "2026-12-13T04:19:43Z"
          },
          {
            "number": 2,
            "name": "Run actions/checkout@v4",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T04:19:43Z",
            "completed_at": "2026-12-13T04:19:45Z"
          },
          {
            "number": 3,
            "name": "Run actions/setup-node@v4",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T04:19:45Z",
            "completed_at": "2026-12-13T04:19:50Z"
          },
          {
            "number": 4,
            "name": "Run npm ci --include=dev --no-audit --no-fund",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T04:19:50Z",
            "completed_at": "2026-12-13T04:20:04Z"
          },
          {
            "number": 5,
            "name": "Bounded derived research and temporary link due-only expiry",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T04:20:04Z",
            "completed_at": "2026-12-13T04:20:05Z"
          },
          {
            "number": 9,
            "name": "Post Run actions/setup-node@v4",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T04:20:05Z",
            "completed_at": "2026-12-13T04:20:05Z"
          },
          {
            "number": 10,
            "name": "Post Run actions/checkout@v4",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T04:20:05Z",
            "completed_at": "2026-12-13T04:20:05Z"
          },
          {
            "number": 11,
            "name": "Complete job",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T04:20:05Z",
            "completed_at": "2026-12-13T04:20:05Z"
          }
        ]
      },
      {
        "id": 150928442455,
        "run_id": 49066026575,
        "head_sha": "2b0bfc93f010cb2ce7165c924be7af9688204b4d",
        "run_attempt": 1,
        "name": "primary-fids-expiry",
        "status": "completed",
        "conclusion": "failure",
        "started_at": "2026-12-13T04:19:42Z",
        "completed_at": "2026-12-13T04:20:09Z",
        "steps": [
          {
            "number": 1,
            "name": "Set up job",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T04:19:43Z",
            "completed_at": "2026-12-13T04:19:45Z"
          },
          {
            "number": 2,
            "name": "Run actions/checkout@v4",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T04:19:45Z",
            "completed_at": "2026-12-13T04:19:49Z"
          },
          {
            "number": 3,
            "name": "Run actions/setup-node@v4",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T04:19:49Z",
            "completed_at": "2026-12-13T04:19:56Z"
          },
          {
            "number": 4,
            "name": "Run npm ci --include=dev --no-audit --no-fund",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T04:19:56Z",
            "completed_at": "2026-12-13T04:20:03Z"
          },
          {
            "number": 5,
            "name": "Verify exact main and execute only bounded primary FIDS expiry",
            "status": "completed",
            "conclusion": "failure",
            "started_at": "2026-12-13T04:20:03Z",
            "completed_at": "2026-12-13T04:20:07Z"
          },
          {
            "number": 9,
            "name": "Post Run actions/setup-node@v4",
            "status": "completed",
            "conclusion": "skipped",
            "started_at": "2026-12-13T04:20:07Z",
            "completed_at": "2026-12-13T04:20:07Z"
          },
          {
            "number": 10,
            "name": "Post Run actions/checkout@v4",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T04:20:07Z",
            "completed_at": "2026-12-13T04:20:07Z"
          },
          {
            "number": 11,
            "name": "Complete job",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T04:20:07Z",
            "completed_at": "2026-12-13T04:20:07Z"
          }
        ]
      }
    ]
  },
  "log": "2026-12-13T04:20:05.9376931Z {\"providerCalls\":0,\"objectDeletions\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false,\"distinctDbActorsVerified\":true,\"status\":\"PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED\",\"before\":{\"schema\":\"v39.phase5.primary-fids-expiry-status.v1\",\"observedAtUtc\":\"2026-12-13T04:20:05.575Z\",\"liveOriginals\":52,\"eligibleOriginals\":0,\"hardDueOriginals\":0,\"eligibleNextHour\":6,\"hardDueNextHour\":0,\"unboundLiveOriginals\":0,\"markedExpiredPayloadPresent\":0,\"unlinkedUnexpiredPopulation\":0,\"unexpiredPopulationWithoutLiveOriginal\":0,\"deletionStopUnresolved\":false,\"providerCalls\":0,\"databaseWrites\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false},\"after\":{\"schema\":\"v39.phase5.primary-fids-expiry-status.v1\",\"observedAtUtc\":\"2026-12-13T04:20:05.575Z\",\"liveOriginals\":52,\"eligibleOriginals\":0,\"hardDueOriginals\":0,\"eligibleNextHour\":6,\"hardDueNextHour\":0,\"unboundLiveOriginals\":0,\"markedExpiredPayloadPresent\":0,\"unlinkedUnexpiredPopulation\":0,\"unexpiredPopulationWithoutLiveOriginal\":0,\"deletionStopUnresolved\":false,\"providerCalls\":0,\"databaseWrites\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false},\"receipts\":[],\"deadlineEvidenceHold\":false,\"databaseWritesPossible\":false,\"reviewedMainSha\":\"2b0bfc93f010cb2ce7165c924be7af9688204b4d\",\"primaryDeadlineProfile\":\"V0107_VERIFIED_FUTURE_POST_23H_MARGIN\"}\n2026-12-13T04:20:06.9921124Z {\"before\":{\"observedAtUtc\":\"2026-12-13T04:20:06.082526+00:00\",\"duePackets\":3,\"dueIndexes\":0,\"expiredHeads\":0,\"foreignDuePackets\":0,\"foreignDueIndexes\":0,\"claims\":12,\"dueOperationalMetadataPackets\":0,\"deletionStopUnresolved\":false},\"dueOperationalMetadataPackets\":0,\"deadlineDueObservedAtInitialRead\":true,\"providerCalls\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false,\"status\":\"PRIVATE_EXPIRY_DUE_AT_READBACK_CLEARED\",\"after\":{\"observedAtUtc\":\"2026-12-13T04:20:06.903839+00:00\",\"duePackets\":0,\"dueIndexes\":0,\"expiredHeads\":0,\"foreignDuePackets\":0,\"foreignDueIndexes\":0,\"claims\":12,\"dueOperationalMetadataPackets\":0,\"deletionStopUnresolved\":false},\"receipts\":[{\"runId\":\"P6-PRIVATE-SWEEP-8e819b17-9a58-44f2-a6f6-d1f26dcc5577\",\"observedAtUtc\":\"2026-12-13T04:20:06.424518+00:00\",\"packets\":3,\"indexRevisions\":0,\"earlierIndexRevisionsRetired\":0,\"claimsPreserved\":12,\"remainingDuePackets\":0,\"remainingExpiredHeads\":0,\"hardDueAtSweep\":3,\"commitAck\":true,\"independentAggregateReceiptVerified\":true}],\"deadlineDueObservedAtReadback\":false,\"deadlineDueObservedDuringSweep\":true,\"databaseWritesPossible\":true,\"reviewedMainSha\":\"2b0bfc93f010cb2ce7165c924be7af9688204b4d\"}\n2026-12-13T04:20:07.0526521Z ##[error]Process completed with exit code 2."
};
test("F015/W067/H067 T255: actual UV019 three-packet late cleanup permits only future due-only recovery",()=>{
 const f=structuredClone(uv019Dec13RetentionIncident),now=Date.parse("2026-12-13T10:31:20.580Z");
 const verify=x=>verifyLatePrivateExpiryRecovery(x.run,x.jobs,x.log,x.run.head_sha,now);
 const r=verify(f);assert.equal(r.priorRunId,49066026575);assert.equal(r.cleanupReadbackVerified,true);assert.equal(r.deadlineIncidentPreserved,true);assert.equal(r.retentionDeadlineGuaranteed,false);assert.equal(f.run.conclusion,"failure");
 for(const change of [p=>p.after.duePackets=1,p=>p.after.deletionStopUnresolved=true,p=>p.receipts[0].commitAck=false,p=>p.receipts[0].independentAggregateReceiptVerified=false,p=>p.receipts[0].packets=2,p=>p.deadlineDueObservedAtInitialRead=false,p=>p.deadlineDueObservedDuringSweep=false,p=>p.deadlineDueObservedAtReadback="false",p=>p.before.foreignDuePackets=1]){
  const x=structuredClone(f);const lines=x.log.split("\n");const i=lines[1].indexOf("{"),p=JSON.parse(lines[1].slice(i));change(p);lines[1]=lines[1].slice(0,i)+JSON.stringify(p);x.log=lines.join("\n");
  assert.throws(()=>verify(x),/HOLD_FULL_RETENTION_RECOVERY_/);
 }
});


// Synthetic two-batch primary backlog matching the owner's observed count of
// 40. Reuses the actual receipt envelope, not a claim of a new production run.
test("F015 W067/H067 T255: positive 32+8 primary accounting permits a verified empty continuation, never missing work",()=>{
 const f=structuredClone(uv019Dec13RetentionIncident),lines=f.log.split("\n"),at=lines[0].indexOf("{");
 const p=JSON.parse(lines[0].slice(at));
 p.before={...p.before,liveOriginals:44,eligibleOriginals:40,hardDueOriginals:40,eligibleNextHour:4,hardDueNextHour:0};
 p.after={...p.before,observedAtUtc:"2026-12-13T04:20:05.800Z",liveOriginals:4,eligibleOriginals:0,hardDueOriginals:0};
 p.deadlineEvidenceHold=true;p.databaseWritesPossible=true;
 const batch=(i,count,left,clock)=>({runId:"P5-PRIMARY-FIDS-SWEEP-00000000-0000-4000-8000-00000000000"+i,originalsCleared:count,populationCleared:count,tombstones:count*2,remainingEligibleAtCutoff:left,remainingHardDueAtCutoff:left,earliestClearedHardDeadlineUtc:count?"2026-12-13T04:19:00.000Z":null,commitAck:true,independentReadback:true,readbackObservedAtUtc:clock,deadlineEvidenceHold:count>0});
 p.receipts=[batch(1,32,8,"2026-12-13T04:20:05.650Z"),batch(2,8,0,"2026-12-13T04:20:05.730Z"),batch(3,0,0,p.after.observedAtUtc)];
 const marker='2026-12-13T04:20:06.0000000Z '+JSON.stringify({status:"PRIMARY_DEADLINE_INCIDENT_RETAINED_PRIVATE_FRESH_DUE_ONLY_ALLOWED",providerCalls:0,phase6PaidGo:false});
 const verify=x=>verifyLatePrivateExpiryRecovery(f.run,f.jobs,[lines[0].slice(0,at)+JSON.stringify(x),marker,lines[1],lines[2]].join("\n"),f.run.head_sha,Date.parse("2026-12-13T11:02:00.000Z"));
 const out=verify(p);assert.equal(out.cleanupReadbackVerified,true);assert.equal(out.deadlineIncidentPreserved,true);assert.equal(out.retentionDeadlineGuaranteed,false);
 for(const mutate of [x=>x.receipts.splice(1,1),x=>x.receipts.unshift(x.receipts.pop()),x=>x.receipts[2].commitAck=false,x=>x.receipts[2].independentReadback=false,x=>x.receipts[2].populationCleared=1,x=>x.receipts[2].remainingEligibleAtCutoff=1,x=>x.receipts[2].readbackObservedAtUtc=x.receipts[1].readbackObservedAtUtc,x=>x.receipts[2].earliestClearedHardDeadlineUtc=x.receipts[1].earliestClearedHardDeadlineUtc,x=>x.receipts[2].deadlineEvidenceHold=true,x=>x.after.liveOriginals=3]){
  const bad=structuredClone(p);mutate(bad);assert.throws(()=>verify(bad),/HOLD_FULL_RETENTION_RECOVERY_/);
 }
});

// Actual aggregate-only incident: owner dispatch 49101897398, Dec 13 11:31 UTC.
// No source payload, identifiers of flights, credentials, or DB mutation.
const uv019Dec13FullRecoveryIncident={
  "run": {
    "id": 49101897398,
    "head_sha": "2b0bfc93f010cb2ce7165c924be7af9688204b4d",
    "head_branch": "main",
    "path": ".github/workflows/phase5-primary-fids-expiry-no-provider.yml",
    "event": "workflow_dispatch",
    "display_title": "P5 FULL RETENTION BACKSTOP CHILD",
    "run_attempt": 1,
    "status": "completed",
    "conclusion": "failure",
    "created_at": "2026-12-13T11:06:41Z"
  },
  "jobs": {
    "total_count": 2,
    "jobs": [
      {
        "id": 151041711343,
        "run_id": 49101897398,
        "head_sha": "2b0bfc93f010cb2ce7165c924be7af9688204b4d",
        "run_attempt": 1,
        "name": "primary-fids-expiry",
        "status": "completed",
        "conclusion": "failure",
        "started_at": "2026-12-13T11:30:49Z",
        "completed_at": "2026-12-13T11:31:22Z",
        "steps": [
          {
            "number": 1,
            "name": "Set up job",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T11:30:50Z",
            "completed_at": "2026-12-13T11:30:51Z"
          },
          {
            "number": 2,
            "name": "Run actions/checkout@v4",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T11:30:51Z",
            "completed_at": "2026-12-13T11:30:54Z"
          },
          {
            "number": 3,
            "name": "Run actions/setup-node@v4",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T11:30:54Z",
            "completed_at": "2026-12-13T11:31:01Z"
          },
          {
            "number": 4,
            "name": "Run npm ci --include=dev --no-audit --no-fund",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T11:31:01Z",
            "completed_at": "2026-12-13T11:31:12Z"
          },
          {
            "number": 5,
            "name": "Verify exact main and execute only bounded primary FIDS expiry",
            "status": "completed",
            "conclusion": "failure",
            "started_at": "2026-12-13T11:31:12Z",
            "completed_at": "2026-12-13T11:31:19Z"
          },
          {
            "number": 9,
            "name": "Post Run actions/setup-node@v4",
            "status": "completed",
            "conclusion": "skipped",
            "started_at": "2026-12-13T11:31:19Z",
            "completed_at": "2026-12-13T11:31:19Z"
          },
          {
            "number": 10,
            "name": "Post Run actions/checkout@v4",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T11:31:19Z",
            "completed_at": "2026-12-13T11:31:19Z"
          },
          {
            "number": 11,
            "name": "Complete job",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T11:31:19Z",
            "completed_at": "2026-12-13T11:31:19Z"
          }
        ]
      },
      {
        "id": 151041711514,
        "run_id": 49101897398,
        "head_sha": "2b0bfc93f010cb2ce7165c924be7af9688204b4d",
        "run_attempt": 1,
        "name": "phase7-expiry",
        "status": "completed",
        "conclusion": "success",
        "started_at": "2026-12-13T11:31:03Z",
        "completed_at": "2026-12-13T11:31:28Z",
        "steps": [
          {
            "number": 1,
            "name": "Set up job",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T11:31:04Z",
            "completed_at": "2026-12-13T11:31:05Z"
          },
          {
            "number": 2,
            "name": "Run actions/checkout@v4",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T11:31:05Z",
            "completed_at": "2026-12-13T11:31:09Z"
          },
          {
            "number": 3,
            "name": "Run actions/setup-node@v4",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T11:31:09Z",
            "completed_at": "2026-12-13T11:31:14Z"
          },
          {
            "number": 4,
            "name": "Run npm ci --include=dev --no-audit --no-fund",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T11:31:14Z",
            "completed_at": "2026-12-13T11:31:24Z"
          },
          {
            "number": 5,
            "name": "Bounded derived research and temporary link due-only expiry",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T11:31:24Z",
            "completed_at": "2026-12-13T11:31:26Z"
          },
          {
            "number": 9,
            "name": "Post Run actions/setup-node@v4",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T11:31:26Z",
            "completed_at": "2026-12-13T11:31:26Z"
          },
          {
            "number": 10,
            "name": "Post Run actions/checkout@v4",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T11:31:26Z",
            "completed_at": "2026-12-13T11:31:27Z"
          },
          {
            "number": 11,
            "name": "Complete job",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T11:31:27Z",
            "completed_at": "2026-12-13T11:31:27Z"
          }
        ]
      }
    ]
  },
  "log": "2026-12-13T11:31:18.1470688Z {\"providerCalls\":0,\"objectDeletions\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false,\"distinctDbActorsVerified\":true,\"status\":\"PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED\",\"before\":{\"schema\":\"v39.phase5.primary-fids-expiry-status.v1\",\"observedAtUtc\":\"2026-12-13T11:31:14.850Z\",\"liveOriginals\":52,\"eligibleOriginals\":52,\"hardDueOriginals\":44,\"eligibleNextHour\":0,\"hardDueNextHour\":8,\"unboundLiveOriginals\":0,\"markedExpiredPayloadPresent\":0,\"unlinkedUnexpiredPopulation\":0,\"unexpiredPopulationWithoutLiveOriginal\":0,\"deletionStopUnresolved\":false,\"providerCalls\":0,\"databaseWrites\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false},\"after\":{\"schema\":\"v39.phase5.primary-fids-expiry-status.v1\",\"observedAtUtc\":\"2026-12-13T11:31:18.044Z\",\"liveOriginals\":0,\"eligibleOriginals\":0,\"hardDueOriginals\":0,\"eligibleNextHour\":0,\"hardDueNextHour\":0,\"unboundLiveOriginals\":0,\"markedExpiredPayloadPresent\":0,\"unlinkedUnexpiredPopulation\":0,\"unexpiredPopulationWithoutLiveOriginal\":0,\"deletionStopUnresolved\":false,\"providerCalls\":0,\"databaseWrites\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false},\"receipts\":[{\"runId\":\"P5-PRIMARY-FIDS-SWEEP-e60fbc46-3a03-4691-a29d-7e1d6690b27e\",\"originalsCleared\":32,\"populationCleared\":1392,\"tombstones\":1424,\"remainingEligibleAtCutoff\":20,\"remainingHardDueAtCutoff\":12,\"earliestClearedHardDeadlineUtc\":\"2026-12-13T05:45:23.768368+00:00\",\"commitAck\":true,\"independentReadback\":true,\"readbackObservedAtUtc\":\"2026-12-13T11:31:16.954Z\",\"deadlineEvidenceHold\":true},{\"runId\":\"P5-PRIMARY-FIDS-SWEEP-b99de8c0-ceb6-444a-af7c-1b1f377cc386\",\"originalsCleared\":20,\"populationCleared\":863,\"tombstones\":883,\"remainingEligibleAtCutoff\":0,\"remainingHardDueAtCutoff\":0,\"earliestClearedHardDeadlineUtc\":\"2026-12-13T10:15:19.727798+00:00\",\"commitAck\":true,\"independentReadback\":true,\"readbackObservedAtUtc\":\"2026-12-13T11:31:18.044Z\",\"deadlineEvidenceHold\":true}],\"deadlineEvidenceHold\":true,\"databaseWritesPossible\":true,\"reviewedMainSha\":\"2b0bfc93f010cb2ce7165c924be7af9688204b4d\",\"primaryDeadlineProfile\":\"V0107_VERIFIED_FUTURE_POST_23H_MARGIN\"}\n2026-12-13T11:31:18.1477166Z {\"status\":\"PRIMARY_DEADLINE_INCIDENT_RETAINED_PRIVATE_FRESH_DUE_ONLY_ALLOWED\",\"providerCalls\":0,\"phase6PaidGo\":false}\n2026-12-13T11:31:19.2290996Z {\"before\":{\"observedAtUtc\":\"2026-12-13T11:31:18.299359+00:00\",\"duePackets\":96,\"dueIndexes\":14,\"expiredHeads\":1,\"foreignDuePackets\":0,\"foreignDueIndexes\":0,\"claims\":13,\"dueOperationalMetadataPackets\":0,\"deletionStopUnresolved\":false},\"dueOperationalMetadataPackets\":0,\"deadlineDueObservedAtInitialRead\":true,\"providerCalls\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false,\"status\":\"PRIVATE_EXPIRY_DUE_AT_READBACK_CLEARED\",\"after\":{\"observedAtUtc\":\"2026-12-13T11:31:19.127838+00:00\",\"duePackets\":0,\"dueIndexes\":0,\"expiredHeads\":0,\"foreignDuePackets\":0,\"foreignDueIndexes\":0,\"claims\":13,\"dueOperationalMetadataPackets\":0,\"deletionStopUnresolved\":false},\"receipts\":[{\"runId\":\"P6-PRIVATE-SWEEP-3917dc3b-d8dd-41d5-a98e-9e5c0bf905ac\",\"observedAtUtc\":\"2026-12-13T11:31:18.591412+00:00\",\"packets\":96,\"indexRevisions\":15,\"earlierIndexRevisionsRetired\":1,\"claimsPreserved\":13,\"remainingDuePackets\":0,\"remainingExpiredHeads\":0,\"hardDueAtSweep\":110,\"commitAck\":true,\"independentAggregateReceiptVerified\":true}],\"deadlineDueObservedAtReadback\":false,\"deadlineDueObservedDuringSweep\":true,\"databaseWritesPossible\":true,\"reviewedMainSha\":\"2b0bfc93f010cb2ce7165c924be7af9688204b4d\"}\n2026-12-13T11:31:19.2973167Z ##[error]Process completed with exit code 2."
};

test("F015 W067/H067 T255: actual 52 primary, 96 private packets, 14 due index revisions clear; historic deadline remains failed",()=>{
 const f=uv019Dec13FullRecoveryIncident,now=Date.parse("2026-12-13T11:32:00Z");
 const verify=(log=f.log)=>verifyLatePrivateExpiryRecovery(f.run,f.jobs,log,f.run.head_sha,now);
 const out=verify();
 assert.equal(out.priorRunId,49101897398);
 assert.equal(out.cleanupReadbackVerified,true);
 assert.equal(out.deadlineIncidentPreserved,true);
 assert.equal(out.retentionDeadlineGuaranteed,false);
 const lines=f.log.split("\n"),parse=line=>JSON.parse(line.slice(line.indexOf("{")));
 const primary=parse(lines[0]),priv=parse(lines[2]);
 assert.equal(primary.receipts.reduce((n,x)=>n+x.originalsCleared,0),52);
 assert.equal(primary.before.hardDueOriginals,44);
 assert.equal(priv.receipts[0].packets,96);
 assert.equal(priv.receipts[0].indexRevisions-priv.receipts[0].earlierIndexRevisionsRetired,14);
 const changed=(i,mutate)=>{
  const copy=lines.slice(),row=parse(copy[i]);mutate(row);
  copy[i]=copy[i].slice(0,copy[i].indexOf("{"))+JSON.stringify(row);
  return copy.join("\n");
 };
 for(const mutate of [
  x=>x.receipts.pop(),
  x=>x.receipts[1].commitAck=false,
  x=>x.receipts[1].independentReadback=false,
  x=>x.receipts[1].earliestClearedHardDeadlineUtc=null,
  x=>x.after.liveOriginals=1,
  x=>x.after.deletionStopUnresolved=true,
  x=>x.deadlineEvidenceHold=false
 ])assert.throws(()=>verify(changed(0,mutate)),/HOLD_FULL_RETENTION_RECOVERY_/);
 for(const mutate of [
  x=>x.receipts[0].packets=95,
  x=>x.receipts[0].indexRevisions=14,
  x=>x.receipts[0].claimsPreserved=12,
  x=>x.receipts[0].hardDueAtSweep=109,
  x=>x.receipts[0].independentAggregateReceiptVerified=false,
  x=>x.after.duePackets=1,
  x=>x.after.deletionStopUnresolved=true,
  x=>x.deadlineDueObservedDuringSweep=false
 ])assert.throws(()=>verify(changed(2,mutate)),/HOLD_FULL_RETENTION_RECOVERY_/);
});
