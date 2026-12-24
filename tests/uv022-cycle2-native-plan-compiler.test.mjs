import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {compileCycleTwoPlanCandidate} from "../scripts/uv022-cycle2-native-plan-compiler.mjs";
import {buildP5PrelaunchSlotBudgetEnvelope} from "../server/collection/cycle-planning/phase5PrelaunchUnknownAirportSlotBudgetEnvelope_v39.mjs";
const digest=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex"),h=x=>x.repeat(64),iso=x=>new Date(x).toISOString(),H=3600000;
// Synthetic treatment/budget evidence exclusively for the native executable
// fixture. Actual C2 unsigned date geometry is reused, NOT approved here.
function fixture(){
 const geometry=JSON.parse(readFileSync(new URL("../config/phase6b/cycle-02/unsigned-date-geometry.json",import.meta.url),"utf8"));
 const predecessor={manifestSha256:h("1"),calendarSha256:h("2"),activeAuthorityUntilUtc:"2026-12-28T04:00:00.000Z"};
 const dates=new Set(),other=["FIDS_RETRY_UNIT_BUDGET","VALIDATION_UNIT_BUDGET","OUTCOME_REST_UNIT_BUDGET","HISTORY_BOOTSTRAP_UNIT_BUDGET","DIAGNOSTIC_UNIT_BUDGET"];
 let ordinary=0;
 const days=geometry.days.map((g,i)=>{
  const shape=g.airportsIfKnown===null?(++ordinary<=3?"2x2h":ordinary<=5?"up-to-6h":"4h"):"4h";
  const start=Date.parse(g.conservativeStartUtc),seg=shape==="2x2h"?[[start,start+2*H],[start+3*H,start+5*H]]:[[start,start+(shape==="4h"?4:6)*H]];
  for(const [a,z] of seg)for(let s=a;s<z;s+=4*H)for(const offset of [24*H,6*H,1.5*H])for(let t=s-offset;t<Math.min(s+4*H,z)-offset;t+=900000)dates.add(iso(t-900000).slice(0,10));
  return {runDayIndex:i+1,startUtc:g.conservativeStartUtc,utcSlot:g.utcSlot,partition:i<20?"train":i<25?"validation":"test",windowShape:shape,pairId:g.pairId,crossoverPeriod:g.crossoverPeriod,pairRole:null,pairedAirportCandidates:g.airportsIfKnown,activeSegments:seg.map(([a,z],j)=>({segmentIndex:j+1,startUtc:iso(a),endUtc:iso(z)})),latestPermittedEarlyDrawUtcInclusive:iso(start-48*H)};
 });
 const envelope={schema:"v39.phase5.31day-shape-with-prospective-adaptive-draws.v1",days,shapeEnvelopeSha256:digest(days),phase6PaidGo:false};
 const calendarDays=days.map(d=>({runDayIndex:d.runDayIndex,startUtc:d.startUtc,timeClass:d.utcSlot,utcSlot:d.utcSlot.slice(0,2),partition:d.partition,windowShape:d.windowShape,pairId:d.pairId===null?null:"pair_00"+d.pairId.slice(5),crossoverPeriod:d.crossoverPeriod,pairRole:d.pairRole,drawType:d.crossoverPeriod===2?"PAIR_REPLAY":"NEW_TEMPLATE",pairAirportSet:d.pairedAirportCandidates===null?null:Object.fromEntries(Object.entries(d.pairedAirportCandidates).map(([k,icao])=>[k,{icao}]))}));
 const slotBudgetInput={schema:"v39.phase5.prelaunch-slot-budget-input.v1",manifestSha256:h("3"),calendarSha256:h("4"),configSha256:h("5"),frameSha256:h("6"),providerRangeEvidenceSha256:h("7"),timingEvidenceSha256:h("8"),providerMaxRangeMinutes:240,refreshEveryMinutes:15,physicalGetsPerRefreshUpperBound:1,getLeadSeconds:900,apiUnitsPerPhysicalGet:2,cycleRestCeilingUnits:49468,protectedRestFloorUnits:1000,asOfUtc:"2026-12-24T00:00:00.000Z",calendarDays,restOtherByUtcDate:[...dates].sort().map(chargeDayUtc=>({chargeDayUtc,dailyRestCeilingUnits:1900,categories:Object.fromEntries(other.map(k=>[k,0]))}))};
 const stage={manifestSha256:slotBudgetInput.manifestSha256,calendarSha256:slotBudgetInput.calendarSha256,configSha256:slotBudgetInput.configSha256,frameSha256:slotBudgetInput.frameSha256,calendarDays,expectedSignedCalendarRowsSha256:digest(calendarDays),slotBudgetInput,expectedSignedSlotEnvelopeSha256:buildP5PrelaunchSlotBudgetEnvelope(slotBudgetInput).prelaunchEnvelopeSha256};
 const timing={timingEvidenceSha256:h("8"),maxPopulationStalenessSeconds:3600,maxSchedulerSlipSeconds:60,maxResponseAndPersistSeconds:180,minimumPreCommitMarginSeconds:180,minimumPreparationLeadMinutes:30};
 return {geometry,expectedGeometrySha256:digest(geometry),predecessor,stage,envelope,timing,expectedStageInputSha256:digest(stage),expectedShapeEnvelopeSha256:envelope.shapeEnvelopeSha256,expectedTimingJsonSha256:digest(timing)};
}
test("S169 branch-owned original compiler creates all 31 prospective template files and seven-category envelope using synthetic review inputs only",()=>{
 const x=fixture(),r=compileCycleTwoPlanCandidate(x);
 assert.equal(r.parentDays,31);assert.equal(r.templates,6144);assert.deepEqual(r.horizonCounts,{"T-24h":2048,"T-6h":2048,"T-90m":2048});assert.equal(r.paidGo,false);assert.equal(r.independentReviewVerified,false);assert.equal(r.ordinaryAirportSelectionsCreated,0);assert.equal(r.cycleSourceUnits,12288);
 assert.equal(r.privatePlanFiles.length,31);assert(r.privateBudget.utcCategoryRows.every(x=>Object.keys(x.categories).length===7));assert.equal(Object.keys(r).includes("privatePlanFiles"),false);
});
test("S169 rejects changed geometry, original namespace, late predecessor tail, invalid timing and invented paired site",()=>{
 let x=fixture();x.geometry.days[0].utcSlot="04:00";assert.throws(()=>compileCycleTwoPlanCandidate(x),/DATE_GEOMETRY_PIN/);
 x=fixture();x.stage.manifestSha256=x.predecessor.manifestSha256;assert.throws(()=>compileCycleTwoPlanCandidate(x),/DISTINCT_CYCLE/);
 x=fixture();x.predecessor.activeAuthorityUntilUtc="2027-01-02T00:00:00.000Z";assert.throws(()=>compileCycleTwoPlanCandidate(x),/ACQUISITION_BEFORE_PREDECESSOR_TAIL/);
 x=fixture();x.timing.maxSchedulerSlipSeconds=900;assert.throws(()=>compileCycleTwoPlanCandidate(x),/EXACT_INPUT_PIN/);
 x=fixture();x.envelope.days[0].pairedAirportCandidates={...x.envelope.days[0].pairedAirportCandidates,HUB:"KJFK"};assert.throws(()=>compileCycleTwoPlanCandidate(x),/PAIRED_SITE_DRIFT/);
});
