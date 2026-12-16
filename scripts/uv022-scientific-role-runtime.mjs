// One bounded scientific review step in an EXISTING protected owner process.
// Issuer and publisher are invoked in different step-scoped role processes.
// The existing owner transports private wires; this module never creates
// a second workflow, signer, queue, IPC protocol, or paid/admission authority.
import {pathToFileURL} from "node:url";
import {createProtectedSignedReviewTick} from "../server/collection/review-wake.mjs";
import {openUv022ProtectedReviewRole} from "./uv022-one-wake-runtime.mjs";
const need=(ok,why)=>{if(!ok)throw Error("UV022_SCIENTIFIC_ROLE_"+why)};
const modes=Object.freeze({
 ISSUE_DETACHED_PRE_ATTESTATION:Object.freeze({kind:"PRE_ATTESTATION",issuer:true}),
 PUBLISH_DETACHED_PRE_ATTESTATION:Object.freeze({kind:"PRE_ATTESTATION",issuer:false}),
 ISSUE_DETACHED_SETTLEMENT_SWEEP:Object.freeze({kind:"POST_REVIEW",issuer:true}),
 PUBLISH_DETACHED_SETTLEMENT:Object.freeze({kind:"POST_REVIEW",issuer:false})
});

// Pure step executor. The supplied port must already be opened by the
// protected role plan; in production only openUv022ProtectedReviewRole does so.
// The issuer result intentionally retains non-enumerable privateWires for
// the owner's existing same-run private handoff, NEVER for stdout or logs.
export async function executeUv022ScientificRoleStep({mode,port,issuerReceipt,limit,signal}){
 const cfg=modes[mode];
 need(cfg&&port&&typeof port.run==="function"&&typeof port.close==="function"&&
  Number.isSafeInteger(limit)&&limit>=1&&limit<=96&&typeof signal?.aborted==="boolean","CONFIG");
 need(cfg.issuer?issuerReceipt===undefined:issuerReceipt&&typeof issuerReceipt==="object","HANDOFF_SCOPE");
 try{
  if(signal.aborted)return Object.freeze({status:"SIGNED_REVIEW_STOPPED",providerCalls:0});
  if(cfg.issuer){
   const r=await port.run();
   // An issuer's private wires must never be an enumerable report field,
   // and a malformed signing response cannot reach the publishing step.
   need(r&&typeof r.status==="string"&&/^[A-Z][A-Z0-9_]{0,95}$/.test(r.status)&&
    Number.isSafeInteger(r.issued)&&r.issued>=0&&r.issued<=limit&&
    Array.isArray(r.privateWires)&&r.privateWires.length===r.issued&&
    Object.getOwnPropertyDescriptor(r,"privateWires")?.enumerable===false&&
    r.providerCalls===0&&r.databaseWrites===0,"ISSUER_RESULT");
   return r;
  }
  // Reuse the existing publisher's exact readback/ACK logic: once per
  // identity, no mutation retry after an unknown write, independent peers
  // continue. A missing private handoff stays an explicit no-replay hold.
  const tick=createProtectedSignedReviewTick({
   kind:cfg.kind,limit,signal,issue:async()=>issuerReceipt,
   publish:entry=>port.run(entry)
  });
  return await tick();
 }finally{await port.close()}
}

// Real role-local owner adapter. Existing main GitHub workflow, code pin,
// signer isolation, database roles and actual owner admission are enforced
// before the first connection by openUv022ProtectedReviewRole.
export async function runUv022ProtectedScientificRoleStep({env,actualCodeSha,mode,input,issuerReceipt,limit,signal,ownerAdmission}){
 need(Object.hasOwn(modes,mode),"MODE");
 need(Number.isSafeInteger(limit)&&limit>=1&&limit<=96&&typeof signal?.aborted==="boolean","CONFIG");
 need(modes[mode].issuer?issuerReceipt===undefined:issuerReceipt&&typeof issuerReceipt==="object","HANDOFF_SCOPE");
 // Refuse invalid bounds and a missing owner handoff before opening any
 // restricted signer/publisher pool. The existing owner supplies both.
 const port=await openUv022ProtectedReviewRole({env,actualCodeSha,mode,input,signal,ownerAdmission});
 return executeUv022ScientificRoleStep({mode,port,issuerReceipt,limit,signal});
}

// Not an executable on the isolated branch and never self-authorizes.
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 console.error("UV022_SCIENTIFIC_ROLE_PROTECTED_OWNER_REQUIRED");
 process.exitCode=2;
}
