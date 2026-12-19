import {test} from "node:test";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {loadTimingPolicy,assessPre as assessCandidate,classifySource,reservationScreen,independentTicks} from "../server/collection/policy.mjs";
import {retentionTick,runLaneLoop,runRetentionWorker} from "../server/collection/worker.mjs";
const manifest="a".repeat(64);
function profile(overrides={}){const bytes=Buffer.from(JSON.stringify({manifestSha256:manifest,effectiveMs:0,validUntilMs:10000000,reviewLeadSecondsByHorizon:{"T-24h":300,"T-6h":300,"T-90m":300},...overrides}));const digest=createHash("sha256").update(bytes).digest("hex");return {bytes,digest,policy:loadTimingPolicy(bytes,digest)}}
const defaultFixture=profile().policy;
function assessPre(x,p=defaultFixture){return assessCandidate(x,p)}
function check(condition){if(!condition)throw Error("ASSERTION_FAILED")}
function preFixture(overrides={}){return {manifestSha256:manifest,timingPolicySha256:defaultFixture.sha256,plannedRequestMs:900000,nowMs:1000000,cutoffMs:1600000,sourceAvailableMs:900000,sourceExpiryMs:9000000,horizon:"T-6h",identityVerified:true,rightsReviewed:true,prospectiveScopeVerified:true,t24Evidence:"VERIFIED_ABSENT",standaloneScopeReviewed:true,...overrides}}
function reserveFixture(overrides={}){return {nowMs:1000000,windowStartMs:900000,windowEndMs:1200000,stop:false,rightsReviewed:true,scopeVerified:true,hardOverdueCount:0,reservationState:"NEVER_RESERVED",units:2,remainingUnits:1002,protectedFloor:1000,...overrides}}
test("UV019/UV020 F033 W076 S024: exact 300s boundary; 600s is eligible, old 900s was not",()=>{check(defaultFixture.reviewLeadSecondsByHorizon["T-6h"]===300);check(assessPre(preFixture())==="STANDALONE_PRE_CANDIDATE");check(assessPre(preFixture({cutoffMs:1300000}))==="REVIEW_LEAD_MISSED");check(assessPre(preFixture({cutoffMs:1300001}))==="STANDALONE_PRE_CANDIDATE")});
test("F026 F027 S012 S029: T6 and T90 independently useful, no invented witness",()=>{for(const horizon of ["T-6h","T-90m"]){check(assessPre(preFixture({horizon}))==="STANDALONE_PRE_CANDIDATE");check(assessPre(preFixture({horizon,standaloneScopeReviewed:false}))==="STANDALONE_SCOPE_MISSING");check(assessPre(preFixture({horizon,t24Evidence:"UNKNOWN"}))==="T24_EVIDENCE_UNRESOLVED");check(assessPre(preFixture({horizon,t24Evidence:"VERIFIED_WITNESS",standaloneScopeReviewed:false}))==="PAIRED_PRE_CANDIDATE")}});
test("F026 S005: optional POST weather ADS-B never gate base PRE",()=>{check(assessPre(preFixture({post:"FAILED",weather:"MISSING",adsb:"UNAVAILABLE"}))==="STANDALONE_PRE_CANDIDATE")});
test("F026 F033: real cutoff, original availability, expiry and rights cannot be waived",()=>{check(assessPre(preFixture({cutoffMs:1000000}))==="CUTOFF_ELAPSED");check(assessPre(preFixture({sourceAvailableMs:1000001}))==="SOURCE_NOT_AS_OF");check(assessPre(preFixture({sourceExpiryMs:1000000}))==="SOURCE_EXPIRY");check(assessPre(preFixture({rightsReviewed:false}))==="HOLD_EVIDENCE_OR_SCOPE")});
test("UV020 F003 F010 F015 W067: 55 overdue originals block new reservation",()=>{check(reservationScreen(reserveFixture({hardOverdueCount:55}))==="HOLD_OVERDUE_RETENTION");check(reservationScreen(reserveFixture({hardOverdueCount:23}))==="HOLD_OVERDUE_RETENTION");check(reservationScreen(reserveFixture())==="CANDIDATE_ONLY_ATOMIC_RESERVATION_REQUIRED")});
test("F015 S040: due but blocked inventory remains a real retention hold",async()=>{
 const port={retireDueOnce:async()=>({lane:"primary",status:"NO_DUE_DELETE",receiptId:null,removed:0,hardOverdueBefore:1}),readFreshStatus:async()=>({lane:"primary",dueCount:1,hardOverdue:1}),readIndependentReceipt:async()=>{throw Error("no receipt")}};
 const x=await retentionTick(port,"primary",{limit:32,maxBatches:4});assert.equal(x.status,"RETENTION_HOLD");assert.equal(x.hardOverdue,1);
});
test("F015 W067 S040: 55 overdue drained as 32+23 with independent receipt readback",async()=>{
 let due=55;const receipts=new Map(),sizes=[];
 const port={retireDueOnce:async(lane,limit)=>{const before=due,removed=Math.min(due,limit);due-=removed;if(!removed)return {lane,status:"NO_DUE_DELETE",receiptId:null,removed,hardOverdueBefore:before};sizes.push(removed);const receiptId="test-"+sizes.length;const ack={lane,status:"COMMITTED",receiptId,removed,hardOverdueBefore:before};receipts.set(receiptId,ack);return ack},readIndependentReceipt:async(_lane,id)=>({...receipts.get(id),status:"VERIFIED_COMMIT"}),readFreshStatus:async(lane)=>({lane,dueCount:due,hardOverdue:due})};
 const result=await retentionTick(port,"primary",{limit:32,maxBatches:4});assert.equal(result.removed,55);assert.equal(result.hardOverdue,0);assert.equal(result.initialHardOverdue,55);assert.equal(result.status,"NO_DUE_WORK");assert.deepEqual(sizes,[32,23]);
});
test("F015 F048 S040: uncertain delete is not replayed or marked successful",async()=>{
 let calls=0;const x=await retentionTick({retireDueOnce:async()=>{calls++;throw Error("uncertain")}},"primary",{limit:32,maxBatches:4});
 assert.equal(x.status,"UNKNOWN_DELETE_NO_REPLAY");assert.equal(calls,1);assert.equal(x.removed,0);
});
test("F015 S040: contradictory readback is not proof",async()=>{
 let calls=0;const x=await retentionTick({retireDueOnce:async()=>{calls++;return {lane:"primary",status:"COMMITTED",receiptId:"x",removed:1,hardOverdueBefore:1}},readIndependentReceipt:async()=>({lane:"private",status:"VERIFIED_COMMIT",receiptId:"x",removed:1,hardOverdueBefore:1})},"primary",{limit:32,maxBatches:4});
 assert.equal(x.status,"UNVERIFIED_DELETE_NO_REPLAY");assert.equal(calls,1);
});
test("UV020 S006 S019 S040: failed research sibling cannot block retention",async()=>{let ran=0;const result=await independentTicks({research:async()=>{throw Error("synthetic failure")},retention:async()=>{ran++;return "retention ran"}});check(ran===1&&result.research.status==="rejected"&&result.retention.status==="fulfilled")});
test("F003 F017 S018: explicit provider failures and internal persistence failure stay separate",()=>{for(const [httpStatus,expected] of [[204,"PROVIDER_NO_CONTENT"],[429,"PROVIDER_RATE_LIMIT"],[401,"PROVIDER_AUTH_REJECTION"],[403,"PROVIDER_AUTH_REJECTION"],[503,"PROVIDER_SERVER_ERROR"],[200,"ORIGINAL_NOT_BOUND"]])check(classifySource({reserved:true,httpStatus})===expected);check(classifySource({reserved:true,httpStatus:200,originalBound:true,originalVerified:true})==="ORIGINAL_BOUND");check(classifySource({reserved:true,httpStatus:204,originalBound:true})==="CONTRADICTORY_ORIGINAL_EVIDENCE");check(classifySource({reserved:true,persistenceUncertain:true,httpStatus:200})==="PERSISTENCE_UNCERTAIN_NO_REPLAY")});
test("F003 F010: not reserved, no replay, original window and budget floor",()=>{check(classifySource({reserved:false})==="NOT_RESERVED");check(reservationScreen(reserveFixture({reservationState:"UNCERTAIN"}))==="HOLD_NO_REPLAY");check(reservationScreen(reserveFixture({nowMs:1200000}))==="OUTSIDE_ORIGINAL_WINDOW");check(reservationScreen(reserveFixture({remainingUnits:1001}))==="HOLD_BUDGET");check(reservationScreen(reserveFixture({stop:true}))==="HOLD_SCOPE_OR_STOP")});

test("F033 W076 S024: reviewed 90/300/600/900 and zero margins are configurable, never a code default",()=>{
 for(const seconds of [0,90,300,600,900]){
  const {policy:p}=profile({reviewLeadSecondsByHorizon:{"T-24h":seconds,"T-6h":seconds,"T-90m":seconds}});
  const x=preFixture({timingPolicySha256:p.sha256,cutoffMs:1000000+seconds*1000});
  assert.equal(assessCandidate(x,p),seconds===0?"CUTOFF_ELAPSED":"REVIEW_LEAD_MISSED");
  assert.equal(assessCandidate({...x,cutoffMs:x.cutoffMs+1},p),"STANDALONE_PRE_CANDIDATE");
 }
});
test("F033 S004 S024: horizon-specific policy, immutable historical pin, no silent fallback",()=>{
 const {policy:p}=profile({reviewLeadSecondsByHorizon:{"T-24h":900,"T-6h":300,"T-90m":90}});
 for(const [horizon,expected] of [["T-24h","REVIEW_LEAD_MISSED"],["T-6h","STANDALONE_PRE_CANDIDATE"],["T-90m","STANDALONE_PRE_CANDIDATE"]])assert.equal(assessCandidate(preFixture({horizon,timingPolicySha256:p.sha256}),p),expected);
 assert.equal(assessCandidate(preFixture(),p),"HOLD_TIMING_POLICY_SCOPE");
 assert.equal(assessCandidate(preFixture(),undefined),"HOLD_TIMING_POLICY_SCOPE");
 assert.equal(assessCandidate(preFixture(),{...defaultFixture}),"HOLD_TIMING_POLICY_SCOPE");
 assert.throws(()=>{p.reviewLeadSecondsByHorizon["T-6h"]=0},TypeError);
});
test("F033 S024: future, expired, foreign, malformed and tampered policies cannot be used",()=>{
 const {policy:p}=profile({effectiveMs:950000});
 assert.equal(assessCandidate(preFixture({timingPolicySha256:p.sha256}),p),"HOLD_TIMING_POLICY_SCOPE");
 const expired=profile({validUntilMs:1000000}).policy;
 assert.equal(assessCandidate(preFixture({timingPolicySha256:expired.sha256}),expired),"HOLD_TIMING_POLICY_SCOPE");
 assert.equal(assessCandidate(preFixture({manifestSha256:"b".repeat(64)}),defaultFixture),"HOLD_TIMING_POLICY_SCOPE");
 assert.equal(assessCandidate(preFixture({plannedRequestMs:1000001}),defaultFixture),"HOLD_TIMING_POLICY_SCOPE");
 const x=profile();assert.throws(()=>loadTimingPolicy(x.bytes,"c".repeat(64)),/PIN_MISMATCH/);
 for(const bad of [-1,1.5,null,"300",Number.MAX_SAFE_INTEGER])assert.throws(()=>profile({reviewLeadSecondsByHorizon:{"T-24h":300,"T-6h":bad,"T-90m":300}}),/INVALID_TIMING_POLICY/);
});

test("S024 S025 S026 S040: worker ticks at configured cadence independently of diagnostic failure",async()=>{
 const c=new AbortController();const events=[];
 const x=await runLaneLoop({tick:async()=>{events.push("tick");return {status:"NO_DUE_WORK"}},intervalMs:17,signal:c.signal,report:()=>{throw Error("optional")},wait:async(ms)=>{events.push(ms);if(events.length===4)c.abort()}});
 assert.deepEqual(events,["tick",17,"tick",17]);assert.equal(x.status,"LANE_STOPPED");
});
test("F015 F048 S040: uncertain lane does not start another automatic tick",async()=>{
 const c=new AbortController();let calls=0;
 const x=await runLaneLoop({tick:async()=>{calls++;return {status:"UNKNOWN_DELETE_NO_REPLAY"}},intervalMs:13,signal:c.signal,wait:async()=>{throw Error("must not wait")}});
 assert.equal(calls,1);assert.equal(x.status,"LANE_HOLD_RECONCILIATION_REQUIRED");
});
test("S024 S040: no implicit worker configuration or resource bounds",async()=>{
 await assert.rejects(retentionTick({},"primary",{}),/INVALID_RETENTION_CONFIG/);
 await assert.rejects(runLaneLoop({tick:async()=>{},intervalMs:0,signal:new AbortController().signal,wait:async()=>{}}),/INVALID_WORKER_CONFIG/);
});

test("S019 S040: a known blocked row cannot stop future independently eligible retention wakes",async()=>{
 const c=new AbortController();let calls=0;const reports=[];
 const port={retireDueOnce:async(lane)=>{calls++;return {lane,status:"NO_DUE_DELETE",receiptId:null,removed:0,hardOverdueBefore:calls===1?1:0}},readFreshStatus:async(lane)=>({lane,dueCount:calls===1?1:0,hardOverdue:calls===1?1:0})};
 const x=await runRetentionWorker({port,lane:"primary",intervalMs:1,limit:4,maxBatches:1,signal:c.signal,report:r=>{reports.push(r.status);if(reports.length===2)c.abort()}});
 assert.deepEqual(reports,["RETENTION_HOLD","NO_DUE_WORK"]);assert.equal(calls,2);assert.equal(x.status,"LANE_STOPPED");
});

test("F026/F033 S024 S040: earlier source expiry does not veto preservation before both real boundaries",()=>{const x=preFixture({cutoffMs:1900000,sourceExpiryMs:1400000});assert.equal(assessPre(x),"STANDALONE_PRE_CANDIDATE");assert.equal(assessPre({...x,sourceExpiryMs:1300000}),"REVIEW_LEAD_MISSED");assert.equal(assessPre({...x,sourceExpiryMs:1000000}),"SOURCE_EXPIRY")});

test("UV020 F015 W067 H067 S040: backlog of 204 due originals drains at verified-progress speed, not polling speed",async()=>{
 const c=new AbortController(),waits=[],receipts=new Map(),reports=[];let due=204,serial=0;
 const port={retireDueOnce:async(lane,limit)=>{const removed=Math.min(due,limit);due-=removed;if(!removed)return {lane,status:"NO_DUE_DELETE",receiptId:null,removed:0,hardOverdueBefore:0};const receiptId="burst-"+(++serial),ack={lane,status:"COMMITTED",receiptId,removed,hardOverdueBefore:0};receipts.set(receiptId,ack);return ack},
 readIndependentReceipt:async(_lane,id)=>({...receipts.get(id),status:"VERIFIED_COMMIT"}),
 readFreshStatus:async lane=>({lane,dueCount:due,hardOverdue:0})};
 const result=await runLaneLoop({tick:()=>retentionTick(port,"primary",{limit:32,maxBatches:2}),intervalMs:60000,signal:c.signal,report:r=>reports.push(r),wait:async ms=>{waits.push(ms);if(ms===60000)c.abort()}});
 assert.deepEqual(waits,[0,0,0,60000]);assert.deepEqual(reports.map(x=>x.removed),[64,64,64,12]);assert.equal(due,0);assert.equal(result.status,"LANE_STOPPED");
});
test("F015 W067 S040: no-progress retention HOLD does not busy-spin and uncertain receipts stop",async()=>{
 const c=new AbortController(),waits=[];const result=await runLaneLoop({tick:async()=>({status:"RETENTION_REMAINS",removed:0}),intervalMs:29,signal:c.signal,wait:async ms=>{waits.push(ms);c.abort()}});
 assert.deepEqual(waits,[29]);assert.equal(result.status,"LANE_HOLD_RECONCILIATION_REQUIRED");
});

test("Timing policy decodes private bytes despite overridden Buffer methods",()=>{
 const {bytes,digest,policy}=profile();
 bytes.toString=()=>{throw Error("CALLER_DECODE")};bytes.valueOf=()=>{throw Error("CALLER_COPY")};
 assert.deepEqual(loadTimingPolicy(bytes,digest),policy);
});
