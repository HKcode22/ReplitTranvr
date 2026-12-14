import {test} from "node:test";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {loadTimingPolicy,assessPre as assessCandidate,classifySource,reservationScreen,retentionPlan,retentionTick,independentTicks} from "../server/collection/policy.mjs";
const manifest="a".repeat(64);
function profile(overrides={}){const bytes=Buffer.from(JSON.stringify({manifestSha256:manifest,effectiveMs:0,validUntilMs:10000000,reviewLeadSecondsByHorizon:{"T-24h":300,"T-6h":300,"T-90m":300},...overrides}));const digest=createHash("sha256").update(bytes).digest("hex");return {bytes,digest,policy:loadTimingPolicy(bytes,digest)}}
const defaultFixture=profile().policy;
function assessPre(x,p=defaultFixture){return assessCandidate(x,p)}
function check(condition){if(!condition)throw Error("ASSERTION_FAILED")}
function preFixture(overrides={}){return {manifestSha256:manifest,timingPolicySha256:defaultFixture.sha256,plannedRequestMs:900000,nowMs:1000000,cutoffMs:1600000,sourceAvailableMs:900000,sourceExpiryMs:9000000,horizon:"T-6h",identityVerified:true,rightsReviewed:true,prospectiveScopeVerified:true,t24Evidence:"VERIFIED_ABSENT",standaloneScopeReviewed:true,...overrides}}
function reserveFixture(overrides={}){return {nowMs:1000000,windowStartMs:900000,windowEndMs:1200000,stop:false,rightsReviewed:true,scopeVerified:true,hardOverdueCount:0,reservationState:"NEVER_RESERVED",units:2,remainingUnits:1002,protectedFloor:1000,...overrides}}
function retentionFixture(n=55){return Array.from({length:n},(_,i)=>({id:"synthetic-"+i,lane:"primary",earliestDeleteMs:100,hardDeadlineMs:200,deletionAuthorized:true,dependencyClosureVerified:true}))}
test("UV019/UV020 F033 W076 S024: exact 300s boundary; 600s is eligible, old 900s was not",()=>{check(defaultFixture.reviewLeadSecondsByHorizon["T-6h"]===300);check(assessPre(preFixture())==="STANDALONE_PRE_CANDIDATE");check(assessPre(preFixture({cutoffMs:1300000}))==="REVIEW_LEAD_MISSED");check(assessPre(preFixture({cutoffMs:1300001}))==="STANDALONE_PRE_CANDIDATE")});
test("F026 F027 S012 S029: T6 and T90 independently useful, no invented witness",()=>{for(const horizon of ["T-6h","T-90m"]){check(assessPre(preFixture({horizon}))==="STANDALONE_PRE_CANDIDATE");check(assessPre(preFixture({horizon,standaloneScopeReviewed:false}))==="STANDALONE_SCOPE_MISSING");check(assessPre(preFixture({horizon,t24Evidence:"UNKNOWN"}))==="T24_EVIDENCE_UNRESOLVED");check(assessPre(preFixture({horizon,t24Evidence:"VERIFIED_WITNESS",standaloneScopeReviewed:false}))==="PAIRED_PRE_CANDIDATE")}});
test("F026 S005: optional POST weather ADS-B never gate base PRE",()=>{check(assessPre(preFixture({post:"FAILED",weather:"MISSING",adsb:"UNAVAILABLE"}))==="STANDALONE_PRE_CANDIDATE")});
test("F026 F033: real cutoff, original availability, expiry and rights cannot be waived",()=>{check(assessPre(preFixture({cutoffMs:1000000}))==="CUTOFF_ELAPSED");check(assessPre(preFixture({sourceAvailableMs:1000001}))==="SOURCE_NOT_AS_OF");check(assessPre(preFixture({sourceExpiryMs:1000000}))==="SOURCE_EXPIRY");check(assessPre(preFixture({rightsReviewed:false}))==="HOLD_EVIDENCE_OR_SCOPE")});
test("UV020 F003 F010 F015 W067: 55 overdue originals block new reservation",()=>{check(reservationScreen(reserveFixture({hardOverdueCount:55}))==="HOLD_OVERDUE_RETENTION");check(reservationScreen(reserveFixture({hardOverdueCount:23}))==="HOLD_OVERDUE_RETENTION");check(reservationScreen(reserveFixture())==="CANDIDATE_ONLY_ATOMIC_RESERVATION_REQUIRED")});
test("F015 S040: no premature deletion, no deletion of unresolved dependencies",()=>{const rows=retentionFixture(2);rows[0].earliestDeleteMs=300;rows[0].hardDeadlineMs=400;rows[1].dependencyClosureVerified=false;const p=retentionPlan(rows,250,"primary");check(p.batchIds.length===0&&p.blockedCount===1&&p.hardOverdue===1)});
test("F015 W067 S040: 55 overdue drained as 32+23 with independent readback; fresh row stays",async()=>{let rows=retentionFixture();rows.push({id:"fresh",lane:"primary",earliestDeleteMs:500,hardDeadlineMs:600,deletionAuthorized:true,dependencyClosureVerified:true});let receipts=new Map(),sizes=[];const result=await retentionTick({readFresh:async()=>({rows,nowMs:250}),deleteDueOnce:async(_lane,ids)=>{sizes.push(ids.length);const receiptId="test-"+sizes.length;receipts.set(receiptId,ids);rows=rows.filter(x=>!ids.includes(x.id));return {status:"COMMITTED",receiptId}},readIndependentReceipt:async(_lane,id)=>({status:"VERIFIED_COMMIT",deletedIds:receipts.get(id)})},"primary");check(result.removed===55&&result.hardOverdue===0&&result.status==="NO_DUE_WORK");check(JSON.stringify(sizes)==="[32,23]");check(rows.length===1&&rows[0].id==="fresh")});
test("F015 F048 S040: uncertain delete is not replayed or marked successful",async()=>{let calls=0;const result=await retentionTick({readFresh:async()=>({rows:retentionFixture(),nowMs:250}),deleteDueOnce:async()=>{calls++;return {status:"UNKNOWN"}},readIndependentReceipt:async()=>{throw Error("MUST_NOT_READ")}},"primary");check(result.status==="UNKNOWN_DELETE_NO_REPLAY"&&calls===1&&result.removed===0)});
test("F015 S040: contradictory readback is not proof",async()=>{let calls=0;const result=await retentionTick({readFresh:async()=>({rows:retentionFixture(1),nowMs:250}),deleteDueOnce:async()=>{calls++;return {status:"COMMITTED",receiptId:"x"}},readIndependentReceipt:async()=>({status:"VERIFIED_COMMIT",deletedIds:["foreign"]})},"primary");check(result.status==="UNVERIFIED_DELETE_NO_REPLAY"&&calls===1)});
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
