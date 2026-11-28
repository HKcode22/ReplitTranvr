/** Exact private POST packet binding for one prospectively selected D1
 * group. It shares V0083 physical request identity and its no-replay ledger.
 * Conditional timing is never inferred from the native partition policy. */
import {createHash} from "node:crypto";
import {verifyP5FuturePostReviewedFrame,type P5ReviewedFuturePostOneGet} from "./phase5V0083FuturePostOriginalDb_v39";
import {assertP6ConditionalPreReceiptMatchesPermit,verifyP6ProspectiveConditionalPreReceipt,conditionalScheduleClock,type P6ConditionalScheduleReceiptTrust} from "./phase6ConditionalScheduleReceipts_v39";
const H=/^[a-f0-9]{64}$/,hold=(s:string):never=>{throw Error("HOLD_P6_CONDITIONAL_POST_BINDING_"+s)};
const sha=(b:Buffer|string)=>createHash("sha256").update(b).digest("hex"),at=conditionalScheduleClock;
export type P6ConditionalPostSourceBinding={schema:"v39.phase6.conditional-post-source-binding.v1";sourceRegistryPath:string;sourceRegistrySha256:string;
 queryDigestSha256:string;policySha256:string;prePacketSha256:string;prePacketBase64:string;anchorBoundPreRetentionNotAfterUtc:string;assessmentWatermarkUtc:string};
export function conditionalPhysicalPostRequestSha(p:Pick<P5ReviewedFuturePostOneGet,"manifestSha256"|"reviewedProviderContractSha256"|"airportIcao"|"plannedSourceFromUtc"|"plannedSourceToUtc"|"fromLocal"|"toLocal"|"airportIanaTimezone"|"postDispatchEarliestUtc"|"postDispatchHardLatestUtc">){
 // Deliberately the exact EXISTING physical one-GET identity. A change of
 // tier, anchor, key, policy, day or process cannot create a second charge.
 return sha(JSON.stringify({schema:"v39.phase6.native-post-physical-one-get-key.v1",manifestSha256:p.manifestSha256,
  providerContractSha256:p.reviewedProviderContractSha256,direction:"Departure",airportIcao:p.airportIcao,
  plannedSourceFromUtc:p.plannedSourceFromUtc,plannedSourceToUtc:p.plannedSourceToUtc,fromLocal:p.fromLocal,toLocal:p.toLocal,airportIanaTimezone:p.airportIanaTimezone,
  postDispatchEarliestUtc:p.postDispatchEarliestUtc,postDispatchHardLatestUtc:p.postDispatchHardLatestUtc}));
}
export function readP6ConditionalPostBinding(packet:any,trust:P6ConditionalScheduleReceiptTrust,now:string,runId:string){
 const b=packet?.conditionalPostSourceBinding as P6ConditionalPostSourceBinding;
 if(!b||Object.keys(b).sort().join("|")!==["schema","sourceRegistryPath","sourceRegistrySha256","queryDigestSha256","policySha256","prePacketSha256","prePacketBase64","anchorBoundPreRetentionNotAfterUtc","assessmentWatermarkUtc"].sort().join("|")||
  b.schema!=="v39.phase6.conditional-post-source-binding.v1"||packet.nativePostSourceBinding!==undefined||
  packet.schema!=="v39.phase5.github-future-post-reviewed-release.v1"||packet.independentSourceContentsUseAndRESTReleaseAttested!==true||
  ![b.sourceRegistrySha256,b.queryDigestSha256,b.policySha256,b.prePacketSha256].every(x=>typeof x==="string"&&H.test(x))||b.policySha256!==trust.expectedPolicySha256||
  !/^data-collection\/phase5\/frozen\/source_[A-Za-z0-9_.-]{8,125}\.json$/.test(b.sourceRegistryPath)||typeof b.prePacketBase64!=="string"||b.prePacketBase64.length>94000)hold("EXACT_SIGNED_BINDING");
 const bytes=Buffer.from(b.prePacketBase64,"base64");if(bytes.length<300||bytes.length>70000||bytes.toString("base64")!==b.prePacketBase64||sha(bytes)!==b.prePacketSha256)hold("ORIGINAL_PRE_BYTES");
 const prePacket=JSON.parse(bytes.toString("utf8"));
 if(prePacket.schema!=="v39.phase5.github-conditional-witnessed-later-pre-reviewed.v1"||prePacket.reviewedCodeSha!==packet.approvedCodeSha)hold("ORIGINAL_PRE_PACKET");
 assertP6ConditionalPreReceiptMatchesPermit(prePacket.conditionalSchedulePreReceipt,prePacket.prePermit);
 const {policy,receipt:pre}=verifyP6ProspectiveConditionalPreReceipt(trust,prePacket.conditionalSchedulePreReceipt,now),o=pre.observation,s=pre.sourceScope,p={...packet.reviewed,githubRunId:runId} as P5ReviewedFuturePostOneGet;
 const f=verifyP5FuturePostReviewedFrame(p),W=at(o.firstScheduledDepartureUtc)+7200000;
 if(policy.reviewedCodeSha!==packet.approvedCodeSha||p.manifestSha256!==o.manifestSha256||p.reviewedSourceRightsSha256!==o.rightsSha256||p.runDayIndex!==o.runDayIndex||
  p.flightInstanceId!==o.serviceKey||p.expectedSelectedTNativeUtc!==o.firstScheduledDepartureUtc||p.airportIcao!==o.originIcao||p.slot!==s.slot||p.reviewedFrameSha256!==s.frameSha256||
  p.reviewedProviderContractSha256!==s.providerContractSha256||p.plannedSourceFromUtc!==s.serviceWindowStartUtc||p.plannedSourceToUtc!==s.serviceWindowEndUtc||
  b.queryDigestSha256!==s.queryDigestSha256||b.anchorBoundPreRetentionNotAfterUtc!==o.sourceExpiresUtc||at(b.assessmentWatermarkUtc)!==W||
  f.start!==W-policy.requestPolicy.dispatchLeadSeconds*1000||f.end!==f.start+policy.requestPolicy.dispatchWindowSeconds*1000||f.end>=W||
  at(o.sourceExpiresUtc)<=W||p.requestSha256!==conditionalPhysicalPostRequestSha(p))hold("FROZEN_CONDITIONAL_REQUEST_SCOPE");
 return {binding:b,prePacketBytes:bytes,pre,policy,packet:p,assessmentWatermarkUtc:b.assessmentWatermarkUtc};
}
