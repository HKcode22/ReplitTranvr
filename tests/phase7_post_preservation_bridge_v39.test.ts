import {describe,it,expect,vi} from "vitest";
import {requirePhase7PostConsumer,consumeCommittedPhase7Post,phase7AuditedPreservationGroups,settleCommittedPhase7PostByTier,type Phase7PostConsumer,type Phase7ConditionalPostConsumer} from "../server/lib/disruption/phase7PostPreservationBridge_v39";
const pin="ab".repeat(32);
const anchor=(id:string,ambiguousIdentity=false)=>({flightInstanceId:id,ambiguousIdentity});
const audit=(ids:string[],anchors:ReturnType<typeof anchor>[],excluded:string[])=>Object.defineProperties({uniqueRetainedPreFlights:ids.length},{privatePreservationAnchors:{value:anchors},privateDecisions:{value:[]},privateAmbiguousPreservationFlightIds:{value:excluded}}) as any;
const receipt=(verifiedGroupCount:number,heldGroupCount:number,excludedAmbiguousGroupCount:number,accountedRetainedFlightCount:number)=>({independentlyReadBack:true as const,sourceMappingPersisted:false as const,providerCalls:0 as const,verifiedGroupCount,heldGroupCount,excludedAmbiguousGroupCount,accountedRetainedFlightCount});
describe("private post preservation admission",()=>{
 it("requires protected policy and consumer before reservation",()=>{
  expect(()=>requirePhase7PostConsumer({},undefined)).toThrow("UNCOMMISSIONED");
  const c={policySha256:pin,preflight:vi.fn(),preserveCommitted:vi.fn()};
  expect(()=>requirePhase7PostConsumer({},c)).toThrow("UNCOMMISSIONED");
  expect(requirePhase7PostConsumer({P6_PHASE7_POST_PRESERVATION_POLICY_SHA256:pin},c)).toBe(c);
 });
 it("does not accept partial readback or log extra private fields",async()=>{
  const a=audit(["a","b"],[anchor("a"),anchor("b")],[]),scope={packet:{}} as any;
  const c:Phase7PostConsumer={policySha256:pin,preflight:vi.fn(),preserveCommitted:vi.fn().mockResolvedValue(receipt(1,1,0,2))};
  await expect(consumeCommittedPhase7Post(c,scope,a)).rejects.toThrow("INCOMPLETE_DURABLE_READBACK_NO_REPLAY");
  vi.mocked(c.preserveCommitted).mockResolvedValue({...receipt(2,0,0,2),privateValue:"NEVER_PUBLIC"} as any);
  expect(JSON.stringify(await consumeCommittedPhase7Post(c,scope,a))).not.toContain("NEVER_PUBLIC");
 });
 it("salvages independently read-back valid groups beside known audit ambiguity",async()=>{
  // Duplicate-only group need not have a singleton anchor. Both groups
  // remain in the denominator. No claim of verified label for ambiguity.
  const a=audit(["a","b","c"],[anchor("a"),anchor("b",true)],["b","c"]),scope={packet:{}} as any;
  const c:Phase7PostConsumer={policySha256:pin,preflight:vi.fn(),preserveCommitted:vi.fn().mockResolvedValue(receipt(1,0,2,3))};
  expect(phase7AuditedPreservationGroups(a).eligible.size).toBe(1);
  expect(await consumeCommittedPhase7Post(c,scope,a)).toMatchObject({verifiedGroupCount:1,excludedAmbiguousGroupCount:2,accountedRetainedFlightCount:3});
  vi.mocked(c.preserveCommitted).mockResolvedValue(receipt(0,0,3,3));
  await expect(consumeCommittedPhase7Post(c,scope,a)).rejects.toThrow("INCOMPLETE_DURABLE_READBACK_NO_REPLAY");
  vi.mocked(c.preserveCommitted).mockResolvedValue(receipt(0,1,2,3));
  await expect(consumeCommittedPhase7Post(c,scope,a)).rejects.toThrow("INCOMPLETE_DURABLE_READBACK_NO_REPLAY");
 });
 it("refuses missing denominator, inconsistent scope, and duplicate exclusions",()=>{
  expect(()=>phase7AuditedPreservationGroups(audit(["a","b"],[anchor("a")],[]))).toThrow("GROUP_DENOMINATOR");
  expect(()=>phase7AuditedPreservationGroups(audit(["a"],[anchor("a")],["a"]))).toThrow("AMBIGUITY_ANCHOR_DRIFT");
  expect(()=>phase7AuditedPreservationGroups(audit(["a"],[],["a","a"]))).toThrow("AMBIGUITY_DENOMINATOR");
 });
});

describe("UV021 W068/W075 independent conditional settlement and native diagnostic disposition",()=>{
 const scope={packet:{}} as any;
 const actual=()=>({independentlyReadBack:true as const,sourceMappingPersisted:false as const,providerCalls:0 as const,
  verifiedGroupCount:1 as const,conditionalObserved:1 as const,physicalObserved:0 as const,observedAtUtc:"2035-01-01T01:00:00.000Z"});
 const conditional=():Phase7ConditionalPostConsumer=>({outcomeTier:"CONDITIONAL_QUERY_FILTERED_SERVICE",policySha256:pin,
  preflight:vi.fn(),readActualPre:vi.fn(),waitForDispatch:vi.fn(),preserveConditionalCommitted:vi.fn().mockResolvedValue(actual())});
 it("attempts the independent exact conditional settlement once even when native diagnostics reject",async()=>{
  const c=conditional(),diagnostic=vi.fn().mockRejectedValue(Error("NATIVE_DIAGNOSTIC_UNAVAILABLE"));
  const r=await settleCommittedPhase7PostByTier(c,scope,diagnostic);
  expect(diagnostic).toHaveBeenCalledTimes(1);expect(c.preserveConditionalCommitted).toHaveBeenCalledExactlyOnceWith(scope);
  expect(r.preservation).toEqual(actual());expect(r.fullObservabilityVerified).toBe(false);
  expect(r.outcomeObservability.status).toBe("POST_CAPTURE_COMMITTED_OUTCOME_AUDIT_HOLD_NO_REPLAY");
  expect(r.outcomeObservability).not.toHaveProperty("byHorizon");
 });
 it("preserves independent native diagnostics when conditional settlement rejects, never marks preservation successful",async()=>{
  const c=conditional();vi.mocked(c.preserveConditionalCommitted).mockRejectedValue(Error("SETTLEMENT_HOLD"));
  const a=audit([],[],[]);a.status="ACTUAL_NATIVE_DIAGNOSTIC";
  const r=await settleCommittedPhase7PostByTier(c,scope,async()=>a);
  expect(r.preservation).toBeNull();expect(r.fullObservabilityVerified).toBe(true);
  expect(r.outcomeObservability.status).toBe("ACTUAL_NATIVE_DIAGNOSTIC");
 });
 it("rejects nonverified conditional receipts and projects only permitted receipt fields",async()=>{
  const c=conditional(),a=audit([],[],[]);
  for(const patch of [{independentlyReadBack:false},{sourceMappingPersisted:true},{providerCalls:1},{verifiedGroupCount:0},{conditionalObserved:0},{physicalObserved:1},{observedAtUtc:"bad"}]){
   vi.mocked(c.preserveConditionalCommitted).mockResolvedValue({...actual(),...patch} as any);
   expect((await settleCommittedPhase7PostByTier(c,scope,async()=>a)).preservation).toBeNull();
  }
  vi.mocked(c.preserveConditionalCommitted).mockResolvedValue({...actual(),privateValue:"NEVER_PUBLIC"} as any);
  const r=await settleCommittedPhase7PostByTier(c,scope,async()=>a);
  expect(r.preservation).toEqual(actual());expect(r.fullObservabilityVerified).toBe(true);
  expect(JSON.stringify(r)).not.toContain("NEVER_PUBLIC");
 });
 it("W075: preserves positive native group readback counts beside a held peer, never a complete settlement",async()=>{
  const a=audit(["a","b","c"],[anchor("a"),anchor("b"),anchor("c",true)],["c"]);
  const c:Phase7PostConsumer={policySha256:pin,preflight:vi.fn(),preserveCommitted:vi.fn().mockResolvedValue({...receipt(1,1,1,3),privateValue:"NEVER_PUBLIC"})};
  const r=await settleCommittedPhase7PostByTier(c,scope,async()=>a);
  expect(c.preserveCommitted).toHaveBeenCalledExactlyOnceWith(scope,a);
  expect(r.preservation).toBeNull();
  expect(r.partialPreservation).toEqual({...receipt(1,1,1,3),status:"NATIVE_POST_PARTIAL_DURABLE_READBACK_NO_REPLAY",completeSettlementVerified:false});
  expect(r.fullObservabilityVerified).toBe(true);
  expect(JSON.stringify(r)).not.toContain("NEVER_PUBLIC");
  for(const invalid of [receipt(0,2,1,3),receipt(1,0,1,3),receipt(1,1,0,3),receipt(2,1,1,3),{...receipt(1,1,1,3),independentlyReadBack:false}]){
   vi.mocked(c.preserveCommitted).mockResolvedValue(invalid as any);
   const result=await settleCommittedPhase7PostByTier(c,scope,async()=>a);
   expect(result.preservation).toBeNull();expect(result.partialPreservation).toBeNull();
  }
  vi.mocked(c.preserveCommitted).mockRejectedValue(Error("UNKNOWN_COMMIT"));
  expect((await settleCommittedPhase7PostByTier(c,scope,async()=>a)).partialPreservation).toBeNull();
  vi.mocked(c.preserveCommitted).mockResolvedValue(receipt(2,0,1,3));
  const complete=await settleCommittedPhase7PostByTier(c,scope,async()=>a);
  expect(complete.preservation).toMatchObject({verifiedGroupCount:2,accountedRetainedFlightCount:3});
  expect(complete.partialPreservation).toBeNull();
 });
 it("native settlement still cannot execute without its native audit",async()=>{
  const c:Phase7PostConsumer={policySha256:pin,preflight:vi.fn(),preserveCommitted:vi.fn()};
  const r=await settleCommittedPhase7PostByTier(c,scope,()=>{throw Error("AUDIT_HOLD")});
  expect(c.preserveCommitted).not.toHaveBeenCalled();expect(r.preservation).toBeNull();expect(r.fullObservabilityVerified).toBe(false);
 });
});
