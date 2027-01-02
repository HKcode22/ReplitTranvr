import {RELEASE_REF} from "./uv022-release-branch.mjs";
import {protectedUv022WorkflowRefApproved} from "./uv022-branch-workflow-identity.mjs";
// UV022 branch-owned exact one-signed-original SOURCE child (Stage A).
// Reuses the existing Phase5 database reservation, right/STOP/budget guard,
// externally signed private SOURCE packets and provider/HTTP custody sink.
// No new scheduler/provider/database, no replay and no main-identity spoofing.
// This entrypoint CANNOT be admitted by a GitHub workflow that is not the
// existing registered default workflow dispatched at the clean-branch ref.
import {createHash,createPublicKey} from "node:crypto";
import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";
import {loadProtectedRolePlan,createProtectedRuntimePorts} from "../server/collection/protected-runtime.mjs";
import {readProductionDueSourceCandidates,readProductionSourceAdmission,runProductionSourceChild,createProductionHttpOutcomeSink} from "../server/collection/production.mjs";
import {readProductionSignedSourceBatch} from "../server/collection/signed-day.mjs";
import {isAcknowledgedSourceNoContent} from "./uv022-source-runtime.mjs";
import {loadDispatchTiming} from "./uv022-dispatch-timing.mjs";
import {setTimeout as sleep} from "node:timers/promises";

const BRANCH=RELEASE_REF;
const WORKFLOW="HKcode22/ReplitTranvr/.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml@"+BRANCH;
const GATE="UV022_ONE_SIGNED_SOURCE_";
const sha40=x=>typeof x==="string"&&/^[0-9a-f]{40}$/.test(x);
const sha64=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x);
const fail=c=>{throw Error("UV022_BRANCH_SOURCE_"+c)};
export const exactSourceDigestFromConfirm=x=>
 typeof x==="string"&&new RegExp("^"+GATE+"([0-9a-f]{64})$").test(x)?x.slice(GATE.length):null;
// The existing workflow can request ONE earliest already-due signed query
// without requiring an operator to manually look up an opaque digest.
// This is a selector only, never an extra approval, scheduler or provider.
export const AUTO_DUE_SIGNED_SOURCE_CONFIRM="UV022_DUE_SIGNED_SOURCE_ONE_AUTO";
// Requests planned for the same instant may share one job (at most four):
// the confirm then lists their digests, separated by dots.
export const sourceGroupFromConfirm=x=>{
 if(typeof x!=="string"||!x.startsWith(GATE))return null;
 const d=x.slice(GATE.length).split(".");
 return d.length>1&&d.length<=4&&d.every(sha64)&&new Set(d).size===d.length?Object.freeze(d):null;
};
// Every check of the paid job, up to but never including a request.
export const SOURCE_PREFLIGHT_CONFIRM="UV022_SOURCE_PREFLIGHT_NO_PROVIDER";
export const signedSourceSelectionFromConfirm=x=>
 sourceGroupFromConfirm(x)!==null?
  Object.freeze({kind:"group",digests:sourceGroupFromConfirm(x)}):
 x===SOURCE_PREFLIGHT_CONFIRM?
  Object.freeze({kind:"preflight"}):
 x===AUTO_DUE_SIGNED_SOURCE_CONFIRM?
  Object.freeze({kind:"due-one"}):
  exactSourceDigestFromConfirm(x)!==null?
   Object.freeze({kind:"exact",digest:exactSourceDigestFromConfirm(x)}):null;
export const protectedBranchSourceHostApproved=(e,sha)=>!!e&&sha40(sha)&&
 e.GITHUB_ACTIONS==="true"&&e.GITHUB_REPOSITORY==="HKcode22/ReplitTranvr"&&
 e.GITHUB_REF===BRANCH&&protectedUv022WorkflowRefApproved(e,WORKFLOW)&&
 e.GITHUB_JOB==="protected-branch-signed-source-one-get"&&e.GITHUB_EVENT_NAME==="workflow_dispatch"&&
 e.GITHUB_RUN_ATTEMPT==="1"&&/^[1-9][0-9]{4,24}$/.test(e.GITHUB_RUN_ID??"")&&
 e.GITHUB_SHA===sha&&e.V39_P5_APPROVED_CODE_SHA===sha&&
 signedSourceSelectionFromConfirm(e.UV022_SOURCE_SIGNED_CONFIRM)!==null&&
 e.V39_P5_SOURCE_OWNER_APPROVED==="1"&&
 e.P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED==="1"&&e.P6_PRIVATE_SOURCE_TRANSPORT_APPROVED==="1"&&
 e.V39_PHASE5_FREEZE_SIGNED==="1"&&e.V39_PHASE5_SOURCE_RIGHTS_APPROVED==="1"&&
 e.V39_P5_SEVEN_REST_BUDGET_SIGNED==="1"&&e.V39_P5_REST_UNIT_PRICE_APPROVED==="1"&&
 e.V39_P5_SOURCE_DB_ROLE_REVIEWED==="1"&&
 e.V39_PHASE6_PROCESS_ARMED==="1"&&e.ADB_AUTO_COLLECT==="0"&&
 e.NODE_TLS_REJECT_UNAUTHORIZED!=="0"&&
 ![e.DATABASE_URL,e.V39_DATABASE_RUNTIME_URL,e.AERODATABOX_WEBHOOK_SECRET,
   e.RAPIDAPI_KEY,e.GH_TOKEN,e.GITHUB_TOKEN].some(Boolean);

const SHA256=x=>createHash("sha256").update(x).digest("hex");
const trustKeys=["independentStudyTrustPinsApproved","expectedReaderSessionLogin",
 "reviewedCodeSha","manifestSha256","calendarSha256","releaseSha256","rightsSha256",
 "dayReviewerFingerprintSha256","dayReviewerPublicKeyPem",
 "queryReviewerFingerprintSha256","queryReviewerPublicKeyPem"];
export function readBranchPinnedSignedSourceTrust(e,sha){
 if(!sha40(sha)||!e||e.GITHUB_SHA!==sha||
    e.P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED!=="1")
  fail("STUDY_APPROVAL_HOLD");
 const raw=e.P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64;
 if(typeof raw!=="string"||raw.length<16||raw.length>16000||
  !/^[A-Za-z0-9+/]+={0,2}$/.test(raw))fail("TRUST_REQUIRED");
 const bytes=Buffer.from(raw,"base64");
 if(bytes.length>12000||bytes.toString("base64")!==raw)fail("TRUST_ENCODING");
 let t;try{t=JSON.parse(bytes.toString("utf8"))}catch{fail("TRUST_JSON")}
 if(!t||typeof t!=="object"||Array.isArray(t)||
   Object.keys(t).sort().join("|")!==(Object.hasOwn(t,"cycleNamespace")?[...trustKeys,"cycleNamespace"]:trustKeys.slice()).sort().join("|")||
   (Object.hasOwn(t,"cycleNamespace")&&![1,2].includes(t.cycleNamespace))||
   // Owner-approved legacy original-main reviewer custody is reused only here.
    // Current UV022 CODE approval remains independently SHA-bound in the
    // existing protected SOURCE/PRE/PREPARE host gates. The immutable
    // original study's signer keys, manifest, release and rights stay pinned.
    t.independentStudyTrustPinsApproved!==true||!sha40(t.reviewedCodeSha)||
   !/^phase6_private_reader_login_[a-z0-9_]{6,50}$/.test(t.expectedReaderSessionLogin??"")||
   t.manifestSha256!==e.V39_P5_MANIFEST_SHA256||
   t.releaseSha256!==e.V39_P5_RELEASE_SHA256||
   t.rightsSha256!==e.V39_P5_RIGHTS_SHA256||
   !["manifestSha256","calendarSha256","releaseSha256","rightsSha256",
     "dayReviewerFingerprintSha256","queryReviewerFingerprintSha256"].every(k=>sha64(t[k])))
  fail("STUDY_SCOPE_DRIFT");
 for(const k of ["day","query"]){
  const pem=t[k+"ReviewerPublicKeyPem"];
  if(typeof pem!=="string"||pem.length>4096||
   !pem.startsWith("-----BEGIN PUBLIC KEY-----"))fail("REVIEWER_KEY");
  try{
   const key=createPublicKey(pem);
   if(key.asymmetricKeyType!=="ed25519"||
    SHA256(key.export({type:"spki",format:"der"}))!==t[k+"ReviewerFingerprintSha256"])
     fail("REVIEWER_KEY_PIN");
  }catch{fail("REVIEWER_KEY_PIN")}
 }
 return Object.freeze(t);
}

// The source SQL query itself selects only not-yet-reserved, current,
// one-physical-GET entries under already-approved manifest/rights/budget.
// The GitHub confirm is ONLY a selector, never proof of paid authority.
// A missing, duplicated or wrong digest is a hold, not a new query to create.

// The underlying SQL gives this bounded page in hard-deadline order.
// Verify its rows again in the protected JS caller and choose the minimum
// deterministically, even if a future SQL change changes row order.
// A duplicate digest is an integrity hold, not permission to use first-match.
export function selectEarliestDueSignedQuery(due){
 if(due?.status!=="SOURCE_DUE_SELECTION_READ_ONLY"||
  due.providerCalls!==0||due.databaseWrites!==0||
  !Number.isSafeInteger(due.selected)||due.selected<0||due.selected>96||
  !Array.isArray(due.privateCandidates)||
  due.privateCandidates.length!==due.selected)
  fail("DUE_READBACK_INVALID");
 const seen=new Set();
 for(const q of due.privateCandidates){
  if(!sha64(q?.queryDigestSha256)||seen.has(q.queryDigestSha256)||
   !Number.isSafeInteger(q.runDayIndex)||q.runDayIndex<1||q.runDayIndex>31||
   !Number.isSafeInteger(q.plannedStartMs)||q.plannedStartMs<0||
   !Number.isSafeInteger(q.hardLatestMs)||q.hardLatestMs<=q.plannedStartMs||
   !["PREPARED","ACTIVE"].includes(q.state))
   fail("DUE_QUERY_AMBIGUOUS_NO_REPLAY");
  seen.add(q.queryDigestSha256);
 }
 return [...due.privateCandidates].sort((a,b)=>
  a.hardLatestMs-b.hardLatestMs||
  a.plannedStartMs-b.plannedStartMs||
  a.queryDigestSha256.localeCompare(b.queryDigestSha256))[0]??null;
}

export function selectExactDueSignedQuery(due,digest){
 if(!sha64(digest)||due?.status!=="SOURCE_DUE_SELECTION_READ_ONLY"||
    due.providerCalls!==0||due.databaseWrites!==0||
    !Number.isSafeInteger(due.selected)||due.selected<0||due.selected>96||
    !Array.isArray(due.privateCandidates)||due.privateCandidates.length!==due.selected)
   fail("DUE_READBACK_INVALID");
 const matches=due.privateCandidates.filter(x=>x?.queryDigestSha256===digest);
 if(matches.length>1)fail("DUPLICATE_SIGNED_QUERY_NO_REPLAY");
 return matches.length===1?matches[0]:null;
}

// This is an exact one-child evidence projection, NOT a second right to
// issue a paid request. Unrelated unavailable sibling registries are a
// distinct missingness metric and cannot invalidate this signed child.
export function selectExactAuthenticatedSourceBatch(signed,digest){
 if(!sha64(digest)||signed?.status!=="SIGNED_SOURCE_BATCH_VERIFIED_NO_GO"||
  signed.providerCalls!==0||signed.databaseWrites!==0||
  signed.selected!==1||signed.rejected!==0||signed.conflictingMembers!==0||
  !Number.isSafeInteger(signed.heldShards)||signed.heldShards<0||
  !Array.isArray(signed.privateEntries)||signed.privateEntries.length!==1)
  fail("EXACT_SIGNED_SOURCE_NOT_PROVED_NO_REPLAY");
 const entry=signed.privateEntries[0];
 if(entry?.opportunityId!==digest||
   entry?.binding?.physicalRequestSha256!==digest||
   !Number.isSafeInteger(entry.maxResponseAndPersistSeconds)||
   entry.maxResponseAndPersistSeconds<1||entry.maxResponseAndPersistSeconds>3600||
   !Number.isFinite(entry.reviewNotAfterMs))
  fail("EXACT_SIGNED_IDENTITY_DRIFT_NO_REPLAY");
 return entry;
}

export async function runProtectedBranchSignedSourceOnce(env=process.env){
 const code=execFileSync("git",["rev-parse","HEAD"],{
  encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:5000}).trim();
 if(!protectedBranchSourceHostApproved(env,code))fail("OWNER_HOST_NO_GO");
 const requiredPins=["V39_P5_MANIFEST_SHA256","V39_P5_RELEASE_SHA256","V39_P5_RIGHTS_SHA256",
  "V39_P5_PROVIDER_CONTRACT_SHA256","V39_P5_VERIFIED_PROVIDER_RANGE_EVIDENCE_SHA256",
  "P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256"];
 if(!requiredPins.every(k=>sha64(env[k]))||
    !/^[1-9][0-9]{0,2}$/.test(env.V39_P5_VERIFIED_PROVIDER_MAX_RANGE_MINUTES??"")||
    !env.AERODATABOX_API_KEY||!env.V39_P5_SOURCE_DATABASE_URL||!env.P6_PRIVATE_READER_DATABASE_URL)
   fail("SCOPED_AUTHORITY_MISSING");
 const keys=["GITHUB_ACTIONS","GITHUB_REPOSITORY","GITHUB_REF","GITHUB_WORKFLOW_REF",
  "GITHUB_JOB","GITHUB_EVENT_NAME","GITHUB_RUN_ATTEMPT","GITHUB_RUN_ID","GITHUB_SHA",
  "UV022_SOURCE_SIGNED_CONFIRM","V39_P5_APPROVED_CODE_SHA","V39_P5_SOURCE_OWNER_APPROVED",
  "P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED","P6_PRIVATE_SOURCE_TRANSPORT_APPROVED",
  "V39_PHASE5_FREEZE_SIGNED","V39_PHASE5_SOURCE_RIGHTS_APPROVED",
  "V39_P5_SEVEN_REST_BUDGET_SIGNED","V39_P5_REST_UNIT_PRICE_APPROVED",
  "V39_P5_SOURCE_DB_ROLE_REVIEWED","V39_PHASE6_PROCESS_ARMED","ADB_AUTO_COLLECT",
  "NODE_TLS_REJECT_UNAUTHORIZED","DATABASE_URL","V39_DATABASE_RUNTIME_URL",
  "AERODATABOX_API_KEY","AERODATABOX_WEBHOOK_SECRET","RAPIDAPI_KEY","GH_TOKEN",
  "GITHUB_TOKEN","UV022_PROTECTED_ROLE_PLAN_BASE64","UV022_PROTECTED_ROLE_PLAN_SHA256",
  "P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64","V39_P5_SOURCE_DATABASE_URL","P6_PRIVATE_READER_DATABASE_URL",
  ...requiredPins,"V39_P5_VERIFIED_PROVIDER_MAX_RANGE_MINUTES"];
 const pinned=keys.map(k=>env[k]),stable=()=>protectedBranchSourceHostApproved(env,code)&&
  keys.every((k,i)=>env[k]===pinned[i]);
 const trust=readBranchPinnedSignedSourceTrust(env,code);
 const body=env.UV022_PROTECTED_ROLE_PLAN_BASE64,pin=env.UV022_PROTECTED_ROLE_PLAN_SHA256;
 if(typeof body!=="string"||body.length<136||body.length>350000||
   !/^[A-Za-z0-9+/]+={0,2}$/.test(body)||!sha64(pin))
  fail("ROLE_PLAN_REQUIRED");
 const bytes=Buffer.from(body,"base64");
 if(bytes.toString("base64")!==body||SHA256(bytes)!==pin)fail("ROLE_PLAN_ENCODING");
 const plan=loadProtectedRolePlan(bytes,pin),limits=plan.sourceLimits;
 if(plan.reviewedCodeSha!==code||!limits||
  limits.manifestSha256!==trust.manifestSha256||
  limits.rightsSha256!==trust.rightsSha256||
  Date.parse(limits.rightsNotAfterUtc)<=Date.now()||
  plan.roles?.DAY_READER?.databaseUrlEnv!=="P6_PRIVATE_READER_DATABASE_URL"||
  plan.roles.DAY_READER.expectedLogin!==trust.expectedReaderSessionLogin||
  plan.roles?.SOURCE_WRITE?.databaseUrlEnv!=="V39_P5_SOURCE_DATABASE_URL"||
  plan.roles?.HTTP_RECEIPT_READER?.databaseUrlEnv!=="V39_P5_SOURCE_DATABASE_URL")
  fail("EXACT_ROLE_STUDY_SCOPE");
 const scope={githubRunId:env.GITHUB_RUN_ID,
  providerContractSha256:env.V39_P5_PROVIDER_CONTRACT_SHA256,
  rangeEvidenceSha256:env.V39_P5_VERIFIED_PROVIDER_RANGE_EVIDENCE_SHA256,
  conditionalProtocolSha256:env.P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256,
  maxRangeMinutes:Number(env.V39_P5_VERIFIED_PROVIDER_MAX_RANGE_MINUTES),
  limits:Object.freeze({...limits})};
 const names=["SOURCE_WRITE","DAY_READER","HTTP_RECEIPT_READER"];
 const ports=createProtectedRuntimePorts({plan,actualCodeSha:code,
  env:{V39_P5_SOURCE_DATABASE_URL:env.V39_P5_SOURCE_DATABASE_URL,
   P6_PRIVATE_READER_DATABASE_URL:env.P6_PRIVATE_READER_DATABASE_URL}});
 const controller=new AbortController(),abort=()=>controller.abort();
 const lead=loadDispatchTiming().sourceLeadSeconds;
 const timer=setTimeout(abort,(lead+420)*1000);
 process.once("SIGTERM",abort);process.once("SIGINT",abort);
 try{
  const signal=controller.signal;
  const commissioned=async()=>!signal.aborted&&stable()&&
   await ports.commission(names)===true&&!signal.aborted&&stable();
  if(!await commissioned())fail("RESTRICTED_ROLE_COMMISSION_HOLD");
  const source=ports.get("SOURCE_WRITE"),reader=ports.get("DAY_READER"),
   receipt=ports.get("HTTP_RECEIPT_READER");
  const selection=signedSourceSelectionFromConfirm(env.UV022_SOURCE_SIGNED_CONFIRM);
  if(!selection)fail("SOURCE_SELECTION_SCOPE");
  const due=await readProductionDueSourceCandidates({pool:source,
   manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,
   releaseSha256:trust.releaseSha256,
   providerContractSha256:env.V39_P5_PROVIDER_CONTRACT_SHA256,
   githubRunId:env.GITHUB_RUN_ID,prearmLeadSeconds:lead,limit:96});
  if(!stable()||signal.aborted)fail("PREARM_OWNER_DRIFT_NO_REPLAY");
  // Returns before any signed packet, reservation or provider call.
  if(selection.kind==="preflight")return Object.freeze({
   status:"SOURCE_PREFLIGHT_GATES_OPEN_NO_PROVIDER",dueNow:due.privateCandidates.length,
   originalVerified:false,providerCalls:0,phase6PaidGoCertifiedHere:false});
  const liveAdmission=async binding=>!signal.aborted&&stable()&&
   await commissioned()&&
   await readProductionSourceAdmission({pool:source,binding,signal})===true&&
   !signal.aborted&&stable();
  const outcomeSink=createProductionHttpOutcomeSink({
   kind:"SOURCE",writerPool:source,readerPool:receipt,assertCommissioned:commissioned});
  const runCandidate=async candidate=>{
  if(!candidate)return Object.freeze({status:selection.kind==="due-one"?
   "SOURCE_AUTO_NO_DUE_READONLY_NO_GET":"EXACT_SIGNED_QUERY_NOT_CURRENTLY_DUE_NO_GET",
   originalVerified:false,providerCalls:0,phase6PaidGoCertifiedHere:false});
  const digest=candidate.queryDigestSha256;
  const signed=await readProductionSignedSourceBatch({pool:reader,trust,
   runDayIndex:candidate.runDayIndex,scope,candidates:[candidate]});
  // ReadSignedDay authenticates the entire current signed index. Its
  // batch reports heldShards for *unrelated* source registry peers. The
  // exact one signed digest below remains independently admissible when
  // its own packet and physical binding were unambiguously verified.
  // Never erase held sibling evidence or waive a missing/conflicting
  // selected packet; the real SQL STOP/rights/retention guard still applies.
  const entry=selectExactAuthenticatedSourceBatch(signed,digest);
  if(!stable()||signal.aborted)
   fail("EXACT_SIGNED_IDENTITY_DRIFT_NO_REPLAY");
  const result=await runProductionSourceChild({binding:entry.binding,pool:source,
   credential:env.AERODATABOX_API_KEY,assertCommissioned:commissioned,
   prearmAdmission:liveAdmission,liveAdmission,recordOutcomeOnce:outcomeSink,
   maxResponseAndPersistSeconds:entry.maxResponseAndPersistSeconds,
   pacingHeadroomSeconds:limits.pacingHeadroomSeconds,
   signal,reviewNotAfterMs:entry.reviewNotAfterMs,waitForDispatch:true});
  const status=typeof result?.status==="string"&&/^[A-Z][A-Z0-9_]{1,95}$/.test(result.status)?
   result.status:"RESULT_INVALID_NO_REPLAY";
  const noContent=isAcknowledgedSourceNoContent(result);
  return Object.freeze({
   status,originalVerified:result?.originalVerified===true,
   // The fixed code for a held read; without it the group report cannot say why.
   ...(/^[A-Z0-9_]{1,40}$/.test(result?.reason??"")?{reason:result.reason}:{}),
   sourceNoContentAcknowledged:noContent,
   missingOriginal:result?.originalVerified!==true,
   physicalSourceResultReadbackNotScientificAcceptance:true,
   temporarySourceCustodyFollowsExistingExpiry:true,
   packetBRequiredForPaidSource:false,
   cutoffRequiredForScientificPre:true,
   providerCallsObserved:typeof result?.providerCalls==="number"?result.providerCalls:null,
   phase6PaidGoCertifiedHere:false
  });
  };
  if(selection.kind!=="group")return await runCandidate(selection.kind==="due-one"?
   selectEarliestDueSignedQuery(due):selectExactDueSignedQuery(due,selection.digest));
  // Each member keeps its own signed verification, prearm and single GET.
  // A held member never cancels the others; starts are staggered because
  // the restricted pools are small.
  const settled=await Promise.allSettled(selection.digests.map(async(digest,i)=>{
   await sleep(i*2000,undefined,{signal});
   return runCandidate(selectExactDueSignedQuery(due,digest));
  }));
  return summarizeSourceGroup(settled);
 }finally{
  clearTimeout(timer);process.removeListener("SIGTERM",abort);
  process.removeListener("SIGINT",abort);abort();await ports.close();
 }
}
export function summarizeSourceGroup(settled){
 const members=settled.map(x=>x.status==="fulfilled"?x.value.status:"MEMBER_HELD_NO_REPLAY");
 const verified=settled.filter(x=>x.status==="fulfilled"&&x.value.originalVerified===true).length;
 // Fixed codes only; a rejected member's error is never read.
 const reasons=[...new Set(settled.map(x=>x.status==="fulfilled"?x.value.reason:undefined).filter(x=>/^[A-Z0-9_]{1,40}$/.test(x??"")))].sort();
 return Object.freeze({...(reasons.length?{memberReasons:Object.freeze(reasons)}:{}),status:verified===settled.length&&verified>0?"SOURCE_GROUP_COMPLETE":"SOURCE_GROUP_INCOMPLETE",
  originalVerified:verified===settled.length&&verified>0,selected:settled.length,verified,
  memberStatuses:Object.freeze(members),phase6PaidGoCertifiedHere:false});
}
// Idle automatic selection is an expected no-work tick, not an incident.
// Explicitly requested missing digest, incomplete custody, provider HTTP204,
// unknown writes, STOP and authorizer failures remain nonzero/no-replay.
export function protectedBranchSourceExitCode(r){
 if(r?.originalVerified===true)return 0;
 if(r?.status==="SOURCE_PREFLIGHT_GATES_OPEN_NO_PROVIDER"&&r.providerCalls===0)return 0;
 return r?.status==="SOURCE_AUTO_NO_DUE_READONLY_NO_GET"&&
  r?.originalVerified===false&&r?.providerCalls===0&&
  r?.phase6PaidGoCertifiedHere===false?0:2;
}
// Names of the switches and pins that would refuse the paid job; never values.
export function sourceGatesNotMet(e){
 const one=["V39_P5_SOURCE_OWNER_APPROVED","P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED",
  "P6_PRIVATE_SOURCE_TRANSPORT_APPROVED","V39_PHASE5_FREEZE_SIGNED","V39_PHASE5_SOURCE_RIGHTS_APPROVED",
  "V39_P5_SEVEN_REST_BUDGET_SIGNED","V39_P5_REST_UNIT_PRICE_APPROVED","V39_P5_SOURCE_DB_ROLE_REVIEWED",
  "V39_PHASE6_PROCESS_ARMED"].filter(k=>e[k]!=="1");
 const pins=["V39_P5_MANIFEST_SHA256","V39_P5_RELEASE_SHA256","V39_P5_RIGHTS_SHA256",
  "V39_P5_PROVIDER_CONTRACT_SHA256","V39_P5_VERIFIED_PROVIDER_RANGE_EVIDENCE_SHA256",
  "P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256"].filter(k=>!sha64(e[k]));
 const present=["AERODATABOX_API_KEY","V39_P5_SOURCE_DATABASE_URL","P6_PRIVATE_READER_DATABASE_URL"].filter(k=>!e[k]);
 const range=/^[1-9][0-9]{0,2}$/.test(e.V39_P5_VERIFIED_PROVIDER_MAX_RANGE_MINUTES??"")?[]:["V39_P5_VERIFIED_PROVIDER_MAX_RANGE_MINUTES"];
 const code=e.V39_P5_APPROVED_CODE_SHA===e.GITHUB_SHA?[]:["V39_P5_APPROVED_CODE_SHA"];
 return [...one,...pins,...present,...range,...code];
}
async function main(){
 if(process.argv.length!==3||process.argv[2]!=="--once-signed-source")fail("USAGE_NO_GO");
 const preflight=process.env.UV022_SOURCE_SIGNED_CONFIRM===SOURCE_PREFLIGHT_CONFIRM;
 if(preflight)console.log(JSON.stringify({status:"SOURCE_PREFLIGHT_SWITCHES",notMet:sourceGatesNotMet(process.env)}));
 const r=await runProtectedBranchSignedSourceOnce();
 console.log(JSON.stringify(r));
 process.exitCode=protectedBranchSourceExitCode(r);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 main().catch(e=>{console.error("UV022_BRANCH_SIGNED_SOURCE_REFUSED_NO_REPLAY");
  // Fixed upper-case codes only; anything else could carry data.
  if(/^[A-Z][A-Z0-9_]{2,95}$/.test(e?.message??""))console.error(e.message);
  process.exitCode=2});
}
