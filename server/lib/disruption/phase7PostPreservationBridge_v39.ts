/** Private post-capture boundary. No provider action, no authorization creation.
 * The real commissioned consumer must authenticate independent review and
 * perform scoped durable writes/readback; an unconfigured CLI holds pre-spend.
 */
import type {P5ReviewedFuturePostOneGet} from "./phase5V0083FuturePostOriginalDb_v39";
import type {P6PostCommittedScope,auditP6ActualPostOutcomeObservability} from "./phase6ActualPostOutcomeObservability_v39";
export type Phase7PostAudit=ReturnType<typeof auditP6ActualPostOutcomeObservability>;
export interface Phase7PostConsumer{
 readonly outcomeTier?:undefined;
 readonly policySha256:string;
 preflight(p:Readonly<P5ReviewedFuturePostOneGet>):Promise<void>;
 preserveCommitted(scope:Readonly<P6PostCommittedScope>,audit:Phase7PostAudit):Promise<{
  independentlyReadBack:true;sourceMappingPersisted:false;providerCalls:0;
  verifiedGroupCount:number;heldGroupCount:number;excludedAmbiguousGroupCount:number;accountedRetainedFlightCount:number;
 }>;
}
export interface Phase7ConditionalPostConsumer{
 readonly outcomeTier:"CONDITIONAL_QUERY_FILTERED_SERVICE";
 readonly policySha256:string;
 preflight(p:Readonly<P5ReviewedFuturePostOneGet>):Promise<void>;
 readActualPre(p:Readonly<P5ReviewedFuturePostOneGet>):Promise<{observedDbClockUtc:string;observedValidHorizonCount:number;missingPreHorizons:string[]}>;
 waitForDispatch(p:Readonly<P5ReviewedFuturePostOneGet>):Promise<void>;
 preserveConditionalCommitted(scope:Readonly<P6PostCommittedScope>):Promise<{independentlyReadBack:true;sourceMappingPersisted:false;providerCalls:0;verifiedGroupCount:1;conditionalObserved:1;physicalObserved:0;observedAtUtc:string}>;
}
export type Phase7AnyPostConsumer=Phase7PostConsumer|Phase7ConditionalPostConsumer;
const hold=(s:string):never=>{throw Error("HOLD_P7_POST_PRESERVATION_"+s);};
export function requirePhase7PostConsumer(env:NodeJS.ProcessEnv,c?:Phase7PostConsumer):Phase7PostConsumer;
export function requirePhase7PostConsumer(env:NodeJS.ProcessEnv,c?:Phase7AnyPostConsumer):Phase7AnyPostConsumer;
export function requirePhase7PostConsumer(env:NodeJS.ProcessEnv,c?:Phase7AnyPostConsumer):Phase7AnyPostConsumer{
 if(c?.outcomeTier==="CONDITIONAL_QUERY_FILTERED_SERVICE"){
  if(env.P6_CONDITIONAL_POST_RECEIPTS_APPROVED!=="1"||!(/^[a-f0-9]{64}$/).test(c.policySha256)||c.policySha256!==env.P6_CONDITIONAL_POST_POLICY_SHA256||
   typeof c.preflight!=="function"||typeof c.readActualPre!=="function"||typeof c.waitForDispatch!=="function"||typeof c.preserveConditionalCommitted!=="function")return hold("CONDITIONAL_UNCOMMISSIONED");
  return c;
 }
 if(!c||!(/^[a-f0-9]{64}$/).test(c.policySha256)||/^([a-f0-9])\1{63}$/.test(c.policySha256)||
  c.policySha256!==env.P6_PHASE7_POST_PRESERVATION_POLICY_SHA256||
  typeof c.preflight!=="function"||typeof c.preserveCommitted!=="function")return hold("UNCOMMISSIONED");
 return c;
}
/** Only the read-only committed source audit may classify scientifically
 * ambiguous groups. An absent proof, failed write or unknown commit is NOT
 * an ambiguity exclusion. The complete retained denominator stays visible. */
export function phase7AuditedPreservationGroups(a:Phase7PostAudit){
 if(!Array.isArray(a.privateAmbiguousPreservationFlightIds)||Object.getOwnPropertyDescriptor(a,"privateAmbiguousPreservationFlightIds")?.enumerable!==false||
  !Array.isArray(a.privatePreservationAnchors)||!Number.isSafeInteger(a.uniqueRetainedPreFlights)||a.uniqueRetainedPreFlights<0)hold("PRIVATE_GROUP_CLASSIFICATION");
 const excluded=new Set(a.privateAmbiguousPreservationFlightIds),eligible=new Map<string,typeof a.privatePreservationAnchors[number][]>();
 if(excluded.size!==a.privateAmbiguousPreservationFlightIds.length||[...excluded].some(k=>typeof k!=="string"||!k))hold("AMBIGUITY_DENOMINATOR");
 for(const h of a.privatePreservationAnchors){
  if(!h.flightInstanceId||h.ambiguousIdentity!==excluded.has(h.flightInstanceId))hold("AMBIGUITY_ANCHOR_DRIFT");
  if(excluded.has(h.flightInstanceId))continue;
  const rows=eligible.get(h.flightInstanceId)??[];rows.push(h);eligible.set(h.flightInstanceId,rows);
 }
 if(eligible.size+excluded.size!==a.uniqueRetainedPreFlights)hold("GROUP_DENOMINATOR");
 return {eligible,excluded};
}
async function readCommittedPhase7PostGroupReceipt(c:Phase7PostConsumer,s:Readonly<P6PostCommittedScope>,a:Phase7PostAudit){
 if(!Array.isArray(a.privatePreservationAnchors)||!Array.isArray(a.privateDecisions)||
  Object.getOwnPropertyDescriptor(a,"privatePreservationAnchors")?.enumerable!==false||
  Object.getOwnPropertyDescriptor(a,"privateDecisions")?.enumerable!==false||
  a.privatePreservationAnchors.some(x=>x.manifestSha256!==s.packet.manifestSha256||x.rightsSha256!==s.packet.reviewedSourceRightsSha256||
   x.runDayIndex!==s.packet.runDayIndex||x.airportIcao!==s.packet.airportIcao||x.frameSha256!==s.packet.reviewedFrameSha256))
  hold("PRIVATE_HANDOFF_DRIFT");
 const groups=phase7AuditedPreservationGroups(a);
 const receipt=await c.preserveCommitted(s,a);
 if(!receipt||receipt.independentlyReadBack!==true||receipt.sourceMappingPersisted!==false||receipt.providerCalls!==0||
  ![receipt.verifiedGroupCount,receipt.heldGroupCount,receipt.excludedAmbiguousGroupCount,receipt.accountedRetainedFlightCount].every(n=>Number.isSafeInteger(n)&&n>=0)||
  receipt.accountedRetainedFlightCount!==a.uniqueRetainedPreFlights||
  receipt.excludedAmbiguousGroupCount!==groups.excluded.size||
  receipt.verifiedGroupCount+receipt.heldGroupCount!==groups.eligible.size||
  receipt.verifiedGroupCount+receipt.heldGroupCount+receipt.excludedAmbiguousGroupCount!==receipt.accountedRetainedFlightCount)
  hold("INCOMPLETE_DURABLE_READBACK_NO_REPLAY");
 // Allow-list counts from the exact consumer. A held group is not
 // ambiguity and does not invalidate an independently committed peer.
 return {independentlyReadBack:true as const,sourceMappingPersisted:false as const,providerCalls:0 as const,
  verifiedGroupCount:receipt.verifiedGroupCount,heldGroupCount:receipt.heldGroupCount,excludedAmbiguousGroupCount:receipt.excludedAmbiguousGroupCount,
  accountedRetainedFlightCount:receipt.accountedRetainedFlightCount};
}
export async function consumeCommittedPhase7Post(c:Phase7PostConsumer,s:Readonly<P6PostCommittedScope>,a:Phase7PostAudit){
 const {heldGroupCount,...complete}=await readCommittedPhase7PostGroupReceipt(c,s,a);
 if(heldGroupCount!==0)hold("INCOMPLETE_DURABLE_READBACK_NO_REPLAY");
 return complete;
}

/** The conditional consumer independently verifies the already committed
 * original, exact PRE tier, signed outcome review and durable readback.
 * Native physical observability is a separate evidence surface, not its
 * authorization. Preserve a genuinely verified conditional result even
 * when native diagnostics fail; never fabricate physical evidence, hide a
 * failed diagnostic, repeat a provider call or mark the combined run green.
 * Native preservation remains strictly dependent on its actual native audit.
 */
export async function settleCommittedPhase7PostByTier(c:Phase7AnyPostConsumer,s:Readonly<P6PostCommittedScope>,
 readAudit:()=>Promise<Phase7PostAudit>){
 const failedAudit=()=>({status:"POST_CAPTURE_COMMITTED_OUTCOME_AUDIT_HOLD_NO_REPLAY",
  physicalGateOutLabels:0,physicalRunwayLabels:0,providerCalls:0});
 // Contain a synchronous diagnostic exception as well as an async rejection.
 const diagnostic=Promise.resolve().then(readAudit);
 if(c.outcomeTier==="CONDITIONAL_QUERY_FILTERED_SERVICE"){
  const [audit,settled]=await Promise.allSettled([diagnostic,Promise.resolve().then(()=>c.preserveConditionalCommitted(s))]);
  let preservation:null|Awaited<ReturnType<Phase7ConditionalPostConsumer["preserveConditionalCommitted"]>>=null;
  if(settled.status==="fulfilled"){
   const r=settled.value;
   if(r?.independentlyReadBack===true&&r.sourceMappingPersisted===false&&r.providerCalls===0&&r.verifiedGroupCount===1&&r.conditionalObserved===1&&r.physicalObserved===0&&
     typeof r.observedAtUtc==="string"&&Number.isFinite(Date.parse(r.observedAtUtc))&&new Date(r.observedAtUtc).toISOString()===r.observedAtUtc)
    preservation={independentlyReadBack:true,sourceMappingPersisted:false,providerCalls:0,verifiedGroupCount:1,
     conditionalObserved:1,physicalObserved:0,observedAtUtc:r.observedAtUtc};
  }
  return {outcomeObservability:audit.status==="fulfilled"?{...audit.value}:failedAudit(),preservation,
   fullObservabilityVerified:audit.status==="fulfilled",partialPreservation:null};
 }
 let a:Phase7PostAudit;
 try{a=await diagnostic;}catch{return {outcomeObservability:failedAudit(),preservation:null,fullObservabilityVerified:false,partialPreservation:null};}
 let preservation:null|Awaited<ReturnType<typeof consumeCommittedPhase7Post>>=null;
 let partialPreservation:null|(Awaited<ReturnType<typeof readCommittedPhase7PostGroupReceipt>>&{
  status:"NATIVE_POST_PARTIAL_DURABLE_READBACK_NO_REPLAY";completeSettlementVerified:false})=null;
 try{
  const {heldGroupCount,...verified}=await readCommittedPhase7PostGroupReceipt(c,s,a);
  if(heldGroupCount===0)preservation=verified;
  else if(verified.verifiedGroupCount>0)partialPreservation={...verified,heldGroupCount,
   status:"NATIVE_POST_PARTIAL_DURABLE_READBACK_NO_REPLAY",completeSettlementVerified:false};
 }catch{/* unknown, invalid or incomplete evidence; capture already committed; no replay */}
 return {outcomeObservability:{...a},preservation,fullObservabilityVerified:true,partialPreservation};
}
