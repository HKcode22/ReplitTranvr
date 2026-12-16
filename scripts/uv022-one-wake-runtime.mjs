// Reusable owner-side one-wake executable bridge. The EXISTING protected
// GitHub caller invokes this exported function after genuine admission and
// supplies already authenticated SOURCE/PRE/POST/retention lane inputs.
// Not a new workflow, scheduler, signer or independent paid authorization.
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
import {loadProtectedRolePlan} from "../server/collection/protected-runtime.mjs";
import {runRoleBoundOneWake} from "../server/collection/one-wake.mjs";
const need=(x,s)=>{if(!x)throw Error("UV022_ONE_WAKE_"+s)};

export async function executeUv022ProtectedOneWake({planBase64,planSha256,actualCodeSha,env,inputs,signal,sessionDeadlineMs,report}){
 need(typeof planBase64==="string"&&planBase64.length>=136&&planBase64.length<=350000&&/^[A-Za-z0-9+/]+={0,2}$/.test(planBase64)&&/^[a-f0-9]{64}$/.test(planSha256??"")&&/^[a-f0-9]{40}$/.test(actualCodeSha??"")&&env&&typeof env==="object"&&inputs&&typeof inputs==="object"&&typeof signal?.aborted==="boolean","PINNED_INPUT");
 const bytes=Buffer.from(planBase64,"base64");
 need(bytes.toString("base64")===planBase64&&createHash("sha256").update(bytes).digest("hex")===planSha256,"PLAN_BYTES");
 const plan=loadProtectedRolePlan(bytes,planSha256);
 need(plan.reviewedCodeSha===actualCodeSha,"EXECUTABLE_PIN");
 return runRoleBoundOneWake({plan,env,actualCodeSha,inputs,signal,sessionDeadlineMs,report});
}
// No free-running CLI; this module must only be invoked from the existing
// native protected owner with its live signer/actor/rights callbacks.
// Running it directly MUST NOT start a collector or open a database.
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 console.error("UV022_ONE_WAKE_PROTECTED_OWNER_REQUIRED");
 process.exitCode=2;
}
