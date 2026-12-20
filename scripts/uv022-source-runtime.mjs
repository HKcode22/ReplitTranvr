// Invoked only by the existing stored SOURCE child after its actual
// independently approved main/stored-route admission. No new scheduler,
// temporary private registry pair, nested paid child, or fallback GET.
import {execFileSync} from "node:child_process";
import {appendFileSync,lstatSync} from "node:fs";
import {isAbsolute} from "node:path";
import {loadProtectedRolePlan,createProtectedRuntimePorts,runProtectedStoredSourceChild} from "../server/collection/protected-runtime.mjs";
const need=(x,c)=>{if(!x)throw Error("UV022_SOURCE_RUNTIME_"+c)};
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
// Match the two mutually exclusive EXISTING stored-SOURCE main workflow
// code-authority cases. Normal direct-main approval requires the optional
// Phase5B executable override to be EMPTY; a legacy-approved policy pin
// requires the exact reviewed successor executable SHA instead.
// This is not a new owner approval, paid GO or self-selected code pin.
export const protectedSourceExecutableCodeApproved=env=>{
 const main=env?.GITHUB_SHA,approved=env?.V39_P5_APPROVED_CODE_SHA,override=env?.P6_PHASE5B_RUNTIME_EXECUTABLE_SHA;
 return typeof main==="string"&&/^[a-f0-9]{40}$/.test(main)&&
  (approved===main&&(override===undefined||override==="")||
   approved==="9c9cddb1aaeb04934d94af2937ee158e6d991f6c"&&override===main);
};
// Keep the existing stored-SOURCE host gate inspectable and testable without
// credentials, network, a provider request or a protected role connection.
export const protectedStoredSourceHostApproved=env=>!!env&&env.GITHUB_ACTIONS==="true"&&env.GITHUB_REPOSITORY==="HKcode22/ReplitTranvr"&&env.GITHUB_REF==="refs/heads/main"&&env.GITHUB_EVENT_NAME==="workflow_dispatch"&&env.GITHUB_RUN_ATTEMPT==="1"&&env.GITHUB_WORKFLOW_REF==="HKcode22/ReplitTranvr/.github/workflows/phase5-one-signed-day-source-child-dispatch.yml@refs/heads/main"&&protectedSourceExecutableCodeApproved(env)&&env.V39_P5_SOURCE_OWNER_APPROVED==="1"&&env.ADB_AUTO_COLLECT==="0"&&!env.DATABASE_URL&&!env.V39_DATABASE_RUNTIME_URL&&/^[0-9]{5,25}$/.test(env.GITHUB_RUN_ID??"")&&env.GITHUB_RUN_ID!=="00000"&&env.NODE_TLS_REJECT_UNAUTHORIZED!=="0";

// Capture the existing exact host/role/physical-request configuration once.
// Recheck before any new acquisition admission; an already observed original
// must still be reconciled under the original custody/expiry contract.
export function pinProtectedStoredSourceScope(env){
 const names=["GITHUB_ACTIONS","GITHUB_REPOSITORY","GITHUB_REF","GITHUB_EVENT_NAME","GITHUB_RUN_ATTEMPT",
  "GITHUB_WORKFLOW_REF","GITHUB_SHA","GITHUB_RUN_ID","GITHUB_OUTPUT","V39_P5_SOURCE_OWNER_APPROVED",
  "V39_P5_APPROVED_CODE_SHA","P6_PHASE5B_RUNTIME_EXECUTABLE_SHA","ADB_AUTO_COLLECT",
  "NODE_TLS_REJECT_UNAUTHORIZED","DATABASE_URL","V39_DATABASE_RUNTIME_URL",
  "V39_P5_SOURCE_DATABASE_URL","P6_PRIVATE_READER_DATABASE_URL","AERODATABOX_API_KEY",
  "UV022_PROTECTED_ROLE_PLAN_BASE64","UV022_PROTECTED_ROLE_PLAN_SHA256","V39_P5_PROVIDER_CONTRACT_SHA256",
  "V39_P5_VERIFIED_PROVIDER_RANGE_EVIDENCE_SHA256","V39_P5_VERIFIED_PROVIDER_MAX_RANGE_MINUTES",
  "P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256"];
 const pinned=names.map(k=>env[k]),approved=protectedStoredSourceHostApproved(env);
 return ()=>approved&&protectedStoredSourceHostApproved(env)&&names.every((k,i)=>env[k]===pinned[i]);
}

// A 204 is truthful missing provider content only after an acknowledged
// immutable operational receipt. No synthetic success and no replay.
export const isAcknowledgedSourceNoContent=x=>{
 // A missing original must be an acknowledged, exact, own-data receipt.
 // Inherited fields, hidden aliases and getters cannot set the existing
 // GitHub source_no_content output and therefore bypass PRE verification.
 if(!x||typeof x!=="object"||Array.isArray(x)||
    ![Object.prototype,null].includes(Object.getPrototypeOf(x)))return false;
 const fields=["status","httpStatus","outcomeAcknowledged","originalVerified"],v={};
 for(const key of fields){
  const d=Object.getOwnPropertyDescriptor(x,key);
  if(!d||d.enumerable!==true||!Object.hasOwn(d,"value"))return false;
  v[key]=d.value;
 }
 return v.status==="PROVIDER_NO_CONTENT"&&v.httpStatus===204&&
  v.outcomeAcknowledged===true&&v.originalVerified===false;
};
// Decide on one SOURCE executor BEFORE opening any legacy source reader or
// reserving a paid original. Absent configuration keeps the existing signed
// one-use child; partial/invalid configuration must never fall back after a
// failed or uncertain protected attempt.
export function selectUv022StoredSourceRoute(env,gate){
 const body=env?.UV022_PROTECTED_ROLE_PLAN_BASE64;
 const pin=env?.UV022_PROTECTED_ROLE_PLAN_SHA256;
 const hasBody=typeof body==="string"&&body.length>0;
 const hasPin=typeof pin==="string"&&pin.length>0;
 if(!hasBody&&!hasPin)return "EXISTING_SIGNED_SOURCE";
 need(hasBody&&hasPin&&sha(pin)&&/^[A-Za-z0-9+/]+={0,2}$/.test(body)&&
  body.length<=350000&&gate?.stored===true,"PROTECTED_SOURCE_PLAN_INCOMPLETE_NO_FALLBACK");
 return "UV022_PROTECTED_SOURCE";
}
export async function runUv022StoredSourceChild(env,gate){
 need(env===process.env&&gate?.stored===true&&protectedStoredSourceHostApproved(env),"PROTECTED_MAIN_REQUIRED");
 need(execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",stdio:["ignore","pipe","ignore"]}).trim()===env.GITHUB_SHA,"EXECUTABLE_DRIFT");
 // The existing GitHub SOURCE step owns this file. Verify it is real
 // BEFORE prearm/reservation so no credited 204 can silently run PRE.
 need(typeof env.GITHUB_OUTPUT==="string"&&isAbsolute(env.GITHUB_OUTPUT)&&env.GITHUB_OUTPUT.length<=4096&&lstatSync(env.GITHUB_OUTPUT).isFile(),"GITHUB_OUTPUT_REQUIRED");
 need(typeof env.UV022_PROTECTED_ROLE_PLAN_BASE64==="string"&&env.UV022_PROTECTED_ROLE_PLAN_BASE64.length<=350000&&sha(env.UV022_PROTECTED_ROLE_PLAN_SHA256),"ROLE_PLAN_REQUIRED");
 const raw=Buffer.from(env.UV022_PROTECTED_ROLE_PLAN_BASE64,"base64");
 need(raw.toString("base64")===env.UV022_PROTECTED_ROLE_PLAN_BASE64,"ROLE_PLAN_ENCODING");
 const plan=loadProtectedRolePlan(raw,env.UV022_PROTECTED_ROLE_PLAN_SHA256),s=plan.sourceLimits,t=gate.trust;
 need(plan.reviewedCodeSha===env.GITHUB_SHA&&s&&s.manifestSha256===t.manifestSha256&&s.rightsSha256===t.rightsSha256&&gate.url===env.P6_PRIVATE_READER_DATABASE_URL&&sha(env.V39_P5_PROVIDER_CONTRACT_SHA256)&&sha(env.V39_P5_VERIFIED_PROVIDER_RANGE_EVIDENCE_SHA256)&&/^[1-9][0-9]{0,2}$/.test(env.V39_P5_VERIFIED_PROVIDER_MAX_RANGE_MINUTES??""),"SCOPE");
 const names=["SOURCE_WRITE","HTTP_RECEIPT_READER","DAY_READER"];
 need(names.every(n=>plan.roles[n])&&plan.roles.SOURCE_WRITE.databaseUrlEnv==="V39_P5_SOURCE_DATABASE_URL"&&plan.roles.HTTP_RECEIPT_READER.databaseUrlEnv==="V39_P5_SOURCE_DATABASE_URL"&&plan.roles.DAY_READER.databaseUrlEnv==="P6_PRIVATE_READER_DATABASE_URL"&&plan.roles.DAY_READER.expectedLogin===t.expectedReaderSessionLogin,"ROLE_PROJECTION");
 const requireFunction=(n,sig,execute)=>plan.roles[n].functions.some(x=>x.signature===sig&&x.execute===execute&&x.securityDefiner===true);
 need(requireFunction("SOURCE_WRITE","clean.prearm_phase5_fids_github_query_v39(text,text,text,text,text,text)",true)&&requireFunction("SOURCE_WRITE","clean.reserve_phase5_fids_physical_get_v39(text,text,text,text,text,text)",true)&&requireFunction("SOURCE_WRITE","clean.phase5_physical_rest_live_guard_v39()",false)&&requireFunction("SOURCE_WRITE","clean.read_phase5_source_live_admission_v39(text,text,text,text)",true)&&requireFunction("SOURCE_WRITE","clean.record_phase5_http_non200_v39(text,text,text,integer)",true)&&requireFunction("HTTP_RECEIPT_READER","clean.read_phase5_http_non200_v39(text,text,text)",true),"REQUIRED_EXISTING_CONTRACTS");
 const scopeStillPinned=pinProtectedStoredSourceScope(env),outputPath=env.GITHUB_OUTPUT;
 const ports=createProtectedRuntimePorts({plan,actualCodeSha:env.GITHUB_SHA,env:{V39_P5_SOURCE_DATABASE_URL:env.V39_P5_SOURCE_DATABASE_URL,P6_PRIVATE_READER_DATABASE_URL:env.P6_PRIVATE_READER_DATABASE_URL}});
 const controller=new AbortController(),stop=()=>controller.abort();
 process.once("SIGINT",stop);process.once("SIGTERM",stop);
 try{
  const {manifestSha256,rightsSha256,pacingHeadroomSeconds,...limits}=s;
  const result=await runProtectedStoredSourceChild({ports,reader:{trust:t,runDayIndex:gate.runDayIndex,indexRevision:gate.indexRevision,indexSha256:gate.indexSha256,routingIntentSha256:gate.routingIntentSha256,queryDigestSha256:gate.queryDigestSha256,scope:{githubRunId:env.GITHUB_RUN_ID,providerContractSha256:env.V39_P5_PROVIDER_CONTRACT_SHA256,rangeEvidenceSha256:env.V39_P5_VERIFIED_PROVIDER_RANGE_EVIDENCE_SHA256,conditionalProtocolSha256:env.P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256,maxRangeMinutes:Number(env.V39_P5_VERIFIED_PROVIDER_MAX_RANGE_MINUTES),limits}},credential:env.AERODATABOX_API_KEY,pacingHeadroomSeconds,signal:controller.signal,scopeStillPinned});
  const providerNoContent=isAcknowledgedSourceNoContent(result);
  // The PRE-only steps already consult this exact GitHub output. Do not
  // issue a second paid GET or manufacture an original for HTTP 204.
  if(providerNoContent)appendFileSync(outputPath,"source_no_content=true\n",{encoding:"utf8"});
  return Object.freeze({status:result.status,originalVerified:result.originalVerified===true,scientificPreVerified:false,providerNoContent,githubOutputWritten:providerNoContent,...(Number.isInteger(result.httpStatus)?{httpStatus:result.httpStatus,outcomeAcknowledged:result.outcomeAcknowledged===true}:{}),...(Number.isSafeInteger(result.memberCount)?{memberCount:result.memberCount}:{}),uv022ExecutionHold:result.originalVerified!==true&&!providerNoContent,phase6PaidGoCertifiedHere:false});
 }finally{process.removeListener("SIGINT",stop);process.removeListener("SIGTERM",stop);await ports.close()}
}
