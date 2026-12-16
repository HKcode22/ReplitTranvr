// Reusable owner-side one-wake executable bridge. The EXISTING protected
// GitHub caller invokes this exported function after genuine admission and
// supplies already authenticated SOURCE/PRE/POST/retention lane inputs.
// Not a new workflow, scheduler, signer or independent paid authorization.
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";
import {loadProtectedRolePlan} from "../server/collection/protected-runtime.mjs";
import {runRoleBoundOneWake} from "../server/collection/one-wake.mjs";
const need=(x,s)=>{if(!x)throw Error("UV022_ONE_WAKE_"+s)};

// A detached caller must not use this owner bridge from the clean branch,
// an automatic rerun or an unrelated workflow. This is in addition to the
// live per-lane database/rights/STOP checks, never a substitute for them.
const ownerWorkflows=Object.freeze({
 "phase5-one-signed-day-source-child-dispatch.yml":Object.freeze({events:["workflow_dispatch"],lanes:["source","prepare","pre","preReview","preAttestation"]}),
 "phase5-cd-github-bounded-pre-tick.yml":Object.freeze({events:["schedule","workflow_dispatch"],lanes:["prepare","pre","preReview","preAttestation"]}),
 "phase5-one-signed-future-post-v0083-main-manual.yml":Object.freeze({events:["workflow_dispatch"],lanes:["post","postRecovery","postReview","postSettlement"]})
});
export const protectedOneWakeHostApproved=(env,code,laneInputs={})=>{
 if(!env||!laneInputs||typeof laneInputs!=="object"||Array.isArray(laneInputs))return false;
 const prefix="HKcode22/ReplitTranvr/.github/workflows/",suffix="@refs/heads/main";
 const ref=env.GITHUB_WORKFLOW_REF;
 if(typeof ref!=="string"||!ref.startsWith(prefix)||!ref.endsWith(suffix))return false;
 const workflow=ownerWorkflows[ref.slice(prefix.length,-suffix.length)];
 return !!workflow&&workflow.events.includes(env.GITHUB_EVENT_NAME)&&
 Object.keys(laneInputs).every(k=>workflow.lanes.includes(k))&&
 env.GITHUB_ACTIONS==="true"&&env.GITHUB_REPOSITORY==="HKcode22/ReplitTranvr"&&
 env.GITHUB_REF==="refs/heads/main"&&env.GITHUB_RUN_ATTEMPT==="1"&&
 /^[1-9][0-9]{4,24}$/.test(env.GITHUB_RUN_ID??"")&&
 /^[a-f0-9]{40}$/.test(code??"")&&env.GITHUB_SHA===code&&
 !env.DATABASE_URL&&!env.V39_DATABASE_RUNTIME_URL;
};

// A zero exit code means only that the bounded operational wake has no
// *observed* reconciliation hold. It never certifies paid GO or science.
export const uv022OneWakeExitCode=r=>
 ["ONE_WAKE_NO_DUE_WORK_NO_GO","ONE_WAKE_EXECUTED_NO_GO"].includes(r?.status)&&
 (!r.configurationHeld||r.configurationHeld.length===0)?0:2;

export async function executeUv022ProtectedOneWake({planBase64,planSha256,actualCodeSha,env,inputs,signal,sessionDeadlineMs,report,ownerAdmission}){
 need(typeof planBase64==="string"&&planBase64.length>=136&&planBase64.length<=350000&&/^[A-Za-z0-9+/]+={0,2}$/.test(planBase64)&&/^[a-f0-9]{64}$/.test(planSha256??"")&&/^[a-f0-9]{40}$/.test(actualCodeSha??"")&&env&&typeof env==="object"&&inputs&&typeof inputs==="object"&&typeof signal?.aborted==="boolean","PINNED_INPUT");
 need(env===process.env&&protectedOneWakeHostApproved(env,actualCodeSha,inputs)&&typeof ownerAdmission==="function","PROTECTED_OWNER");
 need(execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",stdio:["ignore","pipe","ignore"]}).trim()===actualCodeSha,"EXECUTABLE_DRIFT");
 const bytes=Buffer.from(planBase64,"base64");
 need(bytes.toString("base64")===planBase64&&createHash("sha256").update(bytes).digest("hex")===planSha256,"PLAN_BYTES");
 const plan=loadProtectedRolePlan(bytes,planSha256);
 need(plan.reviewedCodeSha===actualCodeSha,"EXECUTABLE_PIN");
 let admitted=false;
 try{admitted=await ownerAdmission()===true&&!signal.aborted}catch{/* no role or provider opened */}
 if(!admitted)return Object.freeze({status:"ONE_WAKE_OWNER_ADMISSION_HELD",lanes:Object.freeze({}),releaseReady:false,scientificAcceptance:false});
 return runRoleBoundOneWake({plan,env,actualCodeSha,inputs,signal,sessionDeadlineMs,report});
}
// No free-running CLI; this module must only be invoked from the existing
// native protected owner with its live signer/actor/rights callbacks.
// Running it directly MUST NOT start a collector or open a database.
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 console.error("UV022_ONE_WAKE_PROTECTED_OWNER_REQUIRED");
 process.exitCode=2;
}
