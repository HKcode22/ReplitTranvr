// G11: branch-owned native unsigned successor-plan compiler.
// Exact historical pure compiler; no DB, provider, signer, active authority,
// fabricated selection or assumption that a candidate hash is approval.
import {createHash} from "node:crypto";
import {compileP6UnsignedFutureSourceDayPlans} from "../server/collection/cycle-planning/phase6UnsignedFutureSourceDayPlanCompiler_v39.ts";
import {buildP5PrelaunchSlotBudgetEnvelope} from "../server/collection/cycle-planning/phase5PrelaunchUnknownAirportSlotBudgetEnvelope_v39.mjs";
const h=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
const need=(v,c)=>{if(!v)throw Error("UV022_C2_COMPILER_"+c)};
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const slots=["HUB","MID_A","MID_B","REGIONAL"];
export function compileCycleTwoPlanCandidate({geometry,expectedGeometrySha256,predecessor,stage,envelope,timing,expectedStageInputSha256,expectedShapeEnvelopeSha256,expectedTimingJsonSha256}){
 need(geometry?.schema==="travnr.phase6b.cycle2.original-date-geometry-review-candidate.v1"&&geometry.status==="PROPOSED_NOT_SIGNED_NOT_APPROVED_NO_GO"&&sha(expectedGeometrySha256)&&h(geometry)===expectedGeometrySha256&&Array.isArray(geometry.days)&&geometry.days.length===31,"DATE_GEOMETRY_PIN");
 need(predecessor&&sha(predecessor.manifestSha256)&&sha(predecessor.calendarSha256)&&stage?.manifestSha256!==predecessor.manifestSha256&&stage?.calendarSha256!==predecessor.calendarSha256&&stage?.slotBudgetInput&&Array.isArray(envelope?.days)&&envelope.days.length===31,"DISTINCT_CYCLE");
 const previousEnd=Date.parse(predecessor.activeAuthorityUntilUtc);
 need(Number.isFinite(previousEnd)&&previousEnd>=Date.parse(geometry.cycle1LastServiceEndUtc)&&new Date(previousEnd).toISOString()===predecessor.activeAuthorityUntilUtc,"PREDECESSOR_TAIL");
 for(let i=0;i<31;i++){
  const g=geometry.days[i],d=envelope.days[i];
  need(g?.runDayIndex===i+1&&d?.runDayIndex===i+1&&d.startUtc===g.conservativeStartUtc&&d.utcSlot===g.utcSlot&&d.pairId===g.pairId&&d.crossoverPeriod===g.crossoverPeriod&&d.partition===(i<20?"train":i<25?"validation":"test"),"GEOMETRY_OR_PARTITION_DRIFT");
  need(g.airportsIfKnown===null?d.pairedAirportCandidates===null:d.pairedAirportCandidates&&slots.every(s=>d.pairedAirportCandidates[s]===g.airportsIfKnown[s]),"PAIRED_SITE_DRIFT");
 }
 const result=compileP6UnsignedFutureSourceDayPlans({stage,envelope,timing,expectedStageInputSha256,expectedShapeEnvelopeSha256,expectedTimingJsonSha256});
 const budget=buildP5PrelaunchSlotBudgetEnvelope(stage.slotBudgetInput);
 need(result.status==="UNSIGNED_31_DAY_METADATA_REVIEW_CANDIDATE_NO_GO"&&result.files.length===31&&result.phase6PaidGo===false&&result.providerCalls===0&&result.databaseWrites===0&&result.ordinaryAirportSelectionsCreated===0&&budget.phase6PaidGo===false&&budget.prelaunchEnvelopeSha256===result.costEnvelopeSha256,"NATIVE_COMPILER_RESULT");
 const horizonCounts={"T-24h":0,"T-6h":0,"T-90m":0};
 for(const f of result.files){
  const plan=JSON.parse(f.bytes);
  for(const q of plan.templates){need(Date.parse(q.scheduledRequestUtc)>=previousEnd&&Object.hasOwn(horizonCounts,q.horizon),"ACQUISITION_BEFORE_PREDECESSOR_TAIL");horizonCounts[q.horizon]++}
 }
 const report={status:"CYCLE2_31_NATIVE_PLAN_CANDIDATES_NOT_SIGNED_NOT_APPROVED",parentDays:31,splits:{train:20,validation:5,test:6},templates:result.totalPlannedQueries,horizonCounts,ordinaryAirportSelectionsCreated:0,budgetChargeDates:budget.utcCategoryRows.length,cycleSourceUnits:budget.cycleSourceUnits,cycleOtherUnits:budget.cycleOtherUnits,independentReviewVerified:false,scientificAuthority:false,providerCalls:0,databaseWrites:0,paidGo:false};
 Object.defineProperties(report,{privatePlanFiles:{value:result.files,enumerable:false},privateBudget:{value:budget,enumerable:false}});
 return Object.freeze(report);
}
