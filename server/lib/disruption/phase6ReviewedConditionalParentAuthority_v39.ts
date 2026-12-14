/** Future-only reviewed automatic conditional route admission. This is the
 * existing parent and existing protected policy commitment, not a new
 * scheduler, paid role, reviewer key or approval flag. The currently
 * reviewed manual-only scope produces no authority.
 */
import {readFileSync} from "node:fs";
import {compileP6ConditionalSchedulePolicy,P6_CONDITIONAL_POST_REVIEW_PATH} from "./phase6ConditionalSchedulePolicyCompiler_v39";
import {validateP6AutomaticConditionalPostScope,type P6AutomaticConditionalPostTier} from "./phase6ConditionalScheduleReceipts_v39";
import {readP6ConditionalPostBinding,readP6StandaloneT6PostBinding} from "./phase6ConditionalPostRequestBinding_v39";
import {hashPhase7DurableCandidate as hash} from "./phase7DurableDerivedBundleCandidate_v39";
import type {P5ReviewedFuturePostOneGet} from "./phase5V0083FuturePostOriginalDb_v39";
const hold=(s:string):never=>{throw Error("HOLD_P6_STORED_POST_PARENT_"+s)};
const approvals=new WeakMap<object,ReturnType<typeof compileP6ConditionalSchedulePolicy>>();
const instant=(s:unknown)=>typeof s==="string"&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s?Date.parse(s):NaN;
export function openP6AutomaticConditionalParentAuthority(env:NodeJS.ProcessEnv,reviewBytes=readFileSync(P6_CONDITIONAL_POST_REVIEW_PATH)){
 if(env.P6_CONDITIONAL_POST_RECEIPTS_APPROVED!=="1")return undefined;
 const review=JSON.parse(reviewBytes.toString("utf8"));
 if(review?.automaticPostParentApproved===false&&!Object.hasOwn(review,"automaticPostParentScope"))return undefined;
 const c=compileP6ConditionalSchedulePolicy(env,reviewBytes,true);
 if(c.policyCommitmentSha256!==env.P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256)hold("CONDITIONAL_AUTOMATIC_COMMITMENT");
 if(!validateP6AutomaticConditionalPostScope(c.policy))hold("CONDITIONAL_AUTOMATIC_SCOPE");
 const a=Object.freeze({status:"PROSPECTIVE_CONDITIONAL_PARENT_POLICY_VERIFIED",policySha256:c.policySha256});
 approvals.set(a,c);return a;
}
/** A changed optional activation commitment cannot admit a conditional
 * child. It also must not stop independently authorized native routes.
 * Only the two exact optional-scope refusals can be isolated: shared
 * policy/compiler, signature, I/O and other errors still propagate.
 * A HOLD is surfaced to the existing heartbeat, even alongside native ACKs.
 */
export function readP6AutomaticConditionalParentDisposition(env:NodeJS.ProcessEnv,reviewBytes?:Buffer){
 try{
  const authority=openP6AutomaticConditionalParentAuthority(env,reviewBytes);
  return Object.freeze({authority,conditionalAutomaticScopeHold:false});
 }catch(e){
  if(!(e instanceof Error)||!["HOLD_P6_STORED_POST_PARENT_CONDITIONAL_AUTOMATIC_COMMITMENT","HOLD_P6_STORED_POST_PARENT_CONDITIONAL_AUTOMATIC_SCOPE"].includes(e.message))throw e;
  return Object.freeze({authority:undefined,conditionalAutomaticScopeHold:true});
 }
}
export function p6AutomaticConditionalParentAllows(authority:object|undefined,tier:P6AutomaticConditionalPostTier,route:any,clock:string){
 const c=authority&&approvals.get(authority),s=c&&validateP6AutomaticConditionalPostScope(c.policy);
 if(!c||!s)return false;
 const now=instant(clock),from=instant(route?.notBeforeUtc),until=instant(route?.hardLatestUtc),
  effective=instant(s.effectiveUtc),expiry=instant(s.validUntilUtc);
 return [now,from,until,effective,expiry].every(Number.isFinite)&&
  Number.isSafeInteger(route.runDayIndex)&&route.runDayIndex>=s.firstEligibleRunDayIndex&&route.runDayIndex<=c.policy.lastRunDayIndex&&
  s.approvedTiers.includes(tier)&&from>=effective&&now>=effective&&now>=from&&now<until&&until<expiry;
}
/** Exact signed packet and separate receipt proof, already authenticated by
 * the restricted stored reader. The existing child still independently
 * preflights actual PRE and reads it again at dispatch before REVIEW/RESERVE.
 * Parent admission alone never proves a scientific observation or spends.
 */
export function verifyP6AutomaticConditionalParentPacket(authority:object|undefined,tier:P6AutomaticConditionalPostTier,
 route:any,packet:any,p:P5ReviewedFuturePostOneGet,clock:string,reviewedAtUtc:string){
 const c=authority&&approvals.get(authority),s=c&&validateP6AutomaticConditionalPostScope(c.policy);
 if(!c||!s||!p6AutomaticConditionalParentAllows(authority,tier,route,clock)||
  !Number.isFinite(instant(reviewedAtUtc))||instant(reviewedAtUtc)<instant(s.effectiveUtc)||
  instant(reviewedAtUtc)>instant(clock)||p.runDayIndex!==route.runDayIndex||p.postDispatchHardLatestUtc!==route.hardLatestUtc)
  return hold("CONDITIONAL_AUTOMATIC_ROUTE_SCOPE");
 const b=tier==="WITNESSED_CONDITIONAL"?readP6ConditionalPostBinding(packet,c.trust,clock,p.githubRunId):
  readP6StandaloneT6PostBinding(packet,c,clock,p.githubRunId);
 if(hash(b.packet)!==hash(p)||instant(route.notBeforeUtc)!==instant(b.assessmentWatermarkUtc)-900000)
  hold("CONDITIONAL_AUTOMATIC_PACKET_DRIFT");
 return Object.freeze({status:"EXACT_CONDITIONAL_PARENT_PACKET_VERIFIED_NOT_PAID_RECEIPT",clock,providerCalls:0,databaseWrites:0});
}
