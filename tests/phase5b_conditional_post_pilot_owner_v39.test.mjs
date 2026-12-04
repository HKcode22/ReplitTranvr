import test from "node:test";
import assert from "node:assert/strict";
import {deflateRawSync} from "node:zlib";
import {mkdtempSync,mkdirSync,readFileSync,readdirSync,rmSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {P6_PHASE5B_REVIEWED_POLICY_ANCHOR} from "../server/lib/disruption/phase6ReviewedRuntimeCode_v39.mjs";
import {readProspectivePilotScope,DAY8_R3_MAIN,DAY8_R3_T6,PILOT_WORKFLOW,PILOT_MANIFEST,PILOT_CALENDAR} from "../scripts/v39_phase5b_prospective_source_pilot_owner.mjs";
import {conditionalOwnerSha as sha,CONDITIONAL_OWNER_REPO,CONDITIONAL_OWNER_WORKFLOW,CONDITIONAL_COMMITMENT_VARIABLE,CONDITIONAL_APPROVAL_VARIABLE}
 from "../scripts/v39_phase5b_conditional_post_commission_owner.mjs";
import {runConditionalPostPilotOwner,CONDITIONAL_PAID_WORKFLOW,CONDITIONAL_PUBLICATION_CONFIRM,CONDITIONAL_PUBLICATION_STEPS,CONDITIONAL_EXECUTION_STEPS,
 readConditionalPilotSourceIntent,readConditionalPilotOwnerSettlements,validateDistinctR3PostGrant,projectConditionalPilotDerivedGroup,CONDITIONAL_PILOT_SETTLEMENT_ANCHOR_SQL,CONDITIONAL_PILOT_DERIVED_GROUP_SQL}
 from "../scripts/v39_phase5b_conditional_post_pilot_owner.mjs";
const HEAD="a".repeat(40),POLICY="b".repeat(64),ROOT="repos/"+CONDITIONAL_OWNER_REPO,SCOPE=readProspectivePilotScope("T-6h"),
 SOURCE_AT=Date.parse("2026-11-30T08:30:00.000Z"),PRE_AT=Date.parse("2026-11-30T10:15:00.000Z"),W=Date.parse("2026-11-30T18:00:00.000Z"),
 DIGESTS=[1,2,3,4].map(n=>String(n).repeat(64));
const iso=n=>new Date(n).toISOString();
function zip(value,file){
 const data=Buffer.from(JSON.stringify(value)+"\n"),name=Buffer.from(file),packed=deflateRawSync(data);let crc=0xffffffff;
 for(const b of data){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}crc=(crc^0xffffffff)>>>0;
 const local=Buffer.alloc(30),central=Buffer.alloc(46),end=Buffer.alloc(22);
 local.writeUInt32LE(0x04034b50);local.writeUInt16LE(20,4);local.writeUInt16LE(8,8);local.writeUInt32LE(crc,14);local.writeUInt32LE(packed.length,18);local.writeUInt32LE(data.length,22);local.writeUInt16LE(name.length,26);
 central.writeUInt32LE(0x02014b50);central.writeUInt16LE(20,6);central.writeUInt16LE(8,10);central.writeUInt32LE(crc,16);central.writeUInt32LE(packed.length,20);central.writeUInt32LE(data.length,24);central.writeUInt16LE(name.length,28);
 end.writeUInt32LE(0x06054b50);end.writeUInt16LE(1,8);end.writeUInt16LE(1,10);end.writeUInt32LE(46+name.length,12);end.writeUInt32LE(30+name.length+packed.length,16);
 return Buffer.concat([local,name,packed,central,name,end]);
}
function fixture({fault="",publicationMutation,executionMutation,offsets=[0,0,0,0],zeroIndices=[],failedSourceIndices=[],failedPaidIndices=[],failedPaidConclusion="failure",runDayIndex=5}={}){
 const SCOPE=readProspectivePilotScope("T-6h",undefined,runDayIndex),SOURCE_AT=Date.parse(SCOPE.prearmOpensUtc)+900000,
  PRE_AT=Date.parse(SCOPE.plannedDispatchUtc)+1800000,W=Date.parse(SCOPE.serviceStartUtc)+7200000;
 const dir=mkdtempSync(join(tmpdir(),"p5b-conditional-pilot-test-")),source=join(dir,"source"),post=join(dir,"post");mkdirSync(source,{mode:0o700});mkdirSync(post,{mode:0o700});
 const write=(path,value)=>writeFileSync(path,JSON.stringify(value),{mode:0o600});
 write(join(source,"day"+runDayIndex+"-T6h-first-window.json"),{schema:"v39.phase5b.prospective-source-pilot-intent.v1",reviewedMainSha:HEAD,scopeSha256:sha(JSON.stringify(SCOPE)),createdAtUtc:iso(SOURCE_AT),queryDigests:DIGESTS,dispatchAttempted:true,automaticRetry:false});
 for(const [i,q] of DIGESTS.entries())write(join(source,"ack-"+q+".json"),{schema:"v39.phase5b.prospective-source-pilot-ack.v1",queryDigest:q,runId:1001+i,reviewedMainSha:HEAD});
 const state={now:zeroIndices.length?Date.parse(SCOPE.serviceStartUtc)+2700000:PRE_AT,calls:[],publicationPosts:[],paidPosts:[],sleeps:[],completePaid:false,publicationPending:false};
 const repo={P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false",P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false",P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:HEAD,
  [CONDITIONAL_APPROVAL_VARIABLE]:"1",[CONDITIONAL_COMMITMENT_VARIABLE]:POLICY};
 const env={};for(const t of [repo,env])for(let i=0;Object.keys(t).length<37;i++)t["A_PADDING_"+String(i).padStart(3,"0")]="fixture";
 const runs=new Map();
 const metadata=(id,workflow,created,status="completed",title="")=>({id,head_sha:HEAD,head_branch:"main",path:".github/workflows/"+workflow,event:"workflow_dispatch",run_attempt:1,
  actor:{login:"HKcode22"},triggering_actor:{login:"HKcode22"},created_at:iso(created),status,conclusion:status==="completed"?"success":null,display_title:title});
 for(const [i,q] of DIGESTS.entries())runs.set(1001+i,{kind:"source",i,created:SOURCE_AT,workflow:PILOT_WORKFLOW,title:"P5 SOURCE "+q});
 const originalW=i=>W+offsets[i]*60000;
 const publication=(r,id)=>{
  const W=originalW(r.i);let value={schema:"v39.phase5b.conditional-post-publication-readback.v1",status:"CONDITIONAL_POST_PACKET_AND_DAY_APPEND_VERIFIED_NO_GO",repository:CONDITIONAL_OWNER_REPO,
   headSha:HEAD,runId:String(id),runAttempt:1,observedAtUtc:iso(r.created+1000),policyCommitmentSha256:POLICY,sourceQuerySha256:DIGESTS[r.i],runDayIndex,
   indexRevision:r.i+2,indexSha256:sha("index"+r.i),shardIndex:r.i+15,postPacketSha256:sha("post"+r.i),routingIntentSha256:sha("route"+r.i),
   childDispatchEarliestUtc:iso(W-900000),postDispatchEarliestUtc:iso(W-300000),postDispatchHardLatestUtc:iso(W-60000),assessmentWatermarkUtc:iso(W),providerCalls:0,paidReservations:0,phase6PaidGo:false};
  if(zeroIndices.includes(r.i))value={schema:value.schema,status:"CONDITIONAL_POST_PUBLICATION_CENSORED_NO_ELIGIBLE_GROUP",repository:CONDITIONAL_OWNER_REPO,
   headSha:HEAD,runId:String(id),runAttempt:1,observedAtUtc:iso(r.created+1000),policyCommitmentSha256:POLICY,sourceQuerySha256:DIGESTS[r.i],runDayIndex,
   indexRevision:2,indexSha256:sha("index"+r.i),signedCandidateCount:6,actualEligibleCount:0,postPacketsIssued:0,providerCalls:0,paidReservations:0,phase6PaidGo:false};
  publicationMutation?.(value);return value;
 };
 const execution=(r,id)=>{
  const x={schema:"v39.phase5b.conditional-post-execution-readback.v1",status:"CONDITIONAL_POST_ACTUAL_ORIGINAL_AND_DURABLE_TARGET_VERIFIED",repository:CONDITIONAL_OWNER_REPO,
   headSha:HEAD,runId:String(id),runAttempt:1,observedAtUtc:iso(state.now-1000),postPacketSha256:sha("post"+r.i),providerOriginalCommitted:true,reservedApiUnits:2,independentlyReadBack:true,
   sourceMappingPersisted:false,verifiedGroupCount:1,conditionalObserved:1,physicalObserved:0,actualPhysicalEventCertified:false,
   physicalFieldObservability:{schema:"v39.phase5b.same-original-physical-field-observability.v1",status:"REPORTED_FIELDS_UNVERIFIED_PHYSICAL_LABEL",originalPostDepartureRows:20,postGenericScheduledRows:20,
    postRevisedRows:1,postRunwayRows:2,matchedNativePostObservations:0,idlessReportedServiceObservations:1,retainedPrePostNotObserved:0,reportedGateBeforeRunwayObservations:0,reportedGateAfterRunwayObservations:0,
    actualGateOutNumericCandidates:0,physicalGateOutLabels:0,physicalRunwayLabels:0}};executionMutation?.(x);return x;
 };
 const actualMeta=(id,r)=>{
  const status=r.kind==="paid"&&!state.completePaid||r.kind==="publication"&&state.publicationPending?"in_progress":"completed";
  const m=metadata(id,r.workflow,r.created,status,r.title);
  if(fault==="sourceRerun"&&r.kind==="source")m.run_attempt=2;
  if((fault==="sourceFailed"||failedSourceIndices.includes(r.i))&&r.kind==="source")m.conclusion="failure";
  if(fault==="publicationFailed"&&r.kind==="publication")m.conclusion="failure";
  if(r.kind==="paid"&&status==="completed"&&failedPaidIndices.includes(r.i))m.conclusion=failedPaidConclusion;
  return m;
 };
 const gh=async(args,input)=>{
  state.calls.push(args);const method=args[2],path=args[3];
  if(method!=="GET"){
   assert.equal(method,"POST");assert.ok(path.endsWith("/dispatches"),"no variables, secrets or provider calls are allowed");const body=JSON.parse(input);
   assert.equal(body.ref,"main");assert.equal(body.return_run_details,true);let id,r;
   if(path.includes(CONDITIONAL_OWNER_WORKFLOW)){
    const x=body.inputs,i=DIGESTS.indexOf(x.source_query_sha256);assert.ok(i>=0);assert.deepEqual(x,{confirm:CONDITIONAL_PUBLICATION_CONFIRM,expected_main_sha:HEAD,run_day:String(runDayIndex),source_query_sha256:DIGESTS[i],pre_packet_sha256:""});
    assert.equal(JSON.parse(readFileSync(join(post,"conditional-post-publish-"+DIGESTS[i]+"-intent.json"))).dispatchAttempted,true);
    state.publicationPosts.push(x);id=2001+i;r={kind:"publication",i,workflow:CONDITIONAL_OWNER_WORKFLOW,created:state.now,title:"conditional publication"};state.now+=2000;
   }else{
    assert.ok(path.includes(CONDITIONAL_PAID_WORKFLOW));const x=body.inputs,i=DIGESTS.findIndex((_,i)=>sha("post"+i)===x.post_packet_sha256);assert.ok(i>=0);
    assert.equal(Object.keys(x).length,10);assert.equal(x.frozen_future_post_packet,"PRIVATE_STORED");assert.equal(x.private_transport,"stored-current");assert.equal(x.run_day,String(runDayIndex));assert.equal(x.confirm,"ONE_SIGNED_FUTURE_POST_V0083_MAX_2_UNITS_NO_RETRY");
    assert.ok(state.now>=originalW(i)-900000&&state.now<originalW(i)-60000);
    assert.equal(JSON.parse(readFileSync(join(post,"conditional-post-child-"+DIGESTS[i]+"-intent.json"))).dispatchAttempted,true);
    state.paidPosts.push(x);id=3001+i;r={kind:"paid",i,workflow:CONDITIONAL_PAID_WORKFLOW,created:state.now,title:"P5 POST "+x.post_packet_sha256};
   }
   runs.set(id,r);
   if(fault==="lostPublication"&&r.kind==="publication"||fault==="lostPaid"&&r.kind==="paid")throw Error("unknown ACK");
   if(fault==="emptyPaid"&&r.kind==="paid")return null;
   return {workflow_run_id:id,run_url:"https://api.github.com/"+ROOT+"/actions/runs/"+id,html_url:"https://github.com/"+CONDITIONAL_OWNER_REPO+"/actions/runs/"+id};
  }
  if(path==="user")return {login:"HKcode22"};
  if(path.endsWith("/git/ref/heads/main"))return {object:{sha:HEAD}};
  if(path.includes("/variables?")){const u=new URL("https://api.github.com/"+path),n=Number(u.searchParams.get("page")),table=path.includes("/environments/")?env:repo,rows=Object.entries(table).map(([name,value])=>({name,value}));assert.equal(u.searchParams.get("per_page"),"30");return {total_count:rows.length,variables:rows.slice((n-1)*30,n*30)};}
  if(path.includes("/runs?")){const workflow=path.split("/actions/workflows/")[1].split("/")[0],u=new URL("https://api.github.com/"+path),page=Number(u.searchParams.get("page"));assert.equal(u.searchParams.get("per_page"),"100");
   const rows=[...runs].filter(([,r])=>r.workflow===workflow&&!(fault==="laggingPublicationHistory"&&r.kind==="publication")).map(([id,r])=>actualMeta(id,r));return {total_count:rows.length,workflow_runs:rows.slice((page-1)*100,page*100)};}
  const runMatch=/\/actions\/runs\/(\d+)(.*)$/.exec(path);
  if(runMatch){const id=Number(runMatch[1]),r=runs.get(id);assert.ok(r,"only actual known IDs may be read");
   if(!runMatch[2])return actualMeta(id,r);
   const paid=r.kind==="paid",completed=paid?state.now:r.created+2000,steps=paid?CONDITIONAL_EXECUTION_STEPS:CONDITIONAL_PUBLICATION_STEPS;
   if(runMatch[2].startsWith("/jobs?"))return {total_count:1,jobs:[{id:id+10000,run_id:id,head_sha:HEAD,run_attempt:1,status:"completed",conclusion:"success",name:paid?"exact-signed-one-v0083-future-post":"publish-one-conditional-post",
    started_at:iso(r.created),completed_at:iso(completed),steps:steps.map((name,i)=>({name,number:i+1,status:"completed",conclusion:"success",started_at:iso(r.created),completed_at:iso(completed)}))}]};
   if(runMatch[2].startsWith("/artifacts?")){if(fault==="missingExecutionArtifact"&&paid)return {total_count:0,artifacts:[]};return {total_count:1,artifacts:[{id:id+20000,name:paid?"conditional-post-execution":"conditional-post-publication",expired:false,size_in_bytes:1024,
    created_at:iso(completed),expires_at:iso(r.created+3*86400000),workflow_run:{id,head_sha:HEAD,head_branch:"main"}}]};}
  }
  const artifact=/\/actions\/artifacts\/(\d+)\/zip$/.exec(path);
  if(artifact){const id=Number(artifact[1])-20000,r=runs.get(id);assert.ok(r);if(fault==="slowPublicationRead"&&state.now>=W-900000)state.now+=20000;return zip(r.kind==="paid"?execution(r,id):publication(r,id),r.kind==="paid"?"conditional-post-execution.json":"conditional-post-publication.json");}
  throw Error("unexpected fixture path "+path);
 };
 return {dir,source,post,state,repo,env,runs,scope:SCOPE,times:{SOURCE_AT,PRE_AT,W},run:(mode,extra={})=>runConditionalPostPilotOwner(mode,HEAD,source,post,{gh,runDayIndex,now:()=>state.now,sleep:async ms=>{assert.equal(ms,5000);state.sleeps.push(ms);state.now+=ms;},...extra}),close:()=>rmSync(dir,{recursive:true,force:true})};
}
test("readonly inspection without publications neither invents nor dispatches a POST",async()=>{
 const f=fixture();try{const r=await f.run("INSPECT_ORIGINAL_POSTS");assert.equal(r.publicationCount,0);assert.equal(r.dueUnsubmittedCount,0);assert.equal(r.allTerminal,false);assert.equal(f.state.publicationPosts.length,0);assert.equal(f.state.paidPosts.length,0);assert.deepEqual(readdirSync(f.post),[]);}finally{f.close();}
});
test("publish exact four T6 groups, preserve T90, and dispatch only currently due original children without serial waiting",async()=>{
 const f=fixture({offsets:[0,0,60,60]});try{
  const pub=await f.run("PUBLISH_ORIGINAL_T6_GROUPS");assert.equal(pub.status,"CONDITIONAL_ORIGINAL_T6_POST_PUBLICATIONS_VERIFIED_NO_PAID_GO");assert.equal(pub.publicationCount,4);assert.equal(f.state.publicationPosts.length,4);assert.equal(f.state.paidPosts.length,0);
  f.state.now=W-900001;let r=await f.run("INSPECT_ORIGINAL_POSTS");assert.equal(r.dueUnsubmittedCount,0);assert.equal(r.nextEligibleAtUtc,iso(W-900000));
  f.state.now=W-900000;r=await f.run("INSPECT_ORIGINAL_POSTS");assert.equal(r.dueUnsubmittedCount,2);assert.equal(r.newDispatchesNeeded,true);assert.equal(f.state.paidPosts.length,0);
  r=await f.run("DISPATCH_AND_OBSERVE_ORIGINAL_POSTS");assert.equal(r.workflowDispatches,2);assert.equal(r.acknowledgedChildren,2);assert.equal(r.verifiedConditionalGroups,0);assert.equal(f.state.paidPosts.length,2);assert.equal(f.state.now,W-900000);
  r=await f.run("INSPECT_ORIGINAL_POSTS");assert.equal(r.workflowDispatches,0);assert.equal(r.newDispatchesNeeded,false);assert.equal(r.acknowledgedChildren,2);assert.equal(r.nextEligibleAtUtc,iso(W+3600000-900000));
  f.state.now=W+3600000-900000;r=await f.run("DISPATCH_AND_OBSERVE_ORIGINAL_POSTS");assert.equal(r.workflowDispatches,2);assert.equal(f.state.paidPosts.length,4);assert.equal(r.acknowledgedChildren,4);
  f.state.completePaid=true;f.state.now=W+3600000+5000;r=await f.run("INSPECT_ORIGINAL_POSTS");assert.equal(r.status,"CONDITIONAL_POST_PILOT_TERMINAL_EXECUTIONS_OBSERVED");assert.equal(r.allTerminal,true);assert.equal(r.verifiedConditionalGroups,4);assert.equal(r.actualDurableConditionalEvidenceVerified,true);assert.equal(r.actualPhysicalEventCertified,false);
  assert.equal(r.physicalFieldObservability.originalPostDepartureRows,80);assert.equal(r.physicalFieldObservability.physicalGateOutLabels,0);
  for(const q of DIGESTS)assert.equal(JSON.stringify(r).includes(q),false,"source identifiers never appear in public summary");
  assert.equal(f.state.paidPosts.length,4);assert.equal(f.state.publicationPosts.length,4);
 }finally{f.close();}
});
test("known publication and actual conditional completion remain observable after original raw expiry",async()=>{
 const f=fixture();try{await f.run("PUBLISH_ORIGINAL_T6_GROUPS");f.state.now=W-900000;await f.run("DISPATCH_AND_OBSERVE_ORIGINAL_POSTS");f.state.completePaid=true;f.state.now=PRE_AT+30*3600000;
  const r=await f.run("INSPECT_ORIGINAL_POSTS");assert.equal(r.allTerminal,true);assert.equal(r.verifiedConditionalGroups,4);assert.equal(r.workflowDispatches,0);assert.equal(f.state.paidPosts.length,4);assert.equal(f.state.calls.some(a=>a[3].includes("database")),false);
 }finally{f.close();}
});
test("publication yields before original T90 prearm, then resumes known ACK without a new publication",async()=>{
 const f=fixture();try{f.state.now=Date.parse("2026-11-30T12:39:58.000Z");f.state.publicationPending=true;const r=await f.run("PUBLISH_ORIGINAL_T6_GROUPS");
  assert.equal(r.publicationCount,0);assert.equal(f.state.publicationPosts.length,1);assert.ok(f.state.now<=Date.parse("2026-11-30T12:40:03.000Z"));
  f.state.now=Date.parse("2026-11-30T16:30:00.000Z");f.state.publicationPending=false;const resumed=await f.run("PUBLISH_ORIGINAL_T6_GROUPS");assert.equal(resumed.publicationCount,4);assert.equal(f.state.publicationPosts.length,4);
 }finally{f.close();}
});
test("pending publication passes never wait and later passes submit only remaining original scopes",async()=>{
 const f=fixture();try{f.state.now=Date.parse("2026-11-30T16:45:00.000Z");f.state.publicationPending=true;
  const start=f.state.now,r=await f.run("PUBLISH_ORIGINAL_T6_GROUPS");assert.equal(r.publicationCount,0);assert.equal(r.pendingPublicationCount,4);assert.equal(f.state.publicationPosts.length,1);assert.equal(f.state.now-start,2000);assert.deepEqual(f.state.sleeps,[]);
  f.state.now+=13*60000;const pending=await f.run("PUBLISH_ORIGINAL_T6_GROUPS");assert.equal(pending.publicationCount,0);assert.equal(f.state.publicationPosts.length,1);assert.deepEqual(f.state.sleeps,[]);
  f.state.publicationPending=false;const final=await f.run("PUBLISH_ORIGINAL_T6_GROUPS");assert.equal(final.publicationCount,4);assert.equal(f.state.publicationPosts.length,4);assert.deepEqual(f.state.sleeps,[]);assert.equal(f.state.paidPosts.length,0);
 }finally{f.close();}
});
test("directly observed pending publication prevents overlapping day appends when workflow history lags",async()=>{
 const f=fixture({fault:"laggingPublicationHistory"});try{f.state.now=Date.parse("2026-11-30T16:45:00.000Z");f.state.publicationPending=true;
  const r=await f.run("PUBLISH_ORIGINAL_T6_GROUPS");assert.equal(r.pendingPublicationCount,4);assert.equal(f.state.publicationPosts.length,1);assert.equal(f.state.paidPosts.length,0);assert.deepEqual(f.state.sleeps,[]);
  await f.run("PUBLISH_ORIGINAL_T6_GROUPS");assert.equal(f.state.publicationPosts.length,1);
 }finally{f.close();}
});
test("known publication ACK without a cached receipt is inspected read-only, not treated as absent",async()=>{
 const f=fixture();try{await f.run("PUBLISH_ORIGINAL_T6_GROUPS");for(const q of DIGESTS)rmSync(join(f.post,"conditional-post-publish-"+q+"-receipt.json"));const before=readdirSync(f.post);
  const r=await f.run("INSPECT_ORIGINAL_POSTS");assert.equal(r.publicationCount,4);assert.deepEqual(readdirSync(f.post),before);assert.equal(f.state.publicationPosts.length,4);assert.equal(f.state.paidPosts.length,0);
 }finally{f.close();}
});
for(const fault of ["sourceRerun","publicationFailed","lostPublication"])
 test(fault+" cannot authorize a paid child or replay publication",async()=>{const f=fixture({fault});try{await assert.rejects(f.run("PUBLISH_ORIGINAL_T6_GROUPS"),/HOLD_/);const n=f.state.publicationPosts.length;await assert.rejects(f.run("PUBLISH_ORIGINAL_T6_GROUPS"),/HOLD_/);assert.equal(f.state.publicationPosts.length,n);assert.equal(f.state.paidPosts.length,0);}finally{f.close();}});
for(const fault of ["lostPaid","emptyPaid"])
 test(fault+" preserves original paid intent and every restart is a no-replay hold",async()=>{const f=fixture({fault});try{await f.run("PUBLISH_ORIGINAL_T6_GROUPS");f.state.now=W-900000;await assert.rejects(f.run("DISPATCH_AND_OBSERVE_ORIGINAL_POSTS"),/HOLD_/);assert.equal(f.state.paidPosts.length,1);await assert.rejects(f.run("INSPECT_ORIGINAL_POSTS"),/ACK_UNKNOWN/);assert.equal(f.state.paidPosts.length,1);}finally{f.close();}});
for(const [name,mutate] of [["moved W",x=>{x.assessmentWatermarkUtc=iso(W+1000);}],["paid window",x=>{x.postDispatchHardLatestUtc=iso(W);}],["changed query",x=>{x.sourceQuerySha256="f".repeat(64);}],["changed policy",x=>{x.policyCommitmentSha256="f".repeat(64);}],["extra key",x=>{x.extra=true;}],["paid reservation",x=>{x.paidReservations=1;}]])
 test("publication "+name+" is rejected before any paid request",async()=>{const f=fixture({publicationMutation:mutate});try{await assert.rejects(f.run("PUBLISH_ORIGINAL_T6_GROUPS"),/HOLD_/);assert.equal(f.state.paidPosts.length,0);}finally{f.close();}});
for(const [name,mutate] of [["uncommitted original",x=>{x.providerOriginalCommitted=false;}],["no independent readback",x=>{x.independentlyReadBack=false;}],["physical label",x=>{x.physicalObserved=1;}],["wrong POST packet",x=>{x.postPacketSha256="f".repeat(64);}],["extra charge",x=>{x.reservedApiUnits=4;}],["wrong group count",x=>{x.verifiedGroupCount=2;}]])
 test("green child with "+name+" cannot claim actual conditional evidence",async()=>{const f=fixture({executionMutation:mutate});try{await f.run("PUBLISH_ORIGINAL_T6_GROUPS");f.state.now=W-900000;await f.run("DISPATCH_AND_OBSERVE_ORIGINAL_POSTS");f.state.now=W+5000;f.state.completePaid=true;await assert.rejects(f.run("INSPECT_ORIGINAL_POSTS"),/HOLD_/);assert.equal(f.state.paidPosts.length,4);}finally{f.close();}});
test("reported provider fields cannot become certified physical labels in the execution receipt",async()=>{
 const f=fixture({executionMutation:x=>{x.physicalFieldObservability.physicalRunwayLabels=1;}});try{await f.run("PUBLISH_ORIGINAL_T6_GROUPS");f.state.now=W-900000;await f.run("DISPATCH_AND_OBSERVE_ORIGINAL_POSTS");f.state.now=W+5000;f.state.completePaid=true;await assert.rejects(f.run("INSPECT_ORIGINAL_POSTS"),/REPORTED_FIELD_OBSERVABILITY/);}finally{f.close();}
});
// I165/T162: original-body fields and native PRE matches have distinct
// denominators; absent historical denominator evidence is unknown, not zero.
function physicalV2(x){Object.assign(x.physicalFieldObservability,{
 schema:"v39.phase5b.same-original-physical-field-observability.v2",
 preMatchScope:"RETAINED_NATIVE_OPERATING_LEG_PRE_ONLY_EXCLUDES_CONDITIONAL_PRE",retainedNativePreHorizonObservations:1,
 conditionalPreCoverageAssessed:false,fullStudyDenominatorCertified:false});}
async function completePhysicalOriginals(f){
 await f.run("PUBLISH_ORIGINAL_T6_GROUPS");f.state.now=f.times.W-900000;
 await f.run("DISPATCH_AND_OBSERVE_ORIGINAL_POSTS");f.state.completePaid=true;f.state.now=f.times.W+60000;
}
test("T162 legacy receipts remain readable without claiming an absent denominator or conditional coverage",async()=>{
 const f=fixture();try{await completePhysicalOriginals(f);const start=f.state.calls.length,r=await f.run("INSPECT_ORIGINAL_POSTS"),o=r.physicalFieldObservability;
  assert.equal(r.verifiedConditionalGroups,4);assert.equal(o.schema,"v39.phase5b.same-original-physical-field-observability-summary.v1");
  assert.equal(o.originalPostDepartureRows,80);assert.equal(o.idlessReportedServiceObservations,4);
  assert.equal(o.verifiedExecutionReceipts,4);assert.equal(o.receiptsWithNativePreDenominator,0);assert.equal(o.retainedNativePreHorizonObservations,null);
  assert.equal(o.preMatchScope,"NOT_ESTABLISHED_FOR_ALL_VERIFIED_EXECUTION_RECEIPTS");assert.equal(o.conditionalPreCoverageAssessed,false);assert.equal(o.fullStudyDenominatorCertified,false);
  assert.equal(r.actualPhysicalEventCertified,false);assert.equal(o.physicalGateOutLabels,0);assert.equal(o.physicalRunwayLabels,0);
  assert.ok(f.state.calls.slice(start).every(a=>a[2]==="GET"));assert.equal(f.state.paidPosts.length,4);
 }finally{f.close();}
});
test("T162 v2 native denominator survives artifact inspection and independent readback without a physical claim",async()=>{
 const f=fixture({executionMutation:physicalV2,runDayIndex:8});try{await completePhysicalOriginals(f);const start=f.state.calls.length;
  const r=await f.run("INSPECT_ORIGINAL_POSTS"),o=r.physicalFieldObservability;
  assert.equal(o.verifiedExecutionReceipts,4);assert.equal(o.receiptsWithNativePreDenominator,4);assert.equal(o.retainedNativePreHorizonObservations,4);
  assert.equal(o.preMatchScope,"RETAINED_NATIVE_OPERATING_LEG_PRE_ONLY_EXCLUDES_CONDITIONAL_PRE");assert.equal(o.conditionalPreCoverageAssessed,false);
  const read=await f.run("READBACK_ORIGINAL_SETTLEMENTS",{readOwnerSettlements:async()=>({actualDurableConditionalEvidenceVerified:false,independentlyVerifiedGroups:0})});
  assert.deepEqual(read.physicalFieldObservability,o);assert.equal(read.actualDurableConditionalEvidenceVerified,false);assert.equal(read.actualPhysicalEventCertified,false);
  assert.ok(f.state.calls.slice(start).every(a=>a[2]==="GET"));assert.equal(f.state.paidPosts.length,4);assert.equal(f.state.publicationPosts.length,4);
 }finally{f.close();}
});
test("T162 present global fields with native PRE denominator zero never imply conditional cohort coverage",async()=>{
 const f=fixture({executionMutation:x=>{physicalV2(x);x.physicalFieldObservability.retainedNativePreHorizonObservations=0;x.physicalFieldObservability.idlessReportedServiceObservations=0;}});
 try{await completePhysicalOriginals(f);const r=await f.run("INSPECT_ORIGINAL_POSTS"),o=r.physicalFieldObservability;
  assert.equal(r.verifiedConditionalGroups,4);assert.equal(o.originalPostDepartureRows,80);assert.equal(o.postRevisedRows,4);assert.equal(o.postRunwayRows,8);
  assert.equal(o.receiptsWithNativePreDenominator,4);assert.equal(o.retainedNativePreHorizonObservations,0);assert.equal(o.matchedNativePostObservations,0);assert.equal(o.idlessReportedServiceObservations,0);
  assert.equal(o.preMatchScope,"RETAINED_NATIVE_OPERATING_LEG_PRE_ONLY_EXCLUDES_CONDITIONAL_PRE");assert.equal(o.conditionalPreCoverageAssessed,false);assert.equal(o.fullStudyDenominatorCertified,false);
  assert.equal(o.actualGateOutNumericCandidates,0);assert.equal(o.physicalGateOutLabels,0);assert.equal(o.physicalRunwayLabels,0);assert.equal(f.state.paidPosts.length,4);
 }finally{f.close();}
});
test("T162 a mixed legacy/v2 set cannot present the known subset as the full native denominator",async()=>{
 const f=fixture({executionMutation:x=>{if(Number(x.runId)%2)physicalV2(x);}});try{await completePhysicalOriginals(f);const r=await f.run("INSPECT_ORIGINAL_POSTS"),o=r.physicalFieldObservability;
  assert.equal(o.verifiedExecutionReceipts,4);assert.equal(o.receiptsWithNativePreDenominator,2);assert.equal(o.retainedNativePreHorizonObservations,null);
  assert.equal(o.preMatchScope,"NOT_ESTABLISHED_FOR_ALL_VERIFIED_EXECUTION_RECEIPTS");assert.equal(o.conditionalPreCoverageAssessed,false);assert.equal(o.originalPostDepartureRows,80);
  assert.equal(r.actualPhysicalEventCertified,false);assert.equal(f.state.paidPosts.length,4);
 }finally{f.close();}
});
test("T162 no verified execution is unknown native coverage, not a measured zero",async()=>{
 const f=fixture();try{const o=(await f.run("INSPECT_ORIGINAL_POSTS")).physicalFieldObservability;
  assert.equal(o.verifiedExecutionReceipts,0);assert.equal(o.receiptsWithNativePreDenominator,0);assert.equal(o.retainedNativePreHorizonObservations,null);
  assert.equal(o.preMatchScope,"NOT_ESTABLISHED_FOR_ALL_VERIFIED_EXECUTION_RECEIPTS");assert.equal(o.conditionalPreCoverageAssessed,false);assert.equal(f.state.paidPosts.length,0);
 }finally{f.close();}
});
for(const [name,mutate] of [["missing denominator",o=>{delete o.retainedNativePreHorizonObservations;}],
 ["invented conditional scope",o=>{o.preMatchScope="ALL_PRE_INCLUDING_CONDITIONAL";}],["conditional coverage claim",o=>{o.conditionalPreCoverageAssessed=true;}],
 ["full study denominator claim",o=>{o.fullStudyDenominatorCertified=true;}],["matches exceed denominator",o=>{o.retainedNativePreHorizonObservations=0;}],
 ["negative denominator",o=>{o.retainedNativePreHorizonObservations=-1;}],["unsafe denominator",o=>{o.retainedNativePreHorizonObservations=Number.MAX_SAFE_INTEGER+1;}],
 ["unknown schema",o=>{o.schema="v39.phase5b.same-original-physical-field-observability.v3";}],["extra evidence",o=>{o.extra=true;}],
 ["new fields masquerading as legacy",o=>{o.schema="v39.phase5b.same-original-physical-field-observability.v1";}]])
 test("T162 strict physical receipt rejects "+name+" without further paid dispatch",async()=>{
  const f=fixture({executionMutation:x=>{physicalV2(x);mutate(x.physicalFieldObservability);}});try{await completePhysicalOriginals(f);
   await assert.rejects(f.run("INSPECT_ORIGINAL_POSTS"),/SAME_ORIGINAL_(REPORTED_FIELD_OBSERVABILITY|NATIVE_PRE_DENOMINATOR)/);assert.equal(f.state.paidPosts.length,4);
  }finally{f.close();}
 });
test("green child without actual execution artifact is not scientific proof",async()=>{
 const f=fixture({fault:"missingExecutionArtifact"});try{await f.run("PUBLISH_ORIGINAL_T6_GROUPS");f.state.now=W-900000;await f.run("DISPATCH_AND_OBSERVE_ORIGINAL_POSTS");f.state.completePaid=true;f.state.now=W+5000;await assert.rejects(f.run("INSPECT_ORIGINAL_POSTS"),/ARTIFACT_SET/);}finally{f.close();}
});
test("slow readonly preflight cannot carry a stale account audit into any new paid dispatch",async()=>{
 const f=fixture({fault:"slowPublicationRead"});try{await f.run("PUBLISH_ORIGINAL_T6_GROUPS");f.state.now=W-900000;const r=await f.run("DISPATCH_AND_OBSERVE_ORIGINAL_POSTS");assert.equal(r.workflowDispatches,0);assert.equal(r.dueUnsubmittedCount,4);assert.equal(f.state.paidPosts.length,0);}finally{f.close();}
});
test("missed original window and changed saved publication never manufacture a replacement",async()=>{
 const f=fixture();try{await f.run("PUBLISH_ORIGINAL_T6_GROUPS");f.state.now=W;const r=await f.run("DISPATCH_AND_OBSERVE_ORIGINAL_POSTS");assert.equal(r.status,"CONDITIONAL_POST_PILOT_TERMINAL_WITH_MISSED_WINDOWS_NO_BACKFILL");assert.equal(r.missedOriginalPostCount,4);assert.equal(r.allTerminal,true);assert.equal(r.terminalChildren,0);assert.equal(r.actualDurableConditionalEvidenceVerified,false);assert.equal(f.state.paidPosts.length,0);}finally{f.close();}
 const g=fixture();try{await g.run("PUBLISH_ORIGINAL_T6_GROUPS");const p=join(g.post,"conditional-post-publish-"+DIGESTS[0]+"-receipt.json"),v=JSON.parse(readFileSync(p));writeFileSync(p,JSON.stringify({...v,postPacketSha256:"e".repeat(64)}));await assert.rejects(g.run("INSPECT_ORIGINAL_POSTS"),/RECEIPT_CHANGED/);assert.equal(g.state.paidPosts.length,0);}finally{g.close();}
});
test("partial real yield accounts for failed SOURCE and authenticated zeroeligible while settling remaining exact groups",async()=>{
 const f=fixture({failedSourceIndices:[1],zeroIndices:[2]});try{
  const p=await f.run("PUBLISH_ORIGINAL_T6_GROUPS");assert.equal(p.publicationCount,2);assert.equal(p.sourceSkippedCount,1);assert.equal(p.noEligibleGroupCount,1);assert.equal(f.state.publicationPosts.length,3);
  f.state.now=W-900000;const due=await f.run("INSPECT_ORIGINAL_POSTS");assert.equal(due.dueUnsubmittedCount,2);await f.run("DISPATCH_AND_OBSERVE_ORIGINAL_POSTS");assert.equal(f.state.paidPosts.length,2);
  f.state.completePaid=true;f.state.now=W+5000;const r=await f.run("INSPECT_ORIGINAL_POSTS");assert.equal(r.allTerminal,true);assert.equal(r.verifiedConditionalGroups,2);assert.equal(r.sourceSkippedCount,1);assert.equal(r.noEligibleGroupCount,1);assert.equal(r.actualDurableConditionalEvidenceVerified,true);
  assert.equal(f.state.publicationPosts.length,3);assert.equal(f.state.paidPosts.length,2);
 }finally{f.close();}
});
test("four terminal failed SOURCE attempts never become POST requests or observed science",async()=>{
 const f=fixture({fault:"sourceFailed"});try{const p=await f.run("PUBLISH_ORIGINAL_T6_GROUPS");assert.equal(p.sourceSkippedCount,4);assert.equal(p.publicationCount,0);assert.equal(f.state.publicationPosts.length,0);
  const r=await f.run("INSPECT_ORIGINAL_POSTS");assert.equal(r.allTerminal,true);assert.equal(r.verifiedConditionalGroups,0);assert.equal(r.actualDurableConditionalEvidenceVerified,false);assert.equal(f.state.paidPosts.length,0);
 }finally{f.close();}
});
test("four authenticated zeroeligible pages complete accounting with no paid POST and no positive evidence",async()=>{
 const f=fixture({zeroIndices:[0,1,2,3]});try{await f.run("PUBLISH_ORIGINAL_T6_GROUPS");const r=await f.run("INSPECT_ORIGINAL_POSTS");assert.equal(r.noEligibleGroupCount,4);assert.equal(r.publicationCount,0);assert.equal(r.allTerminal,true);assert.equal(r.actualDurableConditionalEvidenceVerified,false);assert.equal(f.state.paidPosts.length,0);assert.equal(f.state.publicationPosts.length,4);
 }finally{f.close();}
});
test("an early empty eligible set cannot censor later original T6 PRE work",async()=>{
 const f=fixture({zeroIndices:[0,1,2,3]});try{f.state.now=PRE_AT;await assert.rejects(f.run("PUBLISH_ORIGINAL_T6_GROUPS"),/ZERO_ELIGIBLE_ACTUAL_CLOCK/);assert.equal(f.state.paidPosts.length,0);assert.equal(f.state.publicationPosts.length,1);
  await assert.rejects(f.run("INSPECT_ORIGINAL_POSTS"),/ZERO_ELIGIBLE_ACTUAL_CLOCK/);assert.equal(f.state.publicationPosts.length,1);
 }finally{f.close();}
});
test("a POST outside the exact first-query four-hour frame cannot borrow the larger cohort window",async()=>{
 const f=fixture({offsets:[240,240,240,240]});try{await assert.rejects(f.run("PUBLISH_ORIGINAL_T6_GROUPS"),/ORIGINAL_CONDITIONAL_POST_CLOCKS/);assert.equal(f.state.paidPosts.length,0);}finally{f.close();}
});
for(const [name,mutate] of [["nonzero eligibility",x=>{x.actualEligibleCount=1;}],["hidden paid route",x=>{x.postPacketSha256=sha("hidden");}],["fabricated empty count",x=>{x.signedCandidateCount=-1;}]])
 test("zeroeligible artifact with "+name+" is never a censored success",async()=>{const f=fixture({zeroIndices:[0,1,2,3],publicationMutation:mutate});try{await assert.rejects(f.run("PUBLISH_ORIGINAL_T6_GROUPS"),/ZERO_ELIGIBLE/);assert.equal(f.state.paidPosts.length,0);}finally{f.close();}});

test("T154 exact final owner readback is GET-only, preserves journals, and does not substitute four green artifacts for durable bytes",async()=>{
 const f=fixture();try{
  await f.run("PUBLISH_ORIGINAL_T6_GROUPS");f.state.now=W-900000;await f.run("DISPATCH_AND_OBSERVE_ORIGINAL_POSTS");f.state.completePaid=true;f.state.now=W+60000;
  const before=Object.fromEntries(readdirSync(f.post).map(n=>[n,readFileSync(join(f.post,n)).toString("hex")])),start=f.state.calls.length;
  // Historical readback remains available if public activation is later off.
  delete f.repo[CONDITIONAL_APPROVAL_VARIABLE];delete f.repo[CONDITIONAL_COMMITMENT_VARIABLE];let reads=0;
  const r=await f.run("READBACK_ORIGINAL_SETTLEMENTS",{readOwnerSettlements:async input=>{
   reads++;assert.equal(input.head,HEAD);assert.deepEqual(input.scope,SCOPE);assert.equal(input.operations.length,4);
   assert.deepEqual(input.operations.map(o=>o.sourceRunId),[1001,1002,1003,1004]);assert.deepEqual(input.operations.map(o=>o.childRunId),[3001,3002,3003,3004]);
   assert.ok(input.operations.every(o=>o.executionVerified));return {actualDurableConditionalEvidenceVerified:false,independentlyVerifiedGroups:0};
  }});
  assert.equal(reads,1);assert.equal(r.status,"READONLY_ACTUAL_ORIGINAL_POST_SETTLEMENTS");assert.equal(r.independentOwnerReadback,true);
  assert.equal(r.verifiedConditionalGroups,4);assert.equal(r.actualDurableConditionalEvidenceVerified,false);assert.equal(r.actualPhysicalEventCertified,false);
  assert.equal(r.workflowDispatches,0);assert.ok(f.state.calls.slice(start).every(a=>a[2]==="GET"));assert.deepEqual(f.state.sleeps,[]);
  assert.deepEqual(Object.fromEntries(readdirSync(f.post).map(n=>[n,readFileSync(join(f.post,n)).toString("hex")])),before);
  await assert.rejects(f.run("DISPATCH_AND_OBSERVE_ORIGINAL_POSTS"),/EXACT_CONDITIONAL_COMMISSION_REQUIRED/);
 }finally{f.close();}
});
test("T154 missed original POST admission can be audited without admitting or backfilling it",async()=>{
 const f=fixture();try{await f.run("PUBLISH_ORIGINAL_T6_GROUPS");f.state.now=W+60000;
  const r=await f.run("READBACK_ORIGINAL_SETTLEMENTS",{readOwnerSettlements:async x=>{
   assert.equal(x.operations.length,4);assert.ok(x.operations.every(o=>o.childRunId===null&&!o.executionVerified));return {actualDurableConditionalEvidenceVerified:false};
  }});assert.equal(r.workflowDispatches,0);assert.equal(r.allTerminal,true);assert.equal(r.missedOriginalPostCount,4);assert.equal(r.terminalChildren,0);assert.equal(f.state.paidPosts.length,0);
 }finally{f.close();}
});
test("T154 no missing owner-readback directory is created",async()=>{
 const f=fixture();try{rmSync(f.post,{recursive:true});await assert.rejects(f.run("READBACK_ORIGINAL_SETTLEMENTS",{readOwnerSettlements:async()=>assert.fail("DB must remain unopened")}),/PRIVATE_DIRECTORY/);
  assert.equal(readdirSync(f.dir).includes("post"),false);assert.deepEqual(f.state.calls,[]);
 }finally{f.close();}
});

const GROUP="00000000-0000-4000-8000-000000000001",EXPIRY="2031-01-01T00:00:00.000Z",P7_POLICY=sha("conditional policy"),DICT=sha("approved dictionary");
const canonical=x=>x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(canonical).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canonical(x[k])).join(",")+"}";
function derivedFixture({day=5,W:watermark=W}={}){
 const fragments=["T-24h","T-6h","T-90m"].map((horizon,i)=>({releaseRowId:"00000000-0000-4000-8000-00000000000"+(i+2),horizon,cohortBucket:day-1,split:"train",featureBuckets:{status_bin:1},labelBuckets:{delay_bin:null},missingness:{status_bin:false,delay_bin:true},qualityFlags:0,censoring:"not_due"}));
 const packet=(id,rows)=>({schema:"v39.phase6.phase7-derived-release-packet.v1",packetId:id,contractVersion:"v01",featureDictionarySha256:DICT,rows});
 const p=packet(GROUP,fragments.map(r=>({...r,censoring:"censored",qualityFlags:0x10000000}))),packetSha=sha(canonical(p));
 const bundle={schema:"v39.phase7.conditional-schedule-derived-bundle.v1",packet:p,
  paired:{schema:"v39.phase7.paired-derived-association-reviewed.v1",packetSha256:packetSha,reviewEvidenceSha256:sha("paired"),groups:[{groupId:GROUP,split:"train",rows:fragments.map(r=>({horizon:r.horizon,releaseRowId:r.releaseRowId}))}],sourceMappingPersisted:false,approvedForUse:true},
  conditional:{schema:"v39.phase7.conditional-schedule-target.v1",policySha256:P7_POLICY,derivedPacketSha256:packetSha,targetName:"provider_schedule_revision_abs_ge_15_min",primaryHorizon:"T-6h",assessment:"FIRST_T_PLUS_2H",physicalGateOutCertified:false,rows:[{releaseRowId:fragments[1].releaseRowId,value:0,censoring:"observed"}]}};
 const bytes=Buffer.from(canonical(bundle));
 const rows=fragments.map(r=>{const pre=Buffer.from(canonical(packet(r.releaseRowId,[r])));return {group_id:GROUP,row_id:r.releaseRowId,horizon:r.horizon,cohort_bucket:day-1,split:"train",contract_sha256:sha("contract"),profile_sha256:sha("profile"),research_expiry_utc:new Date(EXPIRY),packet_sha256:sha(pre),packet_bytes:pre,contract_version:"v01",feature_dictionary_sha256:DICT,policy_research_expiry_utc:new Date(EXPIRY),feature_bucket_limits:{status_bin:6},label_bucket_limits:{delay_bin:3},bundle_id:GROUP,bundle_sha256:sha(bytes),approval_sha256:sha("approval"),row_count:3,bundle_expiry_utc:new Date(EXPIRY),bundle_created_at_utc:new Date(watermark+1000),bundle_bytes:bytes};});
 return {rows,bundle};
}
test("T154 exact Day5 group bytes preserve censored physical labels and distinguish conditional value zero from absent evidence",()=>{
 const {rows}=derivedFixture(),r=projectConditionalPilotDerivedGroup(rows,{observedAtUtc:iso(W+60000),policySha256:P7_POLICY});
 assert.equal(r.durableConditionalBundleVerified,true);assert.equal(r.conditionalObserved,1);assert.equal(r.physicalObserved,0);assert.equal(r.retainedPreRows,3);
 assert.equal(r.bodyHashesVerified,true);assert.equal(r.researchExpiryUtc,EXPIRY);assert.equal(JSON.stringify(r).includes(GROUP),false);
});
for(const [name,change] of [
 ["different day",r=>{r[0].cohort_bucket=3;}],
 ["different group",r=>{r[1].group_id="00000000-0000-4000-8000-000000000009";}],
 ["missing T24",r=>{r.splice(0,1);for(const x of r)x.row_count=2;}],
 ["fragment hash mismatch",r=>{r[0].packet_sha256=sha("wrong");}],
 ["bundle hash mismatch",r=>{r[0].bundle_sha256=sha("wrong");}],
 ["retention change",r=>{r[0].bundle_expiry_utc=new Date("2032-01-01T00:00:00.000Z");}],
 ["missing approval",r=>{r[0].approval_sha256=null;}],
 ["fabricated physical label",r=>{const b=JSON.parse(r[0].bundle_bytes);b.packet.rows[1].labelBuckets.delay_bin=2;const bytes=Buffer.from(canonical(b));for(const x of r){x.bundle_bytes=bytes;x.bundle_sha256=sha(bytes);}}],
 ["unrelated retained features",r=>{const b=JSON.parse(r[0].bundle_bytes);b.packet.rows[1].featureBuckets.status_bin=3;const bytes=Buffer.from(canonical(b));for(const x of r){x.bundle_bytes=bytes;x.bundle_sha256=sha(bytes);}}],
 ["persisted source mapping",r=>{const b=JSON.parse(r[0].bundle_bytes);b.paired.sourceMappingPersisted=true;const bytes=Buffer.from(canonical(b));for(const x of r){x.bundle_bytes=bytes;x.bundle_sha256=sha(bytes);}}],
])test("T154 owner bundle evidence rejects "+name,()=>{const {rows}=derivedFixture();change(rows);assert.throws(()=>projectConditionalPilotDerivedGroup(rows,{observedAtUtc:iso(W+60000),policySha256:P7_POLICY}),/HOLD_P5B_CONDITIONAL_POST_OWNER_SETTLEMENT_/);});

function ownerDatabaseFixture({expired=false,missing=false,badRun=false,rollbackLost=false,beginLost=false,clockExpiry=false,scientificCode=P6_PHASE5B_REVIEWED_POLICY_ANCHOR,runDayIndex=5,wrongStoredDay=false,wrongCalendar=false,foreignCalendar=false}={}){
 const SCOPE=readProspectivePilotScope("T-6h",undefined,runDayIndex),W=Date.parse(SCOPE.serviceStartUtc)+7200000;
 const {rows}=derivedFixture({day:runDayIndex,W}),observed=W+60000,expires=iso(clockExpiry?observed+500:W+14*3600000);
 const pre=Buffer.from(JSON.stringify({schema:"v39.phase5.github-conditional-witnessed-later-pre-reviewed.v1",reviewedCodeSha:scientificCode,nonce:"x".repeat(400)})),binding={schema:"v39.phase6.conditional-post-source-binding.v1",queryDigestSha256:DIGESTS[0],prePacketSha256:sha(pre),prePacketBase64:pre.toString("base64"),policySha256:P7_POLICY,assessmentWatermarkUtc:iso(W)};
 const packet={schema:"v39.phase5.github-future-post-reviewed-release.v1",approvedCodeSha:scientificCode,conditionalPostSourceBinding:binding,reviewed:{manifestSha256:PILOT_MANIFEST,runDayIndex,postDispatchEarliestUtc:iso(W-300000),postDispatchHardLatestUtc:iso(W-60000),plannedSourceFromUtc:SCOPE.serviceStartUtc,plannedSourceToUtc:SCOPE.serviceWindowEndUtc,flightInstanceId:"leg:g5a:"+sha("private service identity"),reviewedFrameSha256:sha("frame"),expectedSelectedTNativeUtc:iso(W-7200000)}};
 const bytes=Buffer.from(JSON.stringify(packet)),operation={queryDigest:DIGESTS[0],sourceRunId:1001,publicationRunId:2001,childRunId:3001,executionVerified:true,executionObservedAtUtc:iso(W+30000),publication:{postPacketSha256:sha(bytes),assessmentWatermarkUtc:iso(W),postDispatchEarliestUtc:iso(W-300000),postDispatchHardLatestUtc:iso(W-60000)}};
 const calendar=runDayIndex===8&&!foreignCalendar?"55ea0dd4b50d43af11af65a1e2910928e98a731ffa5efdeda7eee98ac451077b":sha("calendar");
 const calls=[],client={query:async(sql,args)=>{
  calls.push({sql,args});assert.match(sql.trim(),/^(?:BEGIN|SET LOCAL|SELECT|ROLLBACK)/);
  if(sql==="ROLLBACK"){if(rollbackLost)throw Error("fixture rollback ACK lost");return {rows:[]};}
  if(sql.startsWith("BEGIN")){if(beginLost)throw Error("fixture begin ACK lost");return {rows:[]};}
  if(sql.startsWith("SET LOCAL"))return {rows:[]};
  if(sql.includes("current_database()"))return {rows:[{db:"neondb",actor:"neondb_owner",login:"neondb_owner",version:160010,ro:"on",replica:false,at:new Date(observed)}]};
  if(sql.includes("FROM clean.adb_phase6_authorization"))return {rows:[{manifest_sha256:PILOT_MANIFEST,calendar_hash:calendar}]};
  if(sql.includes("FROM clean.adb_phase6_calendar_day")){assert.deepEqual(args,[runDayIndex]);return {rows:[{scheduled_start_utc:new Date(wrongCalendar?"2026-11-30T16:00:00.000Z":SCOPE.serviceStartUtc),calendar_hash:calendar}]};}
  if(sql.includes("FROM phase6_private.frozen_native_packet_v39"))return {rows:missing?[]:[{run_day_index:wrongStoredDay?5:runDayIndex,kind:"POST_PACKET",content_sha256:sha(bytes),retention_not_after_utc:new Date(expired?observed-1:expires),payload_bytes:expired?null:bytes}]};
  if(sql===CONDITIONAL_PILOT_SETTLEMENT_ANCHOR_SQL){assert.deepEqual(args,[DIGESTS[0],sha(pre),packet.reviewed.flightInstanceId,packet.reviewed.expectedSelectedTNativeUtc,packet.reviewed.reviewedFrameSha256,PILOT_MANIFEST,runDayIndex,SCOPE.plannedDispatchUtc]);return {rows:[{query_digest:DIGESTS[0],query_key:SCOPE.queryKeys[0],source_run_id:badRun?"9999":"1001",source_retained:true,verified_task:true,group_id:GROUP,evidence_expires_at_utc:new Date(expires)}]};}
  if(sql===CONDITIONAL_PILOT_DERIVED_GROUP_SQL){assert.deepEqual(args,[[GROUP],PILOT_MANIFEST]);return {rows};}
  if(sql.startsWith("SELECT DISTINCT f.group_id")){assert.deepEqual(args,[runDayIndex-1]);return {rows:[{group_id:GROUP}]};}
  if(sql==="SELECT clock_timestamp() at")return {rows:[{at:new Date(observed+1000)}]};
  assert.fail("unrecognized readonly query");
 }};return {client,calls,operation,rows,scope:SCOPE,read:()=>readConditionalPilotOwnerSettlements(client,{head:HEAD,scope:SCOPE,operations:[operation]})};
}
test("T154 independent owner session binds exact publication, original run, T6 PRE, preserved bytes and durable conditional bundle",async()=>{
 assert.notEqual(HEAD,P6_PHASE5B_REVIEWED_POLICY_ANCHOR,"runtime executable must not replace the immutable scientific code anchor");
 const f=ownerDatabaseFixture(),r=await f.read();assert.equal(r.independentlyVerifiedGroups,1);assert.equal(r.actualDurableConditionalEvidenceVerified,true);assert.equal(r.currentExactOperationVerificationAvailable,true);
 assert.equal(r.liveUnverifiedExecutedGroups,0);assert.equal(r.operations[0].postRunId,3001);assert.equal(r.operations[0].bodyHashesVerified,true);assert.equal(r.retainedDay5Cohort.conditionalBundleCount,1);assert.equal(r.retainedDay5Cohort.exactOriginalOperationAttribution,false);
 assert.equal(r.sourceMappingPersisted,false);assert.equal(JSON.stringify(r).includes(GROUP),false);assert.equal(JSON.stringify(r).includes("leg:g5a:"),false);
 assert.equal(f.calls.at(-1).sql,"ROLLBACK");assert.equal(f.calls.filter(c=>c.sql==="ROLLBACK").length,1);
});
for(const expired of [true,false])test("T154 "+(expired?"expired":"absent")+" private source scope preserves separate durable-only Day5 observation without false loss or exact attribution",async()=>{
 const f=ownerDatabaseFixture({expired,missing:!expired}),r=await f.read();assert.equal(r.independentlyVerifiedGroups,0);assert.equal(r.actualDurableConditionalEvidenceVerified,false);
 assert.equal(r.liveUnverifiedExecutedGroups,0);assert.equal(r.currentExactOperationVerificationAvailable,false);assert.equal(r.historicalExactOperationReadbackRequired,true);assert.equal(r.retainedDay5Cohort.conditionalBundleCount,1);
 assert.equal(r.retainedDay5Cohort.scope,"DAY5_COHORT_NOT_EXACT_ORIGINAL_OPERATION_ATTRIBUTION");assert.equal(f.calls.some(c=>c.sql===CONDITIONAL_PILOT_SETTLEMENT_ANCHOR_SQL),false);
});
for(const [fault,match] of [["badRun",/ORIGINAL_T6_OPERATION_BINDING/],["rollbackLost",/ROLLBACK_ACK_UNKNOWN/],["beginLost",/fixture begin ACK lost/],["clockExpiry",/READBACK_STALE_OR_EXPIRED/]])
 test("T154 "+fault+" cannot yield a positive independent owner receipt",async()=>{const f=ownerDatabaseFixture({[fault]:true});await assert.rejects(f.read(),match);assert.equal(f.calls.filter(c=>c.sql==="ROLLBACK").length,1);});
test("T154 a deployed executable SHA cannot replace the frozen scientific POST/PRE code anchor",async()=>{
 const f=ownerDatabaseFixture({scientificCode:HEAD});await assert.rejects(f.read(),/FROZEN_POST_SCOPE/);assert.equal(f.calls.filter(c=>c.sql===CONDITIONAL_PILOT_SETTLEMENT_ANCHOR_SQL).length,0);
});
for(const created of [W-1000,W+40000])test("T154 bundle outside its original POST settlement observation cannot satisfy that operation",async()=>{
 const f=ownerDatabaseFixture();for(const row of f.rows)row.bundle_created_at_utc=new Date(created);await assert.rejects(f.read(),/ORIGINAL_OPERATION_CLOCK/);
});

// I164/T161: Day8 uses its immutable first two-hour partition. It is a
// distinct future scope, never a new interpretation of the Day5 journals.
test("T161 Day8 exact SOURCE intent and four original POST routes retain the eight-unit POST ceiling and independent readback boundary",async()=>{
 const f=fixture({runDayIndex:8,offsets:[0,0,60,60]});try{
  const source=readConditionalPilotSourceIntent(HEAD,f.source,{readOnly:true,runDayIndex:8});
  assert.equal(source.scope.runDayIndex,8);assert.equal(source.scope.preparedTemplateCount,192);
  assert.equal(source.scope.planSha256,"5827f74d34db031728ad29b2ea1a98dd548affc82aeb234a4b2993ace5a16dfb");
  assert.equal(source.scope.plannedDispatchUtc,"2026-12-02T21:45:00.000Z");
  assert.equal(source.scope.serviceStartUtc,"2026-12-03T04:00:00.000Z");assert.equal(source.scope.serviceWindowEndUtc,"2026-12-03T06:00:00.000Z");
  assert.equal(source.queries.length,4);assert.ok(source.scope.queryKeys.every(q=>q.startsWith("p6.d8.")&&q.endsWith(".T-6h.s1.p1.r1")));
  let r=await f.run("PUBLISH_ORIGINAL_T6_GROUPS");assert.equal(r.publicationCount,4);assert.equal(r.runDayIndex,8);
  assert.ok(f.state.publicationPosts.every(p=>p.run_day==="8"));assert.equal(r.maximumPaidGets,4);assert.equal(r.maximumApiUnits,8);
  assert.equal(source.scope.maximumApiUnits*3+r.maximumApiUnits,32,"unchanged 24 SOURCE plus 8 POST planning ceiling");
  f.state.now=f.times.W-900000;r=await f.run("DISPATCH_AND_OBSERVE_ORIGINAL_POSTS");assert.equal(r.acknowledgedChildren,2);
  f.state.now=f.times.W+3600000-900000;r=await f.run("DISPATCH_AND_OBSERVE_ORIGINAL_POSTS");assert.equal(r.acknowledgedChildren,4);
  assert.equal(f.state.paidPosts.length,4);assert.ok(f.state.paidPosts.every(p=>p.run_day==="8"));
  f.state.completePaid=true;f.state.now=f.times.W+3600000+60000;
  r=await f.run("INSPECT_ORIGINAL_POSTS");assert.equal(r.allTerminal,true);assert.equal(r.verifiedConditionalGroups,4);
  const before=f.state.calls.length;r=await f.run("READBACK_ORIGINAL_SETTLEMENTS",{readOwnerSettlements:async x=>{
   assert.deepEqual(x.scope,source.scope);assert.equal(x.operations.length,4);assert.ok(x.operations.every(o=>o.executionVerified));
   return {actualDurableConditionalEvidenceVerified:false,independentlyVerifiedGroups:0};
  }});
  assert.equal(r.actualDurableConditionalEvidenceVerified,false,"green artifacts do not replace actual owner durable proof");
  assert.equal(r.actualPhysicalEventCertified,false);assert.equal(r.workflowDispatches,0);assert.ok(f.state.calls.slice(before).every(a=>a[2]==="GET"));
  assert.equal(f.state.paidPosts.length,4);assert.equal(f.state.publicationPosts.length,4);
 }finally{f.close();}
});
test("T161 explicit Day8 selection never consumes the default Day5 SOURCE journal",async()=>{
 const f=fixture();try{await assert.rejects(f.run("PUBLISH_ORIGINAL_T6_GROUPS",{runDayIndex:8}),/FOUR_ORIGINAL_T6_SOURCE_INTENTS/);
  assert.deepEqual(f.state.calls,[]);assert.equal(f.state.publicationPosts.length,0);
 }finally{f.close();}
});
for(const day of [1,6,7,9,"8",null])test("T161 unsupported or nonnumeric pilot day "+JSON.stringify(day)+" stops before external reads",async()=>{
 const f=fixture({runDayIndex:8});try{await assert.rejects(f.run("INSPECT_ORIGINAL_POSTS",{runDayIndex:day}),/EXACT_CONDITIONAL_PILOT_DAY/);assert.deepEqual(f.state.calls,[]);}finally{f.close();}
});
for(const [name,change] of [
 ["foreign plan hash",x=>{x.scopeSha256=sha(JSON.stringify({...readProspectivePilotScope("T-6h",undefined,8),planSha256:sha("changed plan")}));}],
 ["Day5 scope copied into Day8 filename",x=>{x.scopeSha256=sha(JSON.stringify(SCOPE));}],
 ["early original SOURCE intent",x=>{x.createdAtUtc="2026-12-02T20:14:59.999Z";}],
 ["late original SOURCE intent",x=>{x.createdAtUtc="2026-12-02T21:30:00.001Z";}],
])test("T161 Day8 refuses "+name+" without publication or paid work",async()=>{
 const f=fixture({runDayIndex:8});try{const path=join(f.source,"day8-T6h-first-window.json"),x=JSON.parse(readFileSync(path));change(x);writeFileSync(path,JSON.stringify(x),{mode:0o600});
  await assert.rejects(f.run("PUBLISH_ORIGINAL_T6_GROUPS"),/FOUR_ORIGINAL_T6_SOURCE_INTENTS/);assert.deepEqual(f.state.calls,[]);
 }finally{f.close();}
});
test("T161 Day8 publication yields to its original T90 prearm without borrowing Day5 clocks",async()=>{
 const f=fixture({runDayIndex:8});try{const t90=readProspectivePilotScope("T-90m",undefined,8);f.state.now=Date.parse(t90.prearmOpensUtc)-300000;
  const r=await f.run("PUBLISH_ORIGINAL_T6_GROUPS");assert.equal(r.publicationCount,0);assert.equal(r.pendingPublicationCount,4);assert.equal(f.state.publicationPosts.length,0);
  f.state.now=Date.parse(t90.prearmClosesUtc)+1;const later=await f.run("PUBLISH_ORIGINAL_T6_GROUPS");assert.equal(later.publicationCount,4);assert.equal(f.state.paidPosts.length,0);
 }finally{f.close();}
});
for(const [name,change,match] of [
 ["foreign publication day",x=>{x.runDayIndex=5;},/PUBLICATION_RECEIPT_SCOPE/],
 ["next service partition",x=>{for(const k of ["childDispatchEarliestUtc","postDispatchEarliestUtc","postDispatchHardLatestUtc","assessmentWatermarkUtc"])x[k]=iso(Date.parse(x[k])+7200000);},/ORIGINAL_CONDITIONAL_POST_CLOCKS/],
])test("T161 Day8 rejects "+name+" before paid admission",async()=>{
 const f=fixture({runDayIndex:8,publicationMutation:change});try{await assert.rejects(f.run("PUBLISH_ORIGINAL_T6_GROUPS"),match);assert.equal(f.state.paidPosts.length,0);}finally{f.close();}
});
test("T161 Day8 empty PRE cannot become final censored scope before its original last T6 cutoff",async()=>{
 const f=fixture({runDayIndex:8,zeroIndices:[0,1,2,3]});try{f.state.now=f.times.PRE_AT;await assert.rejects(f.run("PUBLISH_ORIGINAL_T6_GROUPS"),/ZERO_ELIGIBLE_ACTUAL_CLOCK/);assert.equal(f.state.paidPosts.length,0);}finally{f.close();}
});
test("T161 Day8 lost paid ACK preserves its original intent and never dispatches a replacement",async()=>{
 const f=fixture({runDayIndex:8,fault:"lostPaid"});try{await f.run("PUBLISH_ORIGINAL_T6_GROUPS");f.state.now=f.times.W-900000;
  await assert.rejects(f.run("DISPATCH_AND_OBSERVE_ORIGINAL_POSTS"),/POST_CHILD_FAILED_OR_ACK_UNKNOWN_NO_REPLAY/);assert.equal(f.state.paidPosts.length,1);
  await assert.rejects(f.run("DISPATCH_AND_OBSERVE_ORIGINAL_POSTS"),/POST_ACK_UNKNOWN_NO_REPLAY/);assert.equal(f.state.paidPosts.length,1);
 }finally{f.close();}
});
test("T161 Day8 independent owner proof binds day8 calendar, cohort7, original SOURCE, PRE and conditional bytes",async()=>{
 const f=ownerDatabaseFixture({runDayIndex:8}),r=await f.read();assert.equal(r.independentlyVerifiedGroups,1);assert.equal(r.actualDurableConditionalEvidenceVerified,true);
 assert.equal(r.retainedDay8Cohort.conditionalBundleCount,1);assert.equal(r.retainedDay8Cohort.scope,"DAY8_COHORT_NOT_EXACT_ORIGINAL_OPERATION_ATTRIBUTION");
 assert.equal(Object.hasOwn(r,"retainedDay5Cohort"),false);assert.equal(r.actualPhysicalEventCertified,false);assert.equal(r.trainingEligibilityCertified,false);
 assert.equal(f.calls.at(-1).sql,"ROLLBACK");assert.equal(JSON.stringify(r).includes(GROUP),false);
});
for(const [fault,match] of [["wrongStoredDay",/PUBLISHED_PACKET_DRIFT/],["wrongCalendar",/ORIGINAL_DAY_AUTHORIZATION/]])
 test("T161 Day8 independent owner proof rejects "+fault,async()=>{const f=ownerDatabaseFixture({runDayIndex:8,[fault]:true});await assert.rejects(f.read(),match);assert.equal(f.calls.filter(c=>c.sql===CONDITIONAL_PILOT_SETTLEMENT_ANCHOR_SQL).length,0);});
test("T161 Day8 cannot attribute retained Day5 cohort bytes to its original operation",async()=>{
 const f=ownerDatabaseFixture({runDayIndex:8});f.rows[0].cohort_bucket=4;await assert.rejects(f.read(),/SETTLEMENT_EXACT_DERIVED_GROUP/);
});
test("T161 Day8 owner scope drift fails before opening database transaction",async()=>{
 const f=ownerDatabaseFixture({runDayIndex:8});await assert.rejects(readConditionalPilotOwnerSettlements(f.client,{head:HEAD,scope:{...f.scope,planSha256:sha("wrong plan")},operations:[f.operation]}),/SETTLEMENT_OWNER_SCOPE/);assert.deepEqual(f.calls,[]);
});
test("T161 Day8 lawful original-scope expiry keeps derived-cohort observation without inventing exact attribution",async()=>{
 const f=ownerDatabaseFixture({runDayIndex:8,expired:true}),r=await f.read();assert.equal(r.actualDurableConditionalEvidenceVerified,false);
 assert.equal(r.retainedDay8Cohort.conditionalBundleCount,1);assert.equal(r.retainedDay8Cohort.exactOriginalOperationAttribution,false);
 assert.equal(r.currentExactOperationVerificationAvailable,false);assert.equal(f.calls.some(c=>c.sql===CONDITIONAL_PILOT_SETTLEMENT_ANCHOR_SQL),false);
});


test("a known missed original POST never suppresses still-due independent original peers",async()=>{
 const f=fixture({offsets:[0,0,60,60]});try{
  await f.run("PUBLISH_ORIGINAL_T6_GROUPS");
  f.state.now=W+3600000-900000;
  const inspected=await f.run("INSPECT_ORIGINAL_POSTS");
  assert.equal(inspected.missedOriginalPostCount,2);assert.equal(inspected.dueUnsubmittedCount,2);
  assert.equal(inspected.allTerminal,false);assert.equal(inspected.newDispatchesNeeded,true);
  const dispatched=await f.run("DISPATCH_AND_OBSERVE_ORIGINAL_POSTS");
  assert.equal(dispatched.missedOriginalPostCount,2);assert.equal(dispatched.workflowDispatches,2);
  assert.deepEqual(f.state.paidPosts.map(x=>x.post_packet_sha256),[sha("post2"),sha("post3")]);
  assert.equal(dispatched.acknowledgedChildren,2);
  f.state.completePaid=true;f.state.now=W+3600000+5000;
  const final=await f.run("INSPECT_ORIGINAL_POSTS");
  assert.equal(final.missedOriginalPostCount,2);assert.equal(final.terminalChildren,2);
  assert.equal(final.verifiedConditionalGroups,2);assert.equal(final.allTerminal,true);
  assert.equal(final.actualPhysicalEventCertified,false);
  assert.equal(final.status,"CONDITIONAL_POST_PILOT_TERMINAL_WITH_MISSED_WINDOWS_NO_BACKFILL");
  assert.equal(f.state.paidPosts.length,2);
 }finally{f.close();}
});
test("an original remote POST without its local ACK remains an ambiguity hold, not a missed count",async()=>{
 const f=fixture({offsets:[0,0,60,60]});try{
  await f.run("PUBLISH_ORIGINAL_T6_GROUPS");
  f.runs.set(3999,{kind:"paid",i:0,created:W-900000,workflow:CONDITIONAL_PAID_WORKFLOW,title:"P5 POST "+sha("post0")});
  f.state.now=W+3600000-900000;
  await assert.rejects(f.run("INSPECT_ORIGINAL_POSTS"),/MISSED_POST_REMOTE_ORIGINAL_WITHOUT_LOCAL_ACK_NO_REPLAY/);
  await assert.rejects(f.run("DISPATCH_AND_OBSERVE_ORIGINAL_POSTS"),/MISSED_POST_REMOTE_ORIGINAL_WITHOUT_LOCAL_ACK_NO_REPLAY/);
  assert.equal(f.state.paidPosts.length,0);
 }finally{f.close();}
});


test("T154 a verified child must carry its original positive paid run ID",async()=>{
 const f=ownerDatabaseFixture();f.operation.childRunId=null;
 await assert.rejects(f.read(),/SETTLEMENT_OPERATION_SCOPE/);
 assert.equal(f.calls.some(c=>c.sql.includes("FROM phase6_private.frozen_native_packet_v39")),false);
 assert.equal(f.calls.at(-1).sql,"ROLLBACK");
});


test("T154 live exact source mapping without a settled bundle is a retryable read-only observation, never positive science",async()=>{
 const f=ownerDatabaseFixture();for(const row of f.rows){row.bundle_id=null;row.bundle_bytes=null;row.bundle_sha256=null;}
 const r=await f.read();assert.equal(r.liveUnverifiedExecutedGroups,1);assert.equal(r.independentlyVerifiedGroups,0);
 assert.equal(r.actualDurableConditionalEvidenceVerified,false);assert.equal(r.currentExactOperationVerificationAvailable,true);
 assert.equal(r.operations[0].rawSourceScopeCurrentlyAvailable,true);assert.equal(r.operations[0].status,"CONDITIONAL_BUNDLE_NOT_PRESENT");
 assert.equal(r.providerCalls,0);assert.equal(r.databaseWrites,0);assert.equal(r.databaseReadOnly,true);
 assert.equal(r.retainedDay5Cohort.conditionalBundleCount,0);assert.equal(f.calls.at(-1).sql,"ROLLBACK");
});


for(const conclusion of ["failure","timed_out","cancelled"])test("T165 exact original POST "+conclusion+" stops new admissions but preserves its admitted peers read-only",async()=>{
 const f=fixture({offsets:[0,0,60,60],failedPaidIndices:[0],failedPaidConclusion:conclusion});try{
  await f.run("PUBLISH_ORIGINAL_T6_GROUPS");
  f.state.now=W-900000;await f.run("DISPATCH_AND_OBSERVE_ORIGINAL_POSTS");
  assert.equal(f.state.paidPosts.length,2);
  f.state.completePaid=true;f.state.now=W+5000;
  await assert.rejects(f.run("INSPECT_ORIGINAL_POSTS"),/POST_CHILD_TERMINAL_NON_SUCCESS_NO_REPLAY/);
  const before=Object.fromEntries(readdirSync(f.post).map(n=>[n,readFileSync(join(f.post,n)).toString("hex")])),start=f.state.calls.length;
  const r=await f.run("READBACK_ORIGINAL_SETTLEMENTS",{readOwnerSettlements:async input=>{
   assert.deepEqual(input.operations.map(o=>o.childRunId),[3001,3002,null,null]);
   assert.deepEqual(input.operations.map(o=>o.executionVerified),[false,true,false,false]);
   return {actualDurableConditionalEvidenceVerified:false,independentlyVerifiedGroups:0};
  }});
  assert.equal(r.acknowledgedChildren,2);assert.equal(r.terminalChildren,2);assert.equal(r.verifiedConditionalGroups,1);
  assert.equal(r.actualDurableConditionalEvidenceVerified,false);assert.equal(r.workflowDispatches,0);
  assert(f.state.calls.slice(start).every(a=>a[2]==="GET"));
  assert.deepEqual(Object.fromEntries(readdirSync(f.post).map(n=>[n,readFileSync(join(f.post,n)).toString("hex")])),before);
  f.state.now=W+3600000-900000;
  await assert.rejects(f.run("DISPATCH_AND_OBSERVE_ORIGINAL_POSTS"),/POST_CHILD_TERMINAL_NON_SUCCESS_NO_REPLAY/);
  assert.equal(f.state.paidPosts.length,2);
 }finally{f.close();}
});
test("T165 malformed terminal POST conclusion is not the exact non-success reconciliation marker",async()=>{
 const f=fixture({offsets:[0,0,60,60],failedPaidIndices:[0],failedPaidConclusion:null});try{
  await f.run("PUBLISH_ORIGINAL_T6_GROUPS");f.state.now=W-900000;await f.run("DISPATCH_AND_OBSERVE_ORIGINAL_POSTS");
  f.state.completePaid=true;f.state.now=W+5000;
  await assert.rejects(f.run("INSPECT_ORIGINAL_POSTS"),/POST_CHILD_FAILED_OR_ACK_UNKNOWN_NO_REPLAY/);
  await assert.rejects(f.run("READBACK_ORIGINAL_SETTLEMENTS",{readOwnerSettlements:async()=>assert.fail("invalid terminal status must not open DB")}),/POST_CHILD_FAILED_OR_ACK_UNKNOWN_NO_REPLAY/);
  assert.equal(f.state.paidPosts.length,2);
 }finally{f.close();}
});


test("Day8 settlement rejects a self-consistent foreign calendar before reading any private packet or group",async()=>{
 const f=ownerDatabaseFixture({runDayIndex:8,foreignCalendar:true});
 await assert.rejects(f.read(),/SETTLEMENT_ORIGINAL_DAY_AUTHORIZATION/);
 assert.equal(f.calls.at(-1).sql,"ROLLBACK");
 assert(!f.calls.some(x=>x.sql.includes("FROM phase6_private.frozen_native_packet_v39")||x.sql===CONDITIONAL_PILOT_SETTLEMENT_ANCHOR_SQL));
});

 
import {projectHostedDay8Settlement} from "../scripts/v39_phase5b_hosted_day8_post_settlement_v39.mjs";
import {CONDITIONAL_PILOT_STORED_POST_SQL} from "../scripts/v39_phase5b_conditional_post_pilot_owner.mjs";
const pgWire=rows=>rows.map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,Buffer.isBuffer(v)?"\\x"+v.toString("hex"):v instanceof Date?v.toISOString():v])));
async function hostedProjectionFixture(options={}){
 const f=ownerDatabaseFixture({runDayIndex:8,...options});
 const result=await f.read();
 const get=async sql=>{const call=f.calls.find(c=>c.sql===sql);return call?pgWire((await f.client.query(call.sql,call.args)).rows):[];};
 const evidence={stored:await get(CONDITIONAL_PILOT_STORED_POST_SQL),anchors:await get(CONDITIONAL_PILOT_SETTLEMENT_ANCHOR_SQL),rows:await get(CONDITIONAL_PILOT_DERIVED_GROUP_SQL)};
 return {evidence,operation:{...f.operation,slot:"HUB"},observedAtUtc:result.observedAtUtc};
}
test("hosted settlement uses actual owner-equivalent bounded derived verification and returns no private mapping",async()=>{
 const f=await hostedProjectionFixture(),x=await projectHostedDay8Settlement(f.evidence,f);
 assert.equal(x.verified,true);assert.equal(x.retainedPreRows,3);assert.equal(x.conditionalObserved,1);assert.equal(x.physicalObserved,0);assert.equal(x.sourceMappingPersisted,false);
 assert(!JSON.stringify(x).includes(GROUP));assert(!JSON.stringify(x).includes(DIGESTS[0]));assert(!JSON.stringify(x).includes(f.operation.publication.postPacketSha256));
});
test("hosted settlement rejects corrupted derived bytes and wrong original slot",async()=>{
 const f=await hostedProjectionFixture();
 await assert.rejects(projectHostedDay8Settlement(f.evidence,{...f,operation:{...f.operation,slot:"MID_A"}}),/ORIGINAL_SLOT/);
 f.evidence.rows[0].packet_bytes="\\x"+"a".repeat(12);
 await assert.rejects(projectHostedDay8Settlement(f.evidence,f),/SETTLEMENT_STORED_BODY_HASH/);
});
test("hosted settlement does not convert absent or lawfully expired private scope into positive proof",async()=>{
 for(const options of [{missing:true},{expired:true}]){
  const f=await hostedProjectionFixture(options),x=await projectHostedDay8Settlement(f.evidence,f);
  assert.equal(x.verified,false);assert.equal(x.conditionalObserved,0);assert.equal(x.physicalObserved,0);
 }
});

// F042/F007: deterministic coordinator transaction coverage. This is a
// transport double using the real shared scientific projection verifier, NOT
// a successful PostgreSQL settlement or a change to the frozen Day8 clock.
import {DAY8_SETTLEMENT_MIGRATION,DAY8_SETTLEMENT_READ_SQL,DAY8_SETTLEMENT_RECORD_SQL,settleHostedDay8OriginalPost} from "../scripts/v39_phase5b_hosted_day8_post_settlement_v39.mjs";
async function hostedSettlementTransactionFixture({lostCommit=false,readbackMissing=false,writerExpired=false}={}){
 const f=await hostedProjectionFixture();
 const operation={...f.operation,publication:{...f.operation.publication,runDayIndex:8,sourceQuerySha256:f.operation.queryDigest}};
 const ctx={head:HEAD,reviewSha256:POLICY,readerLogin:"phase6_private_reader_login_fixture",writerLogin:"phase6_private_publisher_login_fixture"};
 const rd="phase6_private_frozen_reader_v39",pub="phase6_private_frozen_publisher_v39";
 const migration=readFileSync(new URL("../"+DAY8_SETTLEMENT_MIGRATION,import.meta.url),"utf8");
 const catalog=[
  ["check_day8_post_settlement_scope_v39","$scope$",false,"s","void",null,false],
  ["day8_post_settlement_evidence_v39","$evidence$",false,"s","jsonb",null,true],
  ["read_day8_post_settlement_v39","$reader$",true,"s","jsonb",rd,true],
  ["record_day8_post_settlement_v39","$writer$",true,"v","jsonb",pub,true]
 ];
 const args=[operation.slot,ctx.head,ctx.reviewSha256,operation.sourceRunId,operation.publicationRunId,operation.childRunId,operation.queryDigest,operation.publication.postPacketSha256];
 const proofHash=sha("fixture projection digest"),at=Date.parse(f.observedAtUtc),expiry=f.evidence.anchors[0].evidence_expires_at_utc;
 const state={calls:[],reads:0,records:0,commits:0,guards:0,stored:null,now:at};
 const one=v=>({rowCount:1,rows:[v]});
 function client(role,login){
  const writer=role===pub;let transaction=false,pending=null;
  return {query:async(sql,params)=>{
   state.calls.push([role,sql]);
   if(sql.startsWith("BEGIN")){assert.equal(transaction,false);assert.equal(sql,writer?"BEGIN ISOLATION LEVEL READ COMMITTED READ WRITE":"BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");transaction=true;return {rows:[]};}
   assert.equal(transaction,true,"all settlement reads and writes must use an explicit transaction");
   if(sql.startsWith("SET LOCAL"))return {rows:[]};
   if(sql==="ROLLBACK"){transaction=false;pending=null;return {rows:[]};}
   if(sql==="COMMIT"){
    assert.equal(writer,true);assert.ok(pending);assert.equal(state.stored,null);state.stored=pending;pending=null;transaction=false;state.commits++;state.now=at+2000;
    if(lostCommit)throw Error("fixture commit acknowledgement lost after durable commit");
    return {rows:[]};
   }
   if(sql.includes("AS db_now")){
    if(writer)state.now=writerExpired?Date.parse(expiry):Math.max(state.now,at+1000);
    return one({db:"neondb",version:160010,ro:writer?"off":"on",replica:false,actor:role,login,db_now:new Date(state.now),
     index_select:true,index_insert:writer,index_update:false,index_delete:false,packet_select:true,packet_insert:writer,packet_update:false,packet_delete:false,
     login_enabled:true,login_superuser:false,login_createrole:false,login_bypassrls:false,group_login:false,group_superuser:false,group_bypassrls:false});
   }
   if(sql.includes("FROM pg_proc p")){
    const [name,tag,definer,volatility,return_type,grantee,bytea]=catalog.find(x=>params[0].startsWith("phase6_private."+x[0]+"("))??[];
    assert.ok(name);assert.equal(params[1],grantee);
    return one({owner:"neondb_owner",body:migration.split(tag)[1],definer,volatility,returns_set:false,return_type,language:"plpgsql",
     config:["search_path=pg_catalog, pg_temp","TimeZone=UTC",...(bytea?["bytea_output=hex"]:[])],can_execute:grantee===role,role_grants:grantee===null?0:1,exact_grants:true});
   }
   if(sql.includes("FROM pg_class t"))return one({n:10,isolated:true});
   if(sql===DAY8_SETTLEMENT_READ_SQL){
    assert.equal(writer,false);assert.deepEqual(params,args);state.reads++;
    return one({v:state.stored&&!(readbackMissing&&state.reads===2)?{receipt:state.stored}:{evidence:f.evidence,evidenceSha256:proofHash}});
   }
   if(sql===DAY8_SETTLEMENT_RECORD_SQL){
    assert.equal(writer,true);assert.equal(state.stored,null);assert.deepEqual(params,[...args,proofHash,f.observedAtUtc,operation.executionObservedAtUtc,3]);state.records++;
    pending={slot:operation.slot,reviewed_main_sha:ctx.head,post_run_id:operation.childRunId,observed_at_utc:f.observedAtUtc,
     recorded_at_utc:iso(state.now),evidence_expiry_utc:expiry,retained_pre_rows:3};
    return one({v:pending});
   }
   assert.fail("unexpected settlement transport query");
  }};
 }
 const reader=client(rd,ctx.readerLogin),writer=client(pub,ctx.writerLogin);
 return {state,expiry,operation,run:()=>settleHostedDay8OriginalPost({reader,writer,ctx,operation,guard:async()=>{state.guards++;}})};
}
test("F042 coordinator appends once, independently reads committed custody and recovers a historical receipt",async()=>{
 const f=await hostedSettlementTransactionFixture(),x=await f.run();
 assert.equal(x.externalIndependentSettlementVerified,true);assert.equal(x.conditionalObserved,1);assert.equal(x.physicalObserved,0);
 assert.equal(x.scientificFamilyClosureGranted,false);assert.equal(x.phase6PaidGo,false);assert.equal(x.sourceMappingPersisted,false);
 assert.equal(f.state.records,1);assert.equal(f.state.commits,1);assert.equal(f.state.reads,2);assert.equal(f.state.guards,3);
 const order=f.state.calls.map(x=>x[1]);assert.ok(order.indexOf(DAY8_SETTLEMENT_READ_SQL)<order.indexOf(DAY8_SETTLEMENT_RECORD_SQL));
 assert.ok(order.indexOf("COMMIT")<order.lastIndexOf(DAY8_SETTLEMENT_READ_SQL));
 for(const privateValue of [GROUP,DIGESTS[0],f.operation.publication.postPacketSha256])assert(!JSON.stringify(x).includes(privateValue));
 f.state.now=Date.parse(f.expiry)+1000;
 assert.deepEqual(await f.run(),x);assert.equal(f.state.records,1);assert.equal(f.state.commits,1);assert.equal(f.state.reads,3);
});
test("F042 lost COMMIT acknowledgement stays a hold; the next read recovers without another write",async()=>{
 const f=await hostedSettlementTransactionFixture({lostCommit:true});
 await assert.rejects(f.run(),/COMMIT_UNKNOWN_NO_REPLAY/);assert.equal(f.state.records,1);assert.equal(f.state.commits,1);
 assert.equal((await f.run()).externalIndependentSettlementVerified,true);assert.equal(f.state.records,1);assert.equal(f.state.commits,1);
});
test("F042 absent independent postcommit readback is a hold and not positive settlement",async()=>{
 const f=await hostedSettlementTransactionFixture({readbackMissing:true});
 await assert.rejects(f.run(),/COMMITTED_RECEIPT_READBACK_UNKNOWN_NO_REPLAY/);assert.equal(f.state.records,1);assert.equal(f.state.commits,1);
 assert.equal((await f.run()).externalIndependentSettlementVerified,true);assert.equal(f.state.records,1);
});
test("F042 expiry between independent proof and publisher admission stops before the record call",async()=>{
 const f=await hostedSettlementTransactionFixture({writerExpired:true});
 await assert.rejects(f.run(),/WRITE_CLOCK_OR_EXPIRY/);assert.equal(f.state.records,0);assert.equal(f.state.commits,0);
 assert.equal(f.state.calls.at(-1)[1],"ROLLBACK");
});

test("distinct r3 POST reuses exact T6 journal, never retired r1 or unapproved paid admission",async()=>{
 const dir=mkdtempSync(join(tmpdir(),"p5b-distinct-r3-post-")),scope=readProspectivePilotScope("T-6h",undefined,8,DAY8_R3_T6);
 try{
  const intent={schema:"v39.phase5b.prospective-source-pilot-intent.v1",reviewedMainSha:DAY8_R3_MAIN,scopeSha256:sha(JSON.stringify(scope)),createdAtUtc:scope.prearmOpensUtc,queryDigests:DIGESTS,dispatchAttempted:true,automaticRetry:false};
  writeFileSync(join(dir,"day8-T6h-r3-distinct-window.json"),JSON.stringify(intent),{mode:0o600});
  for(const [i,q] of DIGESTS.entries())writeFileSync(join(dir,"ack-"+q+".json"),JSON.stringify({schema:"v39.phase5b.prospective-source-pilot-ack.v1",reviewedMainSha:DAY8_R3_MAIN,queryDigest:q,runId:1001+i}),{mode:0o600});
  assert.deepEqual(readConditionalPilotSourceIntent(DAY8_R3_MAIN,dir,{runDayIndex:8,originalWave:DAY8_R3_T6}).scope,scope);
  assert.throws(()=>readConditionalPilotSourceIntent(DAY8_R3_MAIN,dir,{runDayIndex:8}),/FOUR_ORIGINAL_T6_SOURCE_INTENTS/);
  assert.throws(()=>readConditionalPilotSourceIntent(HEAD,dir,{runDayIndex:8,originalWave:DAY8_R3_T6}),/EXACT_DISTINCT_T6_SOURCE/);
  await assert.rejects(runConditionalPostPilotOwner("DISPATCH_AND_OBSERVE_ORIGINAL_POSTS",DAY8_R3_MAIN,dir,dir,{runDayIndex:8,originalWave:DAY8_R3_T6}),/DISTINCT_POST_FRESH_PAID_AUTHORITY_REQUIRED/);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test("distinct actual POST grant is bound to original published packet and outcome category, never stale or STOP",()=>{
 const scope=readProspectivePilotScope("T-6h",undefined,8,DAY8_R3_T6),at=Date.parse("2026-12-03T05:45:00.000Z");
 const publication={headSha:DAY8_R3_MAIN,runDayIndex:8,status:"CONDITIONAL_POST_PACKET_AND_DAY_APPEND_VERIFIED_NO_GO",sourceQuerySha256:DIGESTS[0],postPacketSha256:DIGESTS[1],policyCommitmentSha256:POLICY,childDispatchEarliestUtc:iso(at),postDispatchEarliestUtc:iso(at+600000),postDispatchHardLatestUtc:iso(at+840000)};
 const budget={manifestSha256:scope.manifestSha256,calendarSha256:"0000000000000000000000000000000000000000000000000000000000000000",readOnlyRepeatableRead:true,unresolvedDatabaseStops:0,elapsedWindowsReusable:false,providerBillingVerified:false,observedAtUtc:iso(at),day8OutcomeBudgetCell:{day:"2026-12-03",category:"OUTCOME_REST_UNIT_BUDGET",plannedUnits:4,reservedUnits:2}};
 budget.calendarSha256=PILOT_CALENDAR;
 const account={observedAtUtc:iso(at)},receiver={schema:"v39.phase2f-workspace-runtime.v1",status:"PASS",git_head:"2367eab27f4f61e02ba4ca4ab33bf934ba5aaa5f",published_deployment:true,runtime_owner_mode:"replit-published-deployment",gate05_durable_custody_ready:true,provider_mutation:false};
 assert.equal(validateDistinctR3PostGrant(scope,DAY8_R3_MAIN,publication,budget,account,receiver,at).packetSha256,DIGESTS[1]);
 assert.throws(()=>validateDistinctR3PostGrant(scope,DAY8_R3_MAIN,publication,{...budget,day8OutcomeBudgetCell:{...budget.day8OutcomeBudgetCell,reservedUnits:3}},account,receiver,at),/CATEGORY_BUDGET/);
 assert.throws(()=>validateDistinctR3PostGrant(scope,DAY8_R3_MAIN,publication,{...budget,unresolvedDatabaseStops:1},account,receiver,at),/DISTINCT_TEST_LEDGER/);
 assert.throws(()=>validateDistinctR3PostGrant(scope,DAY8_R3_MAIN,publication,budget,account,receiver,at+120000),/GRANT_STALE/);
 assert.throws(()=>validateDistinctR3PostGrant(scope,DAY8_R3_MAIN,publication,budget,account,receiver,at-1),/ORIGINAL_WINDOW/);
});


// S008/S011: configure the existing read-only transaction in one round trip.
test("T154 settlement timeout setup is batched before evidence and counted once",async()=>{
 const f=ownerDatabaseFixture(),r=await f.read();
 assert.deepEqual(f.calls.filter(c=>c.sql.startsWith("SET LOCAL")).map(c=>c.sql),["SET LOCAL statement_timeout='25000ms'; SET LOCAL lock_timeout='2000ms'"]);
 assert.equal(r.databaseCallsByOwner,f.calls.length);
 assert.match(f.calls[2].sql,/current_database/);
});
test("T154 failed timeout setup rolls back before any evidence query",async()=>{
 const f=ownerDatabaseFixture(),query=f.client.query;
 f.client.query=async(sql,args)=>{if(sql.startsWith("SET LOCAL")){f.calls.push({sql,args});throw Error("timeout setup unavailable");}return query(sql,args);};
 await assert.rejects(f.read(),/timeout setup unavailable/);
 assert.deepEqual(f.calls.map(c=>c.sql.split(" ")[0]),["BEGIN","SET","ROLLBACK"]);
});
