/** Exact private permit handoff, never a proof signer or legal review.
 * A commissioned independent port must return genuine signed evidence. */
import {parsePhase7ProtectedPrePolicy} from "./phase7ProtectedPreResolver_v39.ts";
import {hashPhase7DurableCandidate} from "./phase7DurableDerivedBundleCandidate_v39.ts";
import {verifyPhase7SignedPreFieldProof,isP7StandaloneConditionalT6} from "./phase7SignedPreFieldProof_v39.ts";
import {P5_CURRENT_CONDITIONAL_REVIEW_LEAD_SECONDS} from "./phase5ConditionalFidsServiceRecovery_v39.ts";
import {prepareP5ConditionalPrePermitPageFromSignedReviews,buildP5ConditionalPreProofPage,completeP5ConditionalPreProofPage,assertP5ProofAttachedConditionalPacket,p5StandaloneT6SourceLifetimeAllowsPair} from "./phase5ConditionalPrePermitPreparation_v39.ts";
const conditionalResolvedPages=new WeakMap();
const conditionalResolvedClocks=new WeakMap();
const conditionalOptionalReceiptPlans=new WeakMap();
const hold=s=>{throw Error("HOLD_P7_PRE_PROOF_PUBLICATION_"+s);};
const iso=x=>typeof x==="string"&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const horizons={"T-24h":86400000,"T-6h":21600000,"T-90m":5400000};
const nativeProofLeadSeconds=900; // distinct existing native proof boundary
/** Only use after the complete exact proof set has been cryptographically
 * authenticated. Elapsed individual evidence is missingness, not a reason to
 * discard peers. Future issuance and malformed clocks are shared trust holds. */
export function partitionP7VerifiedProofClock(rows,at,minimumLeadSeconds=nativeProofLeadSeconds){
 if(!iso(at)||!Array.isArray(rows)||rows.length<1||rows.length>96)hold("DATABASE_CLOCK");
 if(!Number.isSafeInteger(minimumLeadSeconds)||minimumLeadSeconds<1||minimumLeadSeconds>3600)hold("VERIFIED_PROOF_CLOCK_SCOPE");
 const now=Date.parse(at),proofLeadMs=minimumLeadSeconds*1000,keys=new Set(),eligibleKeys=[];
 let expiredProofCount=0,insufficientLeadCount=0;
 for(const r of rows){
  if(!/^[a-f0-9]{64}$/.test(r?.key??"")||keys.has(r.key)||!Object.hasOwn(horizons,r.horizon)||
     ![r.selectedTNativeUtc,r.proof?.issuedAtUtc,r.proof?.validUntilUtc].every(iso))hold("VERIFIED_PROOF_CLOCK_SCOPE");
  keys.add(r.key);
  const from=Date.parse(r.proof.issuedAtUtc),until=Date.parse(r.proof.validUntilUtc),cutoff=Date.parse(r.selectedTNativeUtc)-horizons[r.horizon];
  if(from>=until||until>cutoff||from>now)hold("VERIFIED_PROOF_CLOCK_SCOPE");
  if(until<=now){expiredProofCount++;continue;}
  if(cutoff<=now+proofLeadMs){insufficientLeadCount++;continue;}
  eligibleKeys.push(r.key);
 }
 return Object.freeze({eligibleKeys:Object.freeze(eligibleKeys),heldCount:expiredProofCount+insufficientLeadCount,expiredProofCount,insufficientLeadCount});
}
async function readP7ExactPublicationProofSet({preview,env,port,readClock,notBeforeUtc,minimumLeadSeconds=nativeProofLeadSeconds,forbiddenSignerFingerprints=[]}){
 const list=preview?.privateCompletedPackets;
 if(preview?.phase7ProofPreviewOnly!==true||preview.signatureIssued===true||preview.providerCalls!==0||preview.databaseWrites!==0||
    Object.getOwnPropertyDescriptor(preview,"privateCompletedPackets")?.enumerable!==false||!Array.isArray(list)||list.length<1||list.length>96||
    typeof port?.readExactPermitProofs!=="function"||typeof readClock!=="function")hold("PRIVATE_PREVIEW_OR_INDEPENDENT_PORT");
 const policy=parsePhase7ProtectedPrePolicy(env);
 if(forbiddenSignerFingerprints.includes(env.P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256))hold("SIGNER_ALIAS");
 const permits=list.map(x=>x.completed.packet.prePermit),keys=permits.map(hashPhase7DurableCandidate);
 if(new Set(keys).size!==keys.length)hold("DUPLICATE_PERMIT");
 const wires=await port.readExactPermitProofs(Object.freeze(permits.map(p=>Object.freeze(structuredClone(p)))));
 if(!(wires instanceof Map)||wires.size!==keys.length||keys.some(k=>!wires.has(k)))hold("EXACT_PROOF_SET_MISSING");
 // Authenticate every exact wire before allowing any temporal omission.
 // Unknown/missing/extra/tampered evidence is never downgraded to missingness.
 const verified=permits.map((p,i)=>({key:keys[i],horizon:p.horizon,selectedTNativeUtc:p.selectedTNativeUtc,
  proof:verifyPhase7SignedPreFieldProof(env,p,policy.reviewSha256,policy.dispositions,wires.get(keys[i]))}));
 const at=await readClock();
 if(notBeforeUtc!==undefined&&(!iso(at)||!iso(notBeforeUtc)||Date.parse(at)<Date.parse(notBeforeUtc)))hold("PROOF_CLOCK_REGRESSION");
 const partition=partitionP7VerifiedProofClock(verified,at,minimumLeadSeconds);
 return {wires,keys,partition,verified,at};
}
export async function resolveP7PublicationProofs(args){
 const {wires,partition}=await readP7ExactPublicationProofSet({...args,minimumLeadSeconds:nativeProofLeadSeconds});
 // Existing native callers retain their exact complete-page contract.
 if(partition.heldCount)hold("STALE_OR_LATE_PROOF");
 return {phase7ProofRequired:true,phase7ProtectedEnv:args.env,phase7IndependentProofsByPermitSha256:wires};
}

/** Actual conditional review ingress -> original independent proof port ->
 * proof-attached private page. Runtime must supply protected scope/pins from
 * authenticated SOURCE and owner policy. No signer or publication authority. */
export async function resolveP7ConditionalPublicationPage({pool,scope,requestedFlightIds,reviewWire,reviewAuthority,env,port,readClock,forbiddenSignerFingerprints=[]}){
 const protectedEnv=Object.freeze({...env});
 // Preserve the current reviewed floor. A stricter independently
 // selected scope must not silently fall back to the native 900s during
 // proof completion or the final fresh clock. 300s is not activated here.
 if(!Number.isSafeInteger(scope?.minimumReviewLeadSeconds)||scope.minimumReviewLeadSeconds<1||scope.minimumReviewLeadSeconds>3600)hold("PRE_PROOF_CLOCK_SCOPE");
 const minimumLeadSeconds=Math.max(P5_CURRENT_CONDITIONAL_REVIEW_LEAD_SECONDS,scope.minimumReviewLeadSeconds);
 const policy=parsePhase7ProtectedPrePolicy(protectedEnv);
 const proofFp=protectedEnv.P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256;
 if(!/^[a-f0-9]{64}$/.test(proofFp??"")||!reviewAuthority||
    !Array.isArray(reviewAuthority.forbiddenSignerFingerprints)||!Array.isArray(forbiddenSignerFingerprints)||
    proofFp===reviewAuthority.expectedReviewerFingerprintSha256||
    forbiddenSignerFingerprints.includes(proofFp)||
    forbiddenSignerFingerprints.includes(reviewAuthority.expectedReviewerFingerprintSha256)||
    protectedEnv.V39_P5_MANIFEST_SHA256!==scope?.source?.manifestSha256||
    protectedEnv.V39_P5_RIGHTS_SHA256!==scope?.source?.rightsReviewSha256||
    typeof port?.readExactPermitProofs!=="function"||typeof readClock!=="function")hold("CONDITIONAL_PROTECTED_SCOPE_OR_SIGNER_ALIAS");
 const authority={...reviewAuthority,forbiddenSignerFingerprints:[
  ...new Set([...reviewAuthority.forbiddenSignerFingerprints,...forbiddenSignerFingerprints,proofFp])]};
 const prepared=await prepareP5ConditionalPrePermitPageFromSignedReviews(pool,scope,requestedFlightIds,reviewWire,authority,"CENSOR_AUTHENTIC_ELAPSED_PEERS");
 if(prepared.preparedCount+prepared.reviewClockHeldCount!==requestedFlightIds.length)hold("CONDITIONAL_LIVE_SUBSET_DRIFT");
 if(!prepared.preparedCount)return null; // no proof request for an entirely elapsed authenticated page
 // All original signed reviews and exact permits have already been
 // authenticated. Check the real clock once before invoking independent
 // roles: an elapsed peer must not enter an exact proof request and veto
 // eligible siblings. The downstream complete proof authentication and
 // fresh clock check remain mandatory for every requested proof.
 const beforeProofAt=await readClock(),priorAt=prepared.privateBound.observedDbClockUtc;
 if(!iso(beforeProofAt)||!iso(priorAt)||Date.parse(beforeProofAt)<Date.parse(priorAt)||
    !iso(prepared.privateSourceExpiresAtUtc))hold("PRE_PROOF_CLOCK_SCOPE");
 const now=Date.parse(beforeProofAt);
 if(now>=Date.parse(prepared.privateSourceExpiresAtUtc))return null;
 const lead=minimumLeadSeconds*1000;
 const proofPrepared=prepared.privatePrepared.filter(x=>{
  const p=x.privatePermit;
  if(!Object.hasOwn(horizons,p.horizon)||!iso(p.selectedTNativeUtc))hold("PRE_PROOF_CLOCK_SCOPE");
  return Date.parse(p.selectedTNativeUtc)-horizons[p.horizon]>now+lead;
 });
 const reviewClockHeldCount=prepared.reviewClockHeldCount+prepared.preparedCount-proofPrepared.length;
 if(!proofPrepared.length)return null;
 const preview=buildP5ConditionalPreProofPage(proofPrepared);
 const exact=await readP7ExactPublicationProofSet({preview,env:protectedEnv,port,readClock,notBeforeUtc:beforeProofAt,minimumLeadSeconds,
  forbiddenSignerFingerprints:[...forbiddenSignerFingerprints,authority.expectedReviewerFingerprintSha256]});
 const {partition}=exact;
 if(!partition.eligibleKeys.length)return null; // every authentic member elapsed; no registry or retry
 const live=new Set(partition.eligibleKeys);
 const livePrepared=proofPrepared.filter((_,i)=>live.has(exact.keys[i]));
 if(livePrepared.length!==live.size)hold("CONDITIONAL_LIVE_SUBSET_DRIFT");
 const livePreview=partition.heldCount?buildP5ConditionalPreProofPage(livePrepared):preview;
 const liveWires=new Map(partition.eligibleKeys.map(k=>[k,exact.wires.get(k)]));
 const done=completeP5ConditionalPreProofPage(livePreview,protectedEnv,policy.reviewSha256,policy.dispositions,liveWires);
 // Count only the already authenticated live PRE page. These are receipt
 // acknowledgements at proof resolution, NOT committed Stage14 tasks,
 // paired labels or a qualified Phase7 release.
 const standalone=scope.source.horizon==="T-6h"?done.privateAttachedPackets.filter(x=>isP7StandaloneConditionalT6(x.packet.prePermit)):[];
 const lifetimePossible=standalone.filter(x=>p5StandaloneT6SourceLifetimeAllowsPair(prepared.privateSourceExpiresAtUtc,x.packet.prePermit.selectedTNativeUtc)).length;
 // Optional paired-outcome receipt work must not delay or veto the
 // independently proof-attached base PRE registry. Keep its exact full-page
 // plan private and inert until the real registry append returns readback.
 // The two existing optional reviewers can reauthenticate the original
 // full signed review and reconstruct only exact preserved tasks. Never
 // rewrite the signed review or ask for receipts for omitted tasks.
 const result=Object.freeze(Object.defineProperties({...done,reviewClockHeldCount,proofClockHeldCount:partition.heldCount,expiredProofCount:partition.expiredProofCount,insufficientProofLeadCount:partition.insufficientLeadCount,standaloneReceiptAcknowledgedCount:0,standaloneReceiptDeferredCount:standalone.length},{privateAttachedPackets:{value:done.privateAttachedPackets,enumerable:false},privateSourceExpiresAtUtc:{value:prepared.privateSourceExpiresAtUtc,enumerable:false}}));
 if(lifetimePossible>0&&protectedEnv.P6_CONDITIONAL_POST_RECEIPTS_APPROVED==="1"&&
    protectedEnv.P6_STANDALONE_T6_SCHEDULE_POLICY_BASE64&&protectedEnv.P6_STANDALONE_T6_SCHEDULE_POLICY_SHA256&&
    typeof port.publishStandaloneT6PreReviews==="function"){
  const packets=done.privateAttachedPackets;
  conditionalOptionalReceiptPlans.set(result,{attempted:false,port,
   page:{reviewWire:structuredClone(reviewWire),tasks:packets.map(x=>{
    const permitSha256=hashPhase7DurableCandidate(x.packet.prePermit);
    return {permitSha256,taskPacketSha256:x.packetSha256,fieldProof:structuredClone(liveWires.get(permitSha256))};
   })}});
 }
 conditionalResolvedPages.set(result,Object.freeze({reviewerFingerprintSha256:authority.expectedReviewerFingerprintSha256,
  proofReviewerFingerprintSha256:proofFp,reviewedCodeSha:authority.expectedReviewedCodeSha,
  source:structuredClone(scope.source),protocolSha256:scope.protocolSha256,externalContentUseReviewSha256:scope.externalContentUseReviewSha256,
  populationQueryId:scope.expectedPopulationQueryId,responseSha256:scope.expectedResponseSha256,
  sourceExpiresAtUtc:prepared.privateSourceExpiresAtUtc,observedDbClockUtc:undefined,
  ...(authority.independentlyApprovedStandaloneProtocolSha256===undefined?{}:{standaloneProtocolSha256:authority.independentlyApprovedStandaloneProtocolSha256})}));
 // Preserve only authenticated clock metadata for members actually returned.
 // Never retain a path to reintroduce omitted evidence.
 conditionalResolvedClocks.set(result,Object.freeze({at:exact.at,minimumLeadSeconds,rows:Object.freeze(exact.verified.filter(r=>live.has(r.key)).map(r=>Object.freeze({
  key:r.key,horizon:r.horizon,selectedTNativeUtc:r.selectedTNativeUtc,
  proof:Object.freeze({issuedAtUtc:r.proof.issuedAtUtc,validUntilUtc:r.proof.validUntilUtc})})))}));
 return result;
}

/** Recheck the SAME already-authenticated page at the fresh database clock
 * immediately before registry signing. No new proof request or publication,
 * no resurrection of omitted peers, no changed permit or signed bytes.
 * A shared trust failure still holds the whole page. */
export function refreshP7ResolvedConditionalPageClock(page,at){
 const binding=conditionalResolvedPages.get(page),clocks=conditionalResolvedClocks.get(page);
 if(!binding||!clocks||page.privateSourceExpiresAtUtc!==binding.sourceExpiresAtUtc||
    !iso(at)||!iso(clocks.at)||Date.parse(at)<Date.parse(clocks.at)||
    !Array.isArray(page.privateAttachedPackets)||page.packetCount!==page.privateAttachedPackets.length||
    page.packetCount!==clocks.rows.length)hold("FRESH_RESOLVED_CONDITIONAL_PAGE_REQUIRED");
 // Even an elapsed member must match the original attached bytes and permit.
 // The proof metadata was verified before entering this private provenance map.
 for(let i=0;i<clocks.rows.length;i++){
  const x=page.privateAttachedPackets[i],r=clocks.rows[i];
  assertP5ProofAttachedConditionalPacket(x);
  if(hashPhase7DurableCandidate(x.packet.prePermit)!==r.key||
     x.packet.prePermit.horizon!==r.horizon||x.packet.prePermit.selectedTNativeUtc!==r.selectedTNativeUtc)
   hold("FRESH_RESOLVED_CONDITIONAL_MEMBER_DRIFT");
 }
 if(Date.parse(at)>=Date.parse(binding.sourceExpiresAtUtc))return null;
 const partition=partitionP7VerifiedProofClock(clocks.rows,at,clocks.minimumLeadSeconds);
 if(!partition.eligibleKeys.length)return null;
 const live=new Set(partition.eligibleKeys),packets=Object.freeze(page.privateAttachedPackets.filter((_,i)=>live.has(clocks.rows[i].key)));
 if(packets.length!==live.size)hold("FRESH_RESOLVED_CONDITIONAL_MEMBER_DRIFT");
 const next=Object.freeze(Object.defineProperties({...page,packetCount:packets.length,
  proofClockHeldCount:page.proofClockHeldCount+partition.heldCount,
  expiredProofCount:page.expiredProofCount+partition.expiredProofCount,
  insufficientProofLeadCount:page.insufficientProofLeadCount+partition.insufficientLeadCount,
  standaloneReceiptAcknowledgedCount:0,
  standaloneReceiptDeferredCount:binding.source.horizon==="T-6h"?packets.filter(x=>isP7StandaloneConditionalT6(x.packet.prePermit)).length:0},
  {privateAttachedPackets:{value:packets,enumerable:false},privateSourceExpiresAtUtc:{value:binding.sourceExpiresAtUtc,enumerable:false}}));
 conditionalResolvedPages.set(next,binding);
 conditionalResolvedClocks.set(next,Object.freeze({at,minimumLeadSeconds:clocks.minimumLeadSeconds,rows:Object.freeze(clocks.rows.filter(r=>live.has(r.key)))}));
 // Share the original once-only latch. At publication project the exact
 // still-live committed subset, never resurrect any removed task.
 const optional=conditionalOptionalReceiptPlans.get(page);
 if(optional)conditionalOptionalReceiptPlans.set(next,optional);
 return next;
}

/** Invoked only AFTER the existing actual independently read-back signed
 * LATER_PRE registry append. The optional issuer still authenticates its own
 * exact signed review, proofs and fresh original. A bad/unknown ACK is a
 * terminal HOLD, not an invitation to retry either the receipt or base PRE.
 * This is an operational ordering check, not new scientific authority. */
export async function publishP7StandaloneReceiptsAfterRegistry(page,committed){
 const binding=conditionalResolvedPages.get(page),clocks=conditionalResolvedClocks.get(page);
 if(!binding||!clocks||!Array.isArray(page.privateAttachedPackets)||page.packetCount!==page.privateAttachedPackets.length||
    page.packetCount!==clocks.rows.length)hold("ACTUAL_RESOLVED_CONDITIONAL_PAGE_REQUIRED");
 const plan=conditionalOptionalReceiptPlans.get(page);
 const deferred=page.privateAttachedPackets.filter(x=>isP7StandaloneConditionalT6(x.packet.prePermit)).length;
 if(!plan)return {committedCount:0,deferredCount:deferred};
 if(committed?.status!=="REVIEWED_LATER_SHARD_AND_SIGNED_DAY_APPEND_ACTUAL_READBACK_NO_GO"||
    committed.automatedDelegatedDaySignatureIssued!==true||committed.runDayIndex!==binding.source.runDayIndex||
    committed.verifiedPacketCount!==page.packetCount||!/^[a-f0-9]{64}$/.test(committed.indexSha256??"")||
    committed.providerCalls!==0||committed.phase6PaidGo!==false)hold("STANDALONE_BASE_REGISTRY_READBACK_REQUIRED");
 if(plan.attempted)hold("STANDALONE_RECEIPT_ALREADY_ATTEMPTED_NO_REPLAY");
 const byPermit=new Map(plan.page.tasks.map(t=>[t.permitSha256,t])),permits=[],tasks=[];
 if(byPermit.size!==plan.page.tasks.length)hold("STANDALONE_BASE_REGISTRY_READBACK_REQUIRED");
 for(const x of page.privateAttachedPackets){
  assertP5ProofAttachedConditionalPacket(x);
  const p=x.packet.prePermit,t=byPermit.get(hashPhase7DurableCandidate(p));
  if(!t||x.packetSha256!==t.taskPacketSha256)hold("STANDALONE_BASE_REGISTRY_READBACK_REQUIRED");
  // The committed base page was authenticated above, including every
  // inapplicable peer. Only members that can enter this optional paired
  // outcome path need independent receipt rereview. Keep the complete
  // signed original review wire and exact selected packet/proof bytes.
  if(isP7StandaloneConditionalT6(p)&&p5StandaloneT6SourceLifetimeAllowsPair(binding.sourceExpiresAtUtc,p.selectedTNativeUtc)){
   permits.push(p);tasks.push(t);
  }
 }
 const lifetimePossible=permits.length;
 if(!lifetimePossible)return {committedCount:0,deferredCount:deferred};
 plan.attempted=true;
 const ack=await plan.port.publishStandaloneT6PreReviews(Object.freeze(permits),{reviewWire:plan.page.reviewWire,tasks});
 if(!Number.isSafeInteger(ack?.committedCount)||ack.committedCount<0||ack.committedCount>lifetimePossible)
  hold("STANDALONE_RECEIPT_ACK_SCOPE");
 return {committedCount:ack.committedCount,deferredCount:deferred-ack.committedCount};
}

/** Module-local provenance for the exact proof-resolved page, not a caller declaration. */
export function readP7ResolvedConditionalPageBinding(page){
 const binding=conditionalResolvedPages.get(page),clocks=conditionalResolvedClocks.get(page);
 if(!binding||!clocks||page.privateSourceExpiresAtUtc!==binding.sourceExpiresAtUtc)hold("ACTUAL_RESOLVED_CONDITIONAL_PAGE_REQUIRED");
 // Expose the exact existing authenticated proof-page lead to the final
 // delegated signer. No duplicate policy constant or caller-set override.
 return structuredClone({...binding,minimumReviewLeadSeconds:clocks.minimumLeadSeconds});
}
