import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash,generateKeyPairSync} from "node:crypto";
import {spawnSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {
 exactSourceDigestFromConfirm,protectedBranchSourceHostApproved,
 AUTO_DUE_SIGNED_SOURCE_CONFIRM,signedSourceSelectionFromConfirm,
 readBranchPinnedSignedSourceTrust,selectExactDueSignedQuery,selectEarliestDueSignedQuery,
 protectedBranchSourceExitCode,
 selectExactAuthenticatedSourceBatch
} from "../scripts/uv022-branch-source-runtime.mjs";
const code="a".repeat(40),digest="b".repeat(64);
const env=()=>({
 GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
 GITHUB_REF:"refs/heads/phase6b/uv022-clean-restart",
 GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml@refs/heads/phase6b/uv022-clean-restart",
 GITHUB_JOB:"protected-branch-signed-source-one-get",GITHUB_EVENT_NAME:"workflow_dispatch",
 GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"50722907050",GITHUB_SHA:code,
 UV022_SOURCE_SIGNED_CONFIRM:"UV022_ONE_SIGNED_SOURCE_"+digest,
 V39_P5_APPROVED_CODE_SHA:code,V39_P5_SOURCE_OWNER_APPROVED:"1",
 P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",P6_PRIVATE_SOURCE_TRANSPORT_APPROVED:"1",
 V39_PHASE5_FREEZE_SIGNED:"1",V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",
 V39_P5_SEVEN_REST_BUDGET_SIGNED:"1",V39_P5_REST_UNIT_PRICE_APPROVED:"1",
 V39_P5_SOURCE_DB_ROLE_REVIEWED:"1",V39_PHASE6_PROCESS_ARMED:"1",ADB_AUTO_COLLECT:"0",
 DATABASE_URL:"",V39_DATABASE_RUNTIME_URL:"",AERODATABOX_WEBHOOK_SECRET:"",
 RAPIDAPI_KEY:"",GITHUB_TOKEN:"",GH_TOKEN:""
});
test("I428/T425: strict exact branch-owned paid host, no main-identity spoof, reviewed SHA, first attempt and no auto-collect",()=>{
 assert.equal(protectedBranchSourceHostApproved(env(),code),true);
 assert.equal(exactSourceDigestFromConfirm(env().UV022_SOURCE_SIGNED_CONFIRM),digest);
 for(const [name,value] of [
  ["GITHUB_REF","refs/heads/main"],["GITHUB_WORKFLOW_REF","other"],
  ["GITHUB_JOB","clean-branch-readonly-probe"],["GITHUB_EVENT_NAME","schedule"],
  ["GITHUB_RUN_ATTEMPT","2"],["GITHUB_RUN_ID","00000"],
  ["GITHUB_SHA","c".repeat(40)],["V39_P5_APPROVED_CODE_SHA","c".repeat(40)],
  ["UV022_SOURCE_SIGNED_CONFIRM","UV022_ONE_SIGNED_SOURCE_other"],
  ["P6_PRIVATE_SOURCE_TRANSPORT_APPROVED","0"],
  ["V39_P5_SOURCE_OWNER_APPROVED","0"],["V39_PHASE5_FREEZE_SIGNED","0"],
  ["V39_PHASE5_SOURCE_RIGHTS_APPROVED","0"],["V39_P5_SEVEN_REST_BUDGET_SIGNED","0"],
  ["V39_P5_REST_UNIT_PRICE_APPROVED","0"],["V39_P5_SOURCE_DB_ROLE_REVIEWED","0"],
  ["V39_PHASE6_PROCESS_ARMED","0"],["ADB_AUTO_COLLECT","1"],
  ["DATABASE_URL","postgresql://other"],["AERODATABOX_WEBHOOK_SECRET","value"],
  ["RAPIDAPI_KEY","value"],["NODE_TLS_REJECT_UNAUTHORIZED","0"]
 ]){
  assert.equal(protectedBranchSourceHostApproved({...env(),[name]:value},code),false,name);
 }
 for(const x of ["UV022_ONE_SIGNED_SOURCE_","UV022_ONE_SIGNED_SOURCE_"+digest+"0",
  "UV022_ONE_SIGNED_SOURCE_"+digest.toUpperCase(),"UV022_SOURCE_ROLE_CATALOG_NO_PAID"])
  assert.equal(exactSourceDigestFromConfirm(x),null);
});
test("I428/T425: independently pinned public Ed25519 day/query trust cannot be forged by code SHA or rights drift",()=>{
 const day=generateKeyPairSync("ed25519").publicKey,query=generateKeyPairSync("ed25519").publicKey;
 const sha=x=>createHash("sha256").update(x).digest("hex");
 const pem=k=>k.export({type:"spki",format:"pem"});
 const pin=k=>sha(k.export({type:"spki",format:"der"}));
 const t={independentStudyTrustPinsApproved:true,
  expectedReaderSessionLogin:"phase6_private_reader_login_20261116",
  reviewedCodeSha:code,manifestSha256:"1".repeat(64),calendarSha256:"2".repeat(64),
  releaseSha256:"3".repeat(64),rightsSha256:"4".repeat(64),
  dayReviewerFingerprintSha256:pin(day),dayReviewerPublicKeyPem:pem(day),
  queryReviewerFingerprintSha256:pin(query),queryReviewerPublicKeyPem:pem(query)};
 const e={...env(),V39_P5_MANIFEST_SHA256:t.manifestSha256,
  V39_P5_RELEASE_SHA256:t.releaseSha256,V39_P5_RIGHTS_SHA256:t.rightsSha256,
  P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:Buffer.from(JSON.stringify(t)).toString("base64")};
 assert.deepEqual(readBranchPinnedSignedSourceTrust(e,code),t);
 for(const namespace of [1,2]){
  const scoped={...t,cycleNamespace:namespace};
  assert.deepEqual(readBranchPinnedSignedSourceTrust({...e,P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:Buffer.from(JSON.stringify(scoped)).toString("base64")},code),scoped);
 }
 for(const namespace of [0,3,"2",null]){
  const scoped={...t,cycleNamespace:namespace};
  assert.throws(()=>readBranchPinnedSignedSourceTrust({...e,P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:Buffer.from(JSON.stringify(scoped)).toString("base64")},code),/UV022_BRANCH_SOURCE/);
 }
 // OWNER OVERRIDE: current branch code still needs exact SHA approval;
 // the existing ORIGINAL study may carry its prior approved reviewedCodeSha.
 const inherited={...t,reviewedCodeSha:"c".repeat(40)};
 const inheritedEnv={...e,P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:
  Buffer.from(JSON.stringify(inherited)).toString("base64")};
 assert.equal(readBranchPinnedSignedSourceTrust(inheritedEnv,code).reviewedCodeSha,
  inherited.reviewedCodeSha);
 assert.throws(()=>readBranchPinnedSignedSourceTrust(e,"b".repeat(40)),/UV022_BRANCH_SOURCE/);
 assert.throws(()=>readBranchPinnedSignedSourceTrust({...e,V39_P5_RIGHTS_SHA256:"a".repeat(64)},code));
 for(const value of [{...t,independentStudyTrustPinsApproved:false},
  {...t,dayReviewerFingerprintSha256:"c".repeat(64)},
  {...t,reviewedCodeSha:"not-a-sha"},
  {...t,unapprovedSourceProvider:true}]){
  const x={...e,P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:Buffer.from(JSON.stringify(value)).toString("base64")};
  assert.throws(()=>readBranchPinnedSignedSourceTrust(x,code),/UV022_BRANCH_SOURCE/);
 }
});
test("I428/T425: single due digest from existing unspent source ledger, never pick an unrelated or repeated physical query",()=>{
 const due={status:"SOURCE_DUE_SELECTION_READ_ONLY",selected:2,providerCalls:0,
  databaseWrites:0,privateCandidates:[
   {queryDigestSha256:digest,runDayIndex:6,plannedStartMs:1,hardLatestMs:2},
   {queryDigestSha256:"c".repeat(64),runDayIndex:6,plannedStartMs:1,hardLatestMs:2}]};
 assert.equal(selectExactDueSignedQuery(due,digest),due.privateCandidates[0]);
 assert.equal(selectExactDueSignedQuery(due,"d".repeat(64)),null);
 assert.throws(()=>selectExactDueSignedQuery({...due,selected:3},digest));
 assert.throws(()=>selectExactDueSignedQuery({...due,providerCalls:1},digest));
 assert.throws(()=>selectExactDueSignedQuery({...due,
  privateCandidates:[due.privateCandidates[0],due.privateCandidates[0]]},digest),/DUPLICATE/);
});
test("I429/T426: unrelated source registry holds cannot strand independently authenticated original",()=>{
 const entry=()=>({opportunityId:digest,
  binding:{physicalRequestSha256:digest},
  maxResponseAndPersistSeconds:120,reviewNotAfterMs:Date.parse("2026-12-23T00:00:00Z")});
 const result=()=>({status:"SIGNED_SOURCE_BATCH_VERIFIED_NO_GO",selected:1,
  rejected:0,conflictingMembers:0,heldShards:3,providerCalls:0,databaseWrites:0,
  privateEntries:[entry()]});
 assert.equal(selectExactAuthenticatedSourceBatch(result(),digest).opportunityId,digest);
 assert.equal(selectExactAuthenticatedSourceBatch({...result(),heldShards:0},digest).opportunityId,digest);
 const adversarial=[
  {selected:0},{selected:2},{rejected:1},{conflictingMembers:1},
  {providerCalls:1},{databaseWrites:1},{privateEntries:[]},
  {privateEntries:[entry(),entry()]},{heldShards:-1},{heldShards:"3"},
  {status:"SIGNED_SOURCE_ROSTER_REJECTED"},
  {privateEntries:[{...entry(),opportunityId:"c".repeat(64)}]},
  {privateEntries:[{...entry(),binding:{physicalRequestSha256:"d".repeat(64)}}]},
  {privateEntries:[{...entry(),maxResponseAndPersistSeconds:3601}]},
  {privateEntries:[{...entry(),reviewNotAfterMs:Infinity}]}
 ];
 for(const patch of adversarial)
  assert.throws(()=>selectExactAuthenticatedSourceBatch({...result(),...patch},digest),
   /UV022_BRANCH_SOURCE/);
 assert.throws(()=>selectExactAuthenticatedSourceBatch(result(),"e".repeat(64)),
   /EXACT_SIGNED_IDENTITY/);
});
test("I428/T425: branch single-original paid entry cannot start outside GH protected host",()=>{
 const r=spawnSync(process.execPath,["scripts/uv022-branch-source-runtime.mjs","--once-signed-source"],{
  env:{PATH:process.env.PATH,HOME:process.env.HOME,...env(),GITHUB_SHA:"c".repeat(40)},
  encoding:"utf8",timeout:6000});
 assert.equal(r.status,2);assert.equal(r.stdout,"");
 assert.match(r.stderr,/UV022_BRANCH_SIGNED_SOURCE_REFUSED_NO_REPLAY/);
 assert.doesNotMatch(r.stderr,/postgres:\/\/|DATABASE_URL|AERODATABOX_API_KEY/);
});
test("I428/T425: new exact-source adapter has one signed-child selection and physical source execution, no duplicate queue/GET",()=>{
 const s=readFileSync("scripts/uv022-branch-source-runtime.mjs","utf8");
 assert.match(s,/readProductionDueSourceCandidates\(/);
 assert.match(s,/selectExactDueSignedQuery\(due,digest\)/);
 assert.match(s,/readProductionSignedSourceBatch\(/);
 assert.match(s,/selectExactAuthenticatedSourceBatch\(signed,digest\)/);
 assert.doesNotMatch(s,/signed\.heldShards!==0/);
 assert.match(s,/candidates:\[candidate\]/);
 assert.match(s,/signed\.privateEntries\.length!==1/);
 assert.match(s,/runProductionSourceChild\(/);
 assert.match(s,/readProductionSourceAdmission\(/);
 assert.match(s,/createProductionHttpOutcomeSink\(/);
 assert.doesNotMatch(s,/workflow_dispatch\(|gh workflow run|\bfetch\(/);
 assert.doesNotMatch(s,/\bINSERT INTO |\bCREATE TABLE |\bGRANT /);
});

test("I438/T435: one-due SOURCE selects the earliest existing signed query, no manual digest or license bypass",()=>{
 assert.equal(AUTO_DUE_SIGNED_SOURCE_CONFIRM,"UV022_DUE_SIGNED_SOURCE_ONE_AUTO");
 assert.deepEqual(signedSourceSelectionFromConfirm(AUTO_DUE_SIGNED_SOURCE_CONFIRM),{kind:"due-one"});
 assert.deepEqual(signedSourceSelectionFromConfirm("UV022_ONE_SIGNED_SOURCE_"+digest),{kind:"exact",digest});
 assert.equal(signedSourceSelectionFromConfirm("UV022_DUE_SIGNED_SOURCE_ONE_AUTO "),null);
 assert.equal(signedSourceSelectionFromConfirm("UV022_DUE_SIGNED_SOURCE_ALL_AUTO"),null);
 assert.equal(protectedBranchSourceHostApproved({
  ...env(),UV022_SOURCE_SIGNED_CONFIRM:AUTO_DUE_SIGNED_SOURCE_CONFIRM},code),true);
 for(const [key,bad] of [["V39_PHASE5_SOURCE_RIGHTS_APPROVED","0"],
  ["V39_P5_SEVEN_REST_BUDGET_SIGNED","0"],
  ["V39_P5_SOURCE_OWNER_APPROVED","0"],
  ["GITHUB_REF","refs/heads/main"],["GITHUB_RUN_ATTEMPT","2"]]){
  assert.equal(protectedBranchSourceHostApproved({...env(),
   UV022_SOURCE_SIGNED_CONFIRM:AUTO_DUE_SIGNED_SOURCE_CONFIRM,[key]:bad},code),false,key);
 }
 const make=(sha,start,deadline)=>({queryDigestSha256:sha,runDayIndex:5,
  plannedStartMs:start,hardLatestMs:deadline,state:"PREPARED"});
 const later=make("c".repeat(64),1000,9000);
 const earliest=make(digest,1500,5000);
 const middle=make("d".repeat(64),1100,6000);
 const due={status:"SOURCE_DUE_SELECTION_READ_ONLY",providerCalls:0,databaseWrites:0,
  selected:3,privateCandidates:[later,middle,earliest]};
 assert.deepEqual(selectEarliestDueSignedQuery(due),earliest);
 assert.equal(selectEarliestDueSignedQuery({...due,selected:0,privateCandidates:[]}),null);
 for(const bad of [
  {...due,providerCalls:1},
  {...due,selected:4},
  {...due,privateCandidates:[earliest,earliest,earliest]},
  {...due,privateCandidates:[earliest,middle,{...later,queryDigestSha256:"invalid"}]},
  {...due,privateCandidates:[earliest,middle,{...later,hardLatestMs:1000}]},
  {...due,privateCandidates:[earliest,middle,{...later,runDayIndex:32}]},
  {...due,privateCandidates:[earliest,middle,{...later,state:"PAID_REPLAYED"}]}
 ])assert.throws(()=>selectEarliestDueSignedQuery(bad),/UV022_BRANCH_SOURCE/);
 const src=readFileSync("scripts/uv022-branch-source-runtime.mjs","utf8");
 assert.match(src,/selection\.kind==="due-one"/);
 assert.match(src,/selectEarliestDueSignedQuery\(due\)/);
 assert.match(src,/readProductionSignedSourceBatch\(/);
 assert.match(src,/selectExactAuthenticatedSourceBatch\(signed,digest\)/);
 assert.match(src,/runProductionSourceChild\(/);
 assert.doesNotMatch(src,/gh workflow run|gh api -X POST|\bsetInterval\(/);
});

test("I438/T435: empty automatic SOURCE wake exits normally, but explicit missing/unknown/HTTP204 never masquerade as no work",()=>{
 assert.equal(protectedBranchSourceExitCode({status:"SOURCE_AUTO_NO_DUE_READONLY_NO_GET",
  originalVerified:false,providerCalls:0,phase6PaidGoCertifiedHere:false}),0);
 assert.equal(protectedBranchSourceExitCode({status:"SOURCE_ORIGINAL_VERIFIED",
  originalVerified:true}),0);
 for(const bad of [
  {status:"EXACT_SIGNED_QUERY_NOT_CURRENTLY_DUE_NO_GET",originalVerified:false,
   providerCalls:0,phase6PaidGoCertifiedHere:false},
  {status:"SOURCE_AUTO_NO_DUE_READONLY_NO_GET",originalVerified:false,
   providerCalls:1,phase6PaidGoCertifiedHere:false},
  {status:"SOURCE_AUTO_NO_DUE_READONLY_NO_GET",originalVerified:false,
   providerCalls:0,phase6PaidGoCertifiedHere:true},
  {status:"SOURCE_HTTP204_NO_ORIGINAL",originalVerified:false,providerCallsObserved:1},
  {status:"SOURCE_RESERVATION_UNKNOWN_NO_REPLAY",originalVerified:false},
  {status:"HOLD_SCOPE_OR_STOP",originalVerified:false},
  undefined
 ])assert.equal(protectedBranchSourceExitCode(bad),2);
});

test("the preflight runs the paid job's checks and returns before any request",async()=>{
 const m=await import("../scripts/uv022-branch-source-runtime.mjs");
 const {readFileSync}=await import("node:fs");
 assert.deepEqual(m.signedSourceSelectionFromConfirm(m.SOURCE_PREFLIGHT_CONFIRM),{kind:"preflight"});
 const src=readFileSync(new URL("../scripts/uv022-branch-source-runtime.mjs",import.meta.url),"utf8");
 const at=src.indexOf('selection.kind==="preflight"'),get=src.indexOf("runProductionSourceChild({");
 assert.ok(at>0&&get>at);
 assert.equal(m.protectedBranchSourceExitCode({status:"SOURCE_PREFLIGHT_GATES_OPEN_NO_PROVIDER",providerCalls:0}),0);
 assert.equal(m.protectedBranchSourceExitCode({status:"SOURCE_PREFLIGHT_GATES_OPEN_NO_PROVIDER",providerCalls:1}),2);
 const open=m.sourceGatesNotMet({V39_PHASE6_PROCESS_ARMED:"yes",AERODATABOX_API_KEY:"secret-value"});
 assert.ok(open.includes("V39_PHASE6_PROCESS_ARMED"));
 assert.ok(!JSON.stringify(open).includes("secret-value"));
});
