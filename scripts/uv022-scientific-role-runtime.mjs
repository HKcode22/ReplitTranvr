// One bounded scientific review step in an EXISTING protected owner process.
// Issuer and publisher are invoked in different step-scoped role processes.
// The existing owner transports private wires; this module never creates
// a second workflow, signer, queue, IPC protocol, or paid/admission authority.
import {pathToFileURL} from "node:url";
import {createProtectedSignedReviewTick} from "../server/collection/review-wake.mjs";
import {createProtectedPreReviewPublicationTick} from "../server/collection/protected-runtime.mjs";
import {openUv022ProtectedReviewRole} from "./uv022-one-wake-runtime.mjs";
const need=(ok,why)=>{if(!ok)throw Error("UV022_SCIENTIFIC_ROLE_"+why)};
const modes=Object.freeze({
 ISSUE_PRE_PROOF:Object.freeze({family:"PRE_PROOF",issuer:true}),
 PUBLISH_PRE_PROOF:Object.freeze({family:"PRE_PROOF",issuer:false}),
 ISSUE_DETACHED_PRE_ATTESTATION:Object.freeze({family:"SIGNED",kind:"PRE_ATTESTATION",issuer:true}),
 PUBLISH_DETACHED_PRE_ATTESTATION:Object.freeze({family:"SIGNED",kind:"PRE_ATTESTATION",issuer:false}),
 ISSUE_DETACHED_SETTLEMENT_SWEEP:Object.freeze({family:"SIGNED",kind:"POST_REVIEW",issuer:true}),
 PUBLISH_DETACHED_SETTLEMENT:Object.freeze({family:"SIGNED",kind:"POST_REVIEW",issuer:false})
});
const count=(x,limit)=>Number.isSafeInteger(x)&&x>=0&&x<=limit;
const signedExpected=cfg=>cfg.kind==="PRE_ATTESTATION"?"DETACHED_PRE_ATTESTATION_BATCH_NO_GO":"DETACHED_POST_SETTLEMENT_REVIEW_BATCH_NO_GO";
const preProofStatuses=new Set(["PRE_REVIEW_SWEEP_COMPLETE","PRE_REVIEW_SWEEP_PARTIAL","NO_DUE_WORK",
 "PRE_REVIEW_STOPPED","PRE_REVIEW_HOLD","PRE_REVIEW_COMMISSIONING_UNAVAILABLE","PRE_REVIEW_ROSTER_UNAVAILABLE"]);
const signedStatuses=Object.freeze({
 PRE_ATTESTATION:new Set(["DETACHED_PRE_ATTESTATION_BATCH_NO_GO","DETACHED_PRE_ATTESTATION_HOLD",
  "DETACHED_PRE_ATTESTATION_COMMISSIONING_UNAVAILABLE","DETACHED_PRE_ATTESTATION_SELECTION_UNAVAILABLE"]),
 POST_REVIEW:new Set(["DETACHED_POST_SETTLEMENT_REVIEW_BATCH_NO_GO","DETACHED_POST_SWEEP_HOLD",
  "DETACHED_POST_SWEEP_SELECTION_UNAVAILABLE"])
});
const validIssuer=(cfg,r,limit)=>{
 if(!r||typeof r!=="object"||Array.isArray(r)||r.providerCalls!==0||r.databaseWrites!==0)return false;
 if(cfg.family==="PRE_PROOF"){
  if(!preProofStatuses.has(r.status)||!count(r.selected,limit)||!count(r.issued,limit)||r.issued>r.selected||
   !count(r.unverified,limit)||!count(r.rejected,limit))return false;
  const already=r.alreadyVerified??0;
  if(!count(already,limit)||r.issued+r.unverified+r.rejected+already>r.selected)return false;
  const proofs=r.privateProofs;
  return Array.isArray(proofs)&&proofs.length===r.issued&&Object.getOwnPropertyDescriptor(r,"privateProofs")?.enumerable===false;
 }
 if(!signedStatuses[cfg.kind]?.has(r.status)||!count(r.selected,limit)||!count(r.issued,limit)||r.issued>r.selected||!count(r.unverified,limit))return false;
 const already=r.alreadyVerified??0,notDue=r.notDue??0;
 if(!count(already,limit)||!count(notDue,limit)||r.issued+r.unverified+already+notDue>r.selected)return false;
 return Array.isArray(r.privateWires)&&r.privateWires.length===r.issued&&
  Object.getOwnPropertyDescriptor(r,"privateWires")?.enumerable===false;
};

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
   // The publisher preflight and issuer completion use one exact validator,
   // so a malformed private handoff cannot be accepted on only one side.
   need(validIssuer(cfg,r,limit),"ISSUER_RESULT");
   return r;
  }
  // The PRE publisher boundary repeats its issuer's exact validator. A
  // stripped proof must be refused before its publisher adapter can run.
  // Detached review sweeps retain their existing member-local hold behavior;
  // the protected production adapter validates their handoff before opening.
  if(cfg.family==="PRE_PROOF")need(validIssuer(cfg,issuerReceipt,limit),"ISSUER_RESULT");
  if(cfg.family==="PRE_PROOF"){
   const tick=createProtectedPreReviewPublicationTick({
    limit,signal,issue:async()=>issuerReceipt,publish:entries=>port.run(entries)
   });
   return await tick();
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
 const cfg=modes[mode];
 need(cfg.issuer?issuerReceipt===undefined:issuerReceipt&&typeof issuerReceipt==="object","HANDOFF_SCOPE");
 // Validate the full private handoff before opening a reader/publisher pool.
 // Invalid bytes cannot consume a restricted DB connection or become an
 // oracle for which part of a malformed review passed database admission.
 if(!cfg.issuer){
  need(validIssuer(cfg,issuerReceipt,limit),"HANDOFF_RESULT");
  // Zero-work PRE proof receipts and any non-publishable detached HOLD are
  // resolved without opening the independent publisher/readback roles.
  // The existing tick logic still supplies the exact sanitized disposition.
  const publishable=cfg.family==="PRE_PROOF"||issuerReceipt.status===signedExpected(cfg);
  if(!publishable||issuerReceipt.issued===0){
   const inert=Object.freeze({run:async()=>{throw Error("UV022_SCIENTIFIC_ROLE_INERT_PUBLISHER_CALLED")},close:async()=>{}});
   return executeUv022ScientificRoleStep({mode,port:inert,issuerReceipt,limit,signal});
  }
 }
 const port=await openUv022ProtectedReviewRole({env,actualCodeSha,mode,input,signal,ownerAdmission});
 return executeUv022ScientificRoleStep({mode,port,issuerReceipt,limit,signal});
}

// Not an executable on the isolated branch and never self-authorizes.
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 console.error("UV022_SCIENTIFIC_ROLE_PROTECTED_OWNER_REQUIRED");
 process.exitCode=2;
}
