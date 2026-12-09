import {describe,it,expect} from "vitest";
import {decideP5LaterPreEvidencePath,selectP5StandaloneProtocolForPermit} from
 "../server/lib/disruption/phase5StandaloneLaterPreWithoutT24Decision_v39";
const h=(c:string)=>c.repeat(64);
const permit=(horizon:"T-24h"|"T-6h"|"T-90m")=>({
 horizon,expectedSourceResponseSha256:h("a"),
 independentlyReviewedNativeTEvidenceSha256:h("b")
});
const opt=()=>({
 schema:"v39.phase5.standalone-later-asof-no-t24.v1" as const,
 reviewedProtocolSha256:h("c"),
 reviewedOriginalResponseSha256:h("a"),
 reviewedNativeTSemanticsSha256:h("b"),
 missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED" as const,
 independentLaterAsOfAndMissingnessReviewAttested:true as const
});
describe("opt-in standalone later PRE with honest missing T24",()=>{
 it("preserves original T24 and authenticated witness path",()=>{
  expect(decideP5LaterPreEvidencePath(permit("T-24h"))).toBe("NATIVE_T24");
  for(const horizon of ["T-6h","T-90m"] as const)
   expect(decideP5LaterPreEvidencePath({
    ...permit(horizon),reviewedT24WitnessReceipt:{schema:"already-verified-at-writer"}
   })).toBe("WITNESSED_T24_LATER");
 });
 it.each(["T-6h","T-90m"] as const)(
  "permits %s only with independent matching signed protocol, source and native-T proof",horizon=>{
   expect(decideP5LaterPreEvidencePath({
    ...permit(horizon),reviewedStandaloneLaterNoT24:opt()
   },h("c"))).toBe("STANDALONE_ASOF_LATER_MISSING_T24");
  });
 it("refuses unsigned or forged later-only evidence",()=>{
  const p={...permit("T-6h" as const),reviewedStandaloneLaterNoT24:opt()};
  expect(()=>decideP5LaterPreEvidencePath(p)).toThrow("MISSING_SIGNED_INDEPENDENT_STANDALONE_REVIEW");
  expect(()=>decideP5LaterPreEvidencePath(p,h("d"))).toThrow("MISSING_SIGNED_INDEPENDENT_STANDALONE_REVIEW");
  expect(()=>decideP5LaterPreEvidencePath({...p,reviewedStandaloneLaterNoT24:{
   ...opt(),reviewedOriginalResponseSha256:h("e")
  }},h("c"))).toThrow("MISSING_SIGNED_INDEPENDENT_STANDALONE_REVIEW");
  expect(()=>decideP5LaterPreEvidencePath({...p,reviewedStandaloneLaterNoT24:{
   ...opt(),independentLaterAsOfAndMissingnessReviewAttested:false as never
  }},h("c"))).toThrow("MISSING_SIGNED_INDEPENDENT_STANDALONE_REVIEW");
 });
 it("refuses disguising a missing T24 as witnessed or assigning fallback to T24",()=>{
  const no=permit("T-90m");
  expect(()=>decideP5LaterPreEvidencePath(no)).toThrow("MISSING_SIGNED_INDEPENDENT_STANDALONE_REVIEW");
  expect(()=>decideP5LaterPreEvidencePath({
   ...no,reviewedT24WitnessReceipt:{some:"witness"},
   reviewedStandaloneLaterNoT24:opt()
  },h("c"))).toThrow("CONFLICTING_WITNESS_AND_STANDALONE_TIERS");
  expect(()=>decideP5LaterPreEvidencePath({
   ...permit("T-24h"),reviewedStandaloneLaterNoT24:opt()
  },h("c"))).toThrow("NO_STANDALONE_T24_SUBSTITUTION");
 });
});

it("conditional standalone selects its exact protected prospective decision, never native pin or past day",()=>{
 const p={...permit("T-6h"),identityEvidenceTier:"CONDITIONAL_QUERY_FILTERED_SERVICE",runDayIndex:15,
  reviewedProtocolAmendmentSha256:h("a"),selectedTNativeUtc:"2026-12-11T08:00:00.000Z",reviewedStandaloneLaterNoT24:opt()};
 const core={protocolSha256:h("a")},approval={protocolSha256:h("c"),firstRunDayIndex:15,effectiveUtc:"2026-12-09T12:00:00.000Z",validUntilUtc:"2027-01-01T00:00:00.000Z"};
 const g={conditionalPreScope:{...core,standaloneApproval:approval},independentlyApprovedStandaloneProtocolSha256:h("d")};
 expect(selectP5StandaloneProtocolForPermit(p,g)).toBe(h("c"));
 expect(decideP5LaterPreEvidencePath(p,selectP5StandaloneProtocolForPermit(p,g))).toBe("STANDALONE_ASOF_LATER_MISSING_T24");
 expect(selectP5StandaloneProtocolForPermit({...p,runDayIndex:14},g)).toBeUndefined();
 expect(selectP5StandaloneProtocolForPermit({...p,selectedTNativeUtc:"2026-12-09T13:00:00.000Z"},g)).toBeUndefined();
 expect(selectP5StandaloneProtocolForPermit({...p,identityEvidenceTier:"PROVIDER_NATIVE_OPERATING_LEG"},g)).toBe(h("d"));
 expect(selectP5StandaloneProtocolForPermit(p,{conditionalPreScope:{...core,standaloneApproval:null},independentlyApprovedStandaloneProtocolSha256:h("d")})).toBeUndefined();
 expect(selectP5StandaloneProtocolForPermit(p,{conditionalPreScope:g.conditionalPreScope})).toBe(h("c"));
 expect(selectP5StandaloneProtocolForPermit({...p,reviewedProtocolAmendmentSha256:h("e")},g)).toBeUndefined();
 expect(selectP5StandaloneProtocolForPermit({...p,horizon:"T-24h"},g)).toBeUndefined();
});
