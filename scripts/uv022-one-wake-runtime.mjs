// Reusable owner-side one-wake executable bridge. The EXISTING protected
// GitHub caller invokes this exported function after genuine admission and
// supplies already authenticated SOURCE/PRE/POST/retention lane inputs.
// Not a new workflow, scheduler, signer or independent paid authorization.
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";
import {loadProtectedRolePlan,openRoleBoundConditionalBundlePort,openRoleBoundPreReviewPort,snapshotProtectedCollectorInputs} from "../server/collection/protected-runtime.mjs";
import {runRoleBoundOneWake} from "../server/collection/one-wake.mjs";
import {hasIndependentNonEnrichmentLane} from "../server/collection/runtime.mjs";
const need=(x,s)=>{if(!x)throw Error("UV022_ONE_WAKE_"+s)};

// A detached caller must not use this owner bridge from the clean branch,
// an automatic rerun or an unrelated workflow. This is in addition to the
// live per-lane database/rights/STOP checks, never a substitute for them.
const ownerWorkflows=Object.freeze({
 // Paid children keep their exact existing one-original admission. Do not
 // give them a broader due-query scanner merely because the host matches.
 // Signers/publishers use separate projected role processes below.
 "phase5-one-signed-day-source-child-dispatch.yml":Object.freeze({events:["workflow_dispatch"],lanes:["prepare","pre"]}),
 "phase5-cd-github-bounded-pre-tick.yml":Object.freeze({events:["schedule","workflow_dispatch"],lanes:["prepare","pre","weather","adsb"]}),
 "phase5-one-signed-future-post-v0083-main-manual.yml":Object.freeze({events:["workflow_dispatch"],lanes:["postReview","postRecovery","postSettlement"]}),
 "phase6-stored-post-recovery-no-provider.yml":Object.freeze({events:["workflow_run","workflow_dispatch"],lanes:["postReview","postRecovery","postSettlement"]})
});
export const protectedOneWakeHostApproved=(env,code,laneInputs={})=>{
 const selected=snapshotProtectedCollectorInputs(laneInputs);
 if(!env||!selected)return false;
 const prefix="HKcode22/ReplitTranvr/.github/workflows/",suffix="@refs/heads/main";
 const ref=env.GITHUB_WORKFLOW_REF;
 if(typeof ref!=="string"||!ref.startsWith(prefix)||!ref.endsWith(suffix))return false;
 const workflow=ownerWorkflows[ref.slice(prefix.length,-suffix.length)];
 // A nonpaid optional producer must not inherit the paid API credentials,
 // process arm or webhook secret from an unrelated protected owner step.
 const hasOptional=Object.hasOwn(selected,"weather")||Object.hasOwn(selected,"adsb");
 if(hasOptional&&([env.ADB_AUTO_COLLECT,env.V39_PHASE6_PROCESS_ARMED].some(v=>v!==undefined&&v!=="0")||
  [env.AERODATABOX_API_KEY,env.RAPIDAPI_KEY,env.AERODATABOX_WEBHOOK_SECRET].some(Boolean)))return false;
 return !!workflow&&workflow.events.includes(env.GITHUB_EVENT_NAME)&&
 Object.keys(selected).every(k=>workflow.lanes.includes(k))&&
 env.GITHUB_ACTIONS==="true"&&env.GITHUB_REPOSITORY==="HKcode22/ReplitTranvr"&&
 env.GITHUB_REF==="refs/heads/main"&&env.GITHUB_RUN_ATTEMPT==="1"&&
 /^[1-9][0-9]{4,24}$/.test(env.GITHUB_RUN_ID??"")&&
 /^[a-f0-9]{40}$/.test(code??"")&&env.GITHUB_SHA===code&&
 // Refuse Node's process-wide TLS verification bypass in a protected owner.
 env.NODE_TLS_REJECT_UNAUTHORIZED!=="0"&&
 !env.DATABASE_URL&&!env.V39_DATABASE_RUNTIME_URL;
};

// A zero exit code means only that the bounded operational wake has no
// *observed* reconciliation hold. It never certifies paid GO or science.
export const uv022OneWakeExitCode=r=>{
 const held=r?.configurationHeld??[];
 const independent=hasIndependentNonEnrichmentLane(r?.lanes);
 // Optional enrichment is visible as held, but must not fail an already
 // independently admitted core. An optional-only or mandatory-role hold
 // always exits nonzero; this never asserts paid GO or scientific acceptance.
 const blocking=held.some(n=>!independent||
  !["weather","adsb","WEATHER","ADS_B"].includes(n));
 return ["ONE_WAKE_NO_DUE_WORK_NO_GO","ONE_WAKE_EXECUTED_NO_GO"].includes(r?.status)&&!blocking?0:2;
};

export async function executeUv022ProtectedOneWake({planBase64,planSha256,actualCodeSha,env,inputs,signal,sessionDeadlineMs,report,ownerAdmission}){
 need(typeof planBase64==="string"&&planBase64.length>=136&&planBase64.length<=350000&&/^[A-Za-z0-9+/]+={0,2}$/.test(planBase64)&&/^[a-f0-9]{64}$/.test(planSha256??"")&&/^[a-f0-9]{40}$/.test(actualCodeSha??"")&&env&&typeof env==="object"&&inputs&&typeof inputs==="object"&&typeof signal?.aborted==="boolean","PINNED_INPUT");
 const selected=snapshotProtectedCollectorInputs(inputs);
 need(env===process.env&&selected&&protectedOneWakeHostApproved(env,actualCodeSha,selected)&&typeof ownerAdmission==="function","PROTECTED_OWNER");
 if(signal.aborted)return Object.freeze({status:"ONE_WAKE_ABORTED_BEFORE_WORK",lanes:Object.freeze({}),releaseReady:false,scientificAcceptance:false});
 need(execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:5000}).trim()===actualCodeSha,"EXECUTABLE_DRIFT");
 const bytes=Buffer.from(planBase64,"base64");
 need(bytes.toString("base64")===planBase64&&createHash("sha256").update(bytes).digest("hex")===planSha256,"PLAN_BYTES");
 const plan=loadProtectedRolePlan(bytes,planSha256);
 need(plan.reviewedCodeSha===actualCodeSha,"EXECUTABLE_PIN");
 // Pin the actual existing owner run and restricted credential environment
 // before asynchronous admission. A different valid-looking run ID or
 // changed credential must not inherit this owner's authorization.
 const roleNames=[...new Set(Object.values(plan.roles).map(role=>role.databaseUrlEnv))];
 const scopeNames=[...new Set([...roleNames,"GITHUB_ACTIONS","GITHUB_REPOSITORY","GITHUB_REF",
  "GITHUB_EVENT_NAME","GITHUB_WORKFLOW_REF","GITHUB_RUN_ATTEMPT","GITHUB_RUN_ID","GITHUB_SHA",
  "NODE_TLS_REJECT_UNAUTHORIZED","DATABASE_URL","V39_DATABASE_RUNTIME_URL",
  "ADB_AUTO_COLLECT","V39_PHASE6_PROCESS_ARMED","AERODATABOX_API_KEY","RAPIDAPI_KEY","AERODATABOX_WEBHOOK_SECRET"])];
 const pinned=scopeNames.map(name=>env[name]);
 const roleEnv=Object.freeze(Object.fromEntries(roleNames.map(name=>[name,env[name]])));
 let admitted=false;
 try{
  admitted=!signal.aborted&&await ownerAdmission()===true&&!signal.aborted&&
   scopeNames.every((name,i)=>env[name]===pinned[i])&&
   protectedOneWakeHostApproved(env,actualCodeSha,selected)&&
   execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:5000}).trim()===actualCodeSha;
 }catch{/* no role or provider opened */}
 if(!admitted)return Object.freeze({status:"ONE_WAKE_OWNER_ADMISSION_HELD",lanes:Object.freeze({}),releaseReady:false,scientificAcceptance:false});
 // Lazy pool construction must use the same approved credential values,
 // not a mutable process.env subsequently changed by an independent peer.
 return runRoleBoundOneWake({plan,env:roleEnv,actualCodeSha,inputs:selected,signal,sessionDeadlineMs,report});
}

const preReviewWorkflows=Object.freeze(["phase5-one-signed-day-source-child-dispatch.yml","phase5-cd-github-bounded-pre-tick.yml"]);
const reviewRoleScopes=Object.freeze({
 ISSUE_PRE_PROOF:Object.freeze({workflows:preReviewWorkflows,roles:["DAY_READER","SOURCE_READ"],preReviewRole:"proof"}),
 PUBLISH_PRE_PROOF:Object.freeze({workflows:preReviewWorkflows,roles:["DAY_READER","REVIEW_PUBLISHER"],preReviewRole:"publisherBatch"}),
 ISSUE_DETACHED_PRE_ATTESTATION:Object.freeze({workflows:preReviewWorkflows,roles:["DAY_READER","SOURCE_READ","POST_SCOPED"]}),
 PUBLISH_DETACHED_PRE_ATTESTATION:Object.freeze({workflows:["phase5-one-signed-day-source-child-dispatch.yml","phase5-cd-github-bounded-pre-tick.yml"],roles:["DAY_READER","REVIEW_PUBLISHER"]}),
 ISSUE_DETACHED_SETTLEMENT_SWEEP:Object.freeze({workflows:["phase5-one-signed-future-post-v0083-main-manual.yml","phase6-stored-post-recovery-no-provider.yml"],roles:["DAY_READER","SOURCE_READ","FRAGMENT_READER"]}),
 PUBLISH_DETACHED_SETTLEMENT:Object.freeze({workflows:["phase5-one-signed-future-post-v0083-main-manual.yml","phase6-stored-post-recovery-no-provider.yml"],roles:["DAY_READER","REVIEW_PUBLISHER"]}),
 PUBLISH_DETACHED_POST_ROUTE:Object.freeze({workflows:["phase5-one-signed-future-post-v0083-main-manual.yml","phase6-stored-post-recovery-no-provider.yml"],roles:["DAY_READER","REVIEW_PUBLISHER"]}),
 // P7-0 readback and P7-1 conditional candidate use the ORIGINAL retained
 // Packet B read-only roles. No new writer, signer, scheduler or data store.
 AUDIT_RETAINED_RESEARCH:Object.freeze({workflows:["phase5-one-signed-future-post-v0083-main-manual.yml","phase6-stored-post-recovery-no-provider.yml"],roles:["FRAGMENT_READER","BUNDLE_READER"]}),
 PREPARE_RETAINED_CONDITIONAL_CANDIDATE:Object.freeze({workflows:["phase5-one-signed-future-post-v0083-main-manual.yml","phase6-stored-post-recovery-no-provider.yml"],roles:["BUNDLE_READER"]})
});
const readOnlyResearchModes=new Set(["AUDIT_RETAINED_RESEARCH","PREPARE_RETAINED_CONDITIONAL_CANDIDATE"]);
const reviewRoleNames=(cfg,mode,input)=>{
 if(mode==="PREPARE_RETAINED_CONDITIONAL_CANDIDATE"){
  const d=input&&typeof input==="object"?Object.getOwnPropertyDescriptor(input,"inventoryScope"):undefined;
  if(!d)return cfg?.roles;
  return d.enumerable&&Object.hasOwn(d,"value")&&d.value==="JOINT"?["FRAGMENT_READER","BUNDLE_READER"]:null;
 }
 if(mode!=="AUDIT_RETAINED_RESEARCH")return cfg?.roles;
 // Dynamic research scope comes from the already authorized owner. Its
 // descriptor must be an own data value: invoking a getter before a role
 // preflight could execute an unreviewed operation or change the actor set.
 const d=input&&typeof input==="object"&&!Array.isArray(input)?
  Object.getOwnPropertyDescriptor(input,"inventoryScope"):null;
 if(!d?.enumerable||!Object.hasOwn(d,"value"))return null;
 const scope=d.value;
 if(scope==="FRAGMENTS_ONLY")return ["FRAGMENT_READER"];
 if(scope==="BUNDLES_ONLY")return ["BUNDLE_READER"];
 if(scope==="JOINT")return ["FRAGMENT_READER","BUNDLE_READER"];
 return null;
};
// Check the actual existing step-scoped role environment. Role-plan bytes
// are approved separately; neither a signer key nor a credential is sent
// to the other process or emitted to an operator log.
export function protectedReviewEnvironmentApproved({env,code,mode,roles,input}){
 const cfg=reviewRoleScopes[mode],required=reviewRoleNames(cfg,mode,input);
 if(!cfg||!required?.length||!protectedOneWakeHostApproved(env,code)||!roles||!cfg.workflows.some(w=>env.GITHUB_WORKFLOW_REF==="HKcode22/ReplitTranvr/.github/workflows/"+w+"@refs/heads/main"))return false;
 if(env.AERODATABOX_API_KEY||env.RAPIDAPI_KEY||env.AERODATABOX_WEBHOOK_SECRET||env.NODE_TLS_REJECT_UNAUTHORIZED==="0"||env.ADB_AUTO_COLLECT!=="0"||env.V39_PHASE6_PROCESS_ARMED!=="0")return false;
 const allowed=new Set(required.map(n=>roles[n]?.databaseUrlEnv));
 if(allowed.has(undefined)||[...allowed].some(n=>typeof env[n]!=="string"||!env[n]))return false;
 for(const [name,role] of Object.entries(roles)){
  if(!required.includes(name)&&!allowed.has(role.databaseUrlEnv)&&env[role.databaseUrlEnv])return false;
 }
 const privateKeyEntries=Object.entries(env).filter(([k,v])=>!!v&&(k.includes("PRIVATE_KEY")||k.endsWith("_REVIEWER_KEY_BASE64")));
 if((mode.startsWith("PUBLISH_")||readOnlyResearchModes.has(mode))&&privateKeyEntries.length)return false;
 // Signers have distinct existing identities. A PRE-only reviewer must not
 // inherit the POST signing key (or an unrelated private key), and vice versa.
 // Reuse the names of the existing protected PRE proof and POST outcome
 // signer steps. Do not invent an extra UV022 key name or expose a key to
 // the independent publisher.
 const issuerKey=["ISSUE_PRE_PROOF","ISSUE_DETACHED_PRE_ATTESTATION"].includes(mode)?"P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64":
  mode==="ISSUE_DETACHED_SETTLEMENT_SWEEP"?"P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64":null;
 if(issuerKey&&(!env[issuerKey]||privateKeyEntries.some(([k])=>k!==issuerKey)))return false;
 return true;
}
// Actual existing owner starts one dedicated role process. This adapter
// does not spawn, publish a wire from a log, or create another IPC protocol.
// The protected caller retains its current private same-run handoff.
let openedReviewRole=false;
// Bind the original owner to every existing live scientific admission.
// Startup authorization alone cannot authorize later signing/publication.
// Preserve branded policy/key objects and the exact selected role input;
// do not evaluate getters or substitute a permissive local callback.
export function bindUv022ScientificOwnerAdmission(input,{ownerAdmission,scopeStillPinned,signal}){
 need(input&&[Object.prototype,null].includes(Object.getPrototypeOf(input))&&
  typeof ownerAdmission==="function"&&typeof scopeStillPinned==="function"&&
  typeof signal?.aborted==="boolean","REVIEW_LIVE_ADMISSION_SCOPE");
 const d=Object.getOwnPropertyDescriptors(input),keys=Reflect.ownKeys(d);
 need(keys.every(k=>typeof k==="string"&&d[k].enumerable===true&&Object.hasOwn(d[k],"value"))&&
  typeof d.assertCommissioned?.value==="function","REVIEW_LIVE_ADMISSION_SCOPE");
 const original=d.assertCommissioned.value;
 const pinned=()=>!signal.aborted&&scopeStillPinned()===true;
 const guard=async(...args)=>{
  try{
   if(!pinned()||await ownerAdmission()!==true||!pinned())return false;
   return await original(...args)===true&&pinned();
  }catch{return false}
 };
 return Object.freeze({...Object.fromEntries(keys.map(k=>[k,d[k].value])),assertCommissioned:guard});
}
export async function openUv022ProtectedReviewRole({env,actualCodeSha,mode,input,signal,ownerAdmission}){
 need(env===process.env&&typeof ownerAdmission==="function"&&typeof signal?.aborted==="boolean"&&!openedReviewRole,"REVIEW_ROLE_OWNER");
 need(typeof env.UV022_PROTECTED_ROLE_PLAN_BASE64==="string"&&env.UV022_PROTECTED_ROLE_PLAN_BASE64.length<=350000&&/^[a-f0-9]{64}$/.test(env.UV022_PROTECTED_ROLE_PLAN_SHA256??""),"REVIEW_ROLE_PLAN");
 const bytes=Buffer.from(env.UV022_PROTECTED_ROLE_PLAN_BASE64,"base64");
 need(bytes.toString("base64")===env.UV022_PROTECTED_ROLE_PLAN_BASE64,"REVIEW_ROLE_BYTES");
 const plan=loadProtectedRolePlan(bytes,env.UV022_PROTECTED_ROLE_PLAN_SHA256);
 need(plan.reviewedCodeSha===actualCodeSha&&protectedReviewEnvironmentApproved({env,code:actualCodeSha,mode,roles:plan.roles,input}),"REVIEW_ROLE_SCOPE");
 need(execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:5000}).trim()===actualCodeSha,"REVIEW_EXECUTABLE_DRIFT");
 // Owner admission is asynchronous: another invocation or a changed
 // role environment cannot reuse the earlier preflight. Freeze the
 // exact role plan bytes and selected credential values in memory only.
 const cfg=reviewRoleScopes[mode],required=reviewRoleNames(cfg,mode,input);
 need(required?.length,"REVIEW_ROLE_SCOPE");
 const pinNames=[...new Set([...required.map(n=>plan.roles[n].databaseUrlEnv),
  "GITHUB_ACTIONS","GITHUB_REPOSITORY","GITHUB_REF","GITHUB_EVENT_NAME","GITHUB_WORKFLOW_REF",
  "GITHUB_RUN_ATTEMPT","GITHUB_RUN_ID","GITHUB_SHA",
  "UV022_PROTECTED_ROLE_PLAN_BASE64","UV022_PROTECTED_ROLE_PLAN_SHA256",
  "P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64","P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64"])];
 const pinned=pinNames.map(k=>env[k]);
 // Capture own data properties before admission; no mutable top-level role
 // input or callback can be swapped while the existing owner is awaited.
 need(input&&[Object.prototype,null].includes(Object.getPrototypeOf(input)),"REVIEW_ROLE_SCOPE");
 const inputDescriptors=Object.getOwnPropertyDescriptors(input),inputKeys=Reflect.ownKeys(inputDescriptors);
 need(inputKeys.every(k=>typeof k==="string"&&inputDescriptors[k].enumerable===true&&Object.hasOwn(inputDescriptors[k],"value")),"REVIEW_ROLE_SCOPE");
 const selectedInput=Object.freeze(Object.fromEntries(inputKeys.map(k=>[k,inputDescriptors[k].value])));
 const sameInput=()=>Reflect.ownKeys(input).length===inputKeys.length&&inputKeys.every(k=>{
  const d=Object.getOwnPropertyDescriptor(input,k);return d?.enumerable===true&&Object.hasOwn(d,"value")&&Object.is(d.value,inputDescriptors[k].value);
 });
 need(!signal.aborted&&await ownerAdmission()===true&&!signal.aborted,"REVIEW_ROLE_ADMISSION");
 need(!openedReviewRole&&protectedReviewEnvironmentApproved({env,code:actualCodeSha,mode,roles:plan.roles,input})&&
  pinNames.every((k,i)=>env[k]===pinned[i])&&sameInput(),"REVIEW_ROLE_ADMISSION_DRIFT");
 need(execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:5000}).trim()===actualCodeSha,"REVIEW_EXECUTABLE_DRIFT");
 const boundInput=bindUv022ScientificOwnerAdmission(selectedInput,{ownerAdmission,signal,
  scopeStillPinned:()=>pinNames.every((k,i)=>env[k]===pinned[i])&&sameInput()&&
   protectedReviewEnvironmentApproved({env,code:actualCodeSha,mode,roles:plan.roles,input:selectedInput})});
 openedReviewRole=true;
 // Even if commissioning fails, the role process cannot turn into a
 // different signer or writer. The existing owner must close it.
 return cfg.preReviewRole?
  openRoleBoundPreReviewPort({plan,env,actualCodeSha,role:cfg.preReviewRole,input:boundInput,signal}):
  openRoleBoundConditionalBundlePort({plan,env,actualCodeSha,mode,input:boundInput,signal});
}

// No free-running CLI; this module must only be invoked from the existing
// native protected owner with its live signer/actor/rights callbacks.
// Running it directly MUST NOT start a collector or open a database.
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 console.error("UV022_ONE_WAKE_PROTECTED_OWNER_REQUIRED");
 process.exitCode=2;
}
