import {describe,it,expect} from "vitest";
import {readFileSync} from "node:fs";
import {verifyP5F8ExactSourcePartition,type P5SourceSingleQueryPlan} from "../server/lib/disruption/phase5ScopedFidsSourceBridge_v39";
import {selectP6ProspectiveConditionalSourceScope as select} from "../server/lib/disruption/phase6ReviewedPreparedSourceShardSigner_v39";
const p={validFromUtc:"2026-11-25T00:00:00.000Z",validUntilUtc:"2026-12-30T00:00:00.000Z",conditionalServicePolicy:{schema:"v39.phase5.conditional-source-signing-policy.v1" as const,protocolSha256:"a".repeat(64),effectiveUtc:"2026-11-26T00:00:00.000Z",firstEligibleRunDayIndex:4,reviewedConditionalServiceScope:true as const}};
const plan={day:{runDayIndex:4,scheduledStartUtc:new Date("2026-11-28T08:00:00.000Z")},acquisition:{runDayIndex:4,scheduledRequestUtc:"2026-11-27T07:45:00.000Z",earliestPlannedCutoffUtc:"2026-11-27T08:00:00.000Z",serviceWindowStartUtc:"2026-11-28T08:00:00.000Z",serviceWindowEndUtc:"2026-11-28T12:00:00.000Z"}};
describe("existing SOURCE signer conditional scope",()=>{
 it("preserves existing native-only template and earlier days",()=>{
  expect(select({validFromUtc:p.validFromUtc,validUntilUtc:p.validUntilUtc},plan,"2026-11-26T10:00:00.000Z")).toBeUndefined();
  expect(select(p,{day:{...plan.day,runDayIndex:3},acquisition:{...plan.acquisition,runDayIndex:3}},"2026-11-26T10:00:00.000Z")).toBeUndefined();
 });
 it("binds future day and actual reviewed clock without changing acquisition",()=>{
  const x=select(p,plan,"2026-11-26T10:00:00.000Z");
  expect(x).toEqual({protocolSha256:"a".repeat(64),cohortStartUtc:"2026-11-28T08:00:00.000Z",effectiveUtc:p.conditionalServicePolicy.effectiveUtc,reviewedConditionalServiceScope:true});
  expect(select(p,{...plan,day:{...plan.day,scheduledStartUtc:"2026-11-28T08:00:00.000Z"}},"2026-11-26T11:00:00.000Z")).toEqual(x);
 });
 it("accepts all 192 immutable Day8 segmented requests with one unchanged cohort identity",()=>{
  const d=JSON.parse(readFileSync("data-collection/phase5/planning/phase6-source-day-08.json","utf8"));
  expect(d.runDayIndex).toBe(8);
  expect(d.templates).toHaveLength(192);
  const start=d.expectedServiceStartUtc,reviewed="2026-12-01T22:59:00.000Z";
  expect(d.templates.filter((a:any)=>a.scheduledRequestUtc>=start)).toHaveLength(36);
  expect(new Set(d.templates.map((a:any)=>a.queryKey)).size).toBe(192);
  for(const acquisition of d.templates){
   const original=JSON.stringify(acquisition);
   expect(select(p,{day:{runDayIndex:8,scheduledStartUtc:start},acquisition},reviewed)).toEqual({
    protocolSha256:p.conditionalServicePolicy.protocolSha256,cohortStartUtc:start,effectiveUtc:p.conditionalServicePolicy.effectiveUtc,reviewedConditionalServiceScope:true});
   expect(JSON.stringify(acquisition)).toBe(original);
  }
 });
 it("uses the existing Phase5 exact partition validator instead of a second signer geometry gate",()=>{
  const late={...plan,acquisition:{...plan.acquisition,
   scheduledRequestUtc:"2026-11-28T08:15:00.000Z",earliestPlannedCutoffUtc:"2026-11-28T08:30:00.000Z"}};
  // This is only the partition-validator input shape. The production caller
  // also reconstructs the complete reviewed proposal and V0082 ledger.
  const exact={...late,sourcePartition:{
   schema:"v39.phase5.amendment-c.source-segment-partition.v1",windowShape:"4h",
   segmentIndex:1,partitionIndex:1,verifiedProviderMaxRangeMinutes:240,
   reviewedProviderRangeEvidenceSha256:"b".repeat(64)
  }} as P5SourceSingleQueryPlan;
  expect(verifyP5F8ExactSourcePartition(exact)).toEqual({restCategory:"fids_base",segmentIndex:1,partitionIndex:1});
  expect(select(p,late,"2026-11-26T10:00:00.000Z")?.cohortStartUtc).toBe("2026-11-28T08:00:00.000Z");
  for(const acquisition of [
   {...exact.acquisition,serviceWindowStartUtc:"2026-11-28T07:59:00.000Z"},
   {...exact.acquisition,serviceWindowEndUtc:"2026-11-28T08:00:00.000Z"},
   {...exact.acquisition,serviceWindowEndUtc:"2026-11-28T12:01:00.000Z"}]){
   expect(()=>verifyP5F8ExactSourcePartition({...exact,acquisition})).toThrow(/SOURCE_NOT_EXACT_FROZEN_EXPOSED_PARTITION/);
  }
  expect(()=>select(p,late,late.acquisition.scheduledRequestUtc)).toThrow(/NOT_PROSPECTIVE/);
  expect(()=>select(p,{...late,day:{...late.day,scheduledStartUtc:"not-a-clock"}},"2026-11-26T10:00:00.000Z")).toThrow(/INVALID_POLICY_CLOCK/);
 });
 it("rejects retrospective signing, mixed day and unsupported scope",()=>{
  expect(()=>select(p,plan,plan.acquisition.scheduledRequestUtc)).toThrow(/NOT_PROSPECTIVE/);
  expect(()=>select(p,plan,"2026-11-25T10:00:00.000Z")).toThrow(/NOT_PROSPECTIVE/);
  expect(()=>select(p,{...plan,acquisition:{...plan.acquisition,runDayIndex:5}},"2026-11-26T10:00:00.000Z")).toThrow(/CLOCK_OR_DAY/);
  expect(()=>select({...p,conditionalServicePolicy:{...p.conditionalServicePolicy,protocolSha256:"x"}},plan,"2026-11-26T10:00:00.000Z")).toThrow(/POLICY_SHAPE/);
 });
});
