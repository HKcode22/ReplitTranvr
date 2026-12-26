import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync,writeFileSync,mkdtempSync,rmSync,existsSync,readdirSync,statSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {compileCycleTwoPlanCandidate,materializeCycleTwoUnsignedCandidate,buildCycleTwoTreatmentEnvelopeCandidate,assertCycleTwoMatchedTreatments,previewCycleTwoBudgetOrders} from "../scripts/uv022-cycle2-native-plan-compiler.mjs";
import {buildP5PrelaunchSlotBudgetEnvelope} from "../scripts/uv022-cycle-planning/phase5PrelaunchUnknownAirportSlotBudgetEnvelope_v39.mjs";
const digest=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex"),h=x=>x.repeat(64),iso=x=>new Date(x).toISOString(),H=3600000;
// Synthetic treatment/budget evidence exclusively for the native executable
// fixture. Actual C2 unsigned date geometry is reused, NOT approved here.
function fixture(){
 const geometry=JSON.parse(readFileSync(new URL("../config/phase6b/cycle-02/unsigned-date-geometry.json",import.meta.url),"utf8"));
 const predecessor={manifestSha256:h("1"),calendarSha256:h("2"),activeAuthorityUntilUtc:"2026-12-28T04:00:00.000Z"};
 const dates=new Set(),other=["FIDS_RETRY_UNIT_BUDGET","VALIDATION_UNIT_BUDGET","OUTCOME_REST_UNIT_BUDGET","HISTORY_BOOTSTRAP_UNIT_BUDGET","DIAGNOSTIC_UNIT_BUDGET"];
 const envelope=buildCycleTwoTreatmentEnvelopeCandidate({geometry,expectedGeometrySha256:digest(geometry),crossoverSeed:digest("synthetic fixture seed")});
 const days=envelope.days;
 for(const d of days)for(const seg of d.activeSegments){const a=Date.parse(seg.startUtc),z=Date.parse(seg.endUtc);for(let s=a;s<z;s+=4*H)for(const offset of [24*H,6*H,1.5*H])for(let t=s-offset;t<Math.min(s+4*H,z)-offset;t+=900000)dates.add(iso(t-900000).slice(0,10));}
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

test("G11 actual native compiler materializes a private complete 31-day unsigned package, never overwrites",()=>{
 const parent=mkdtempSync(join(tmpdir(),"uv022-c2-package-"));
 try{
  const inputPath=join(parent,"input.json"),outputDirectory=join(parent,"candidate");
  const input=JSON.stringify(fixture());writeFileSync(inputPath,input,{mode:0o600});
  const expectedInputSha256=createHash("sha256").update(input).digest("hex"),observedAtUtc="2026-12-25T00:00:00.000Z";
  const args={inputPath,expectedInputSha256,outputDirectory,observedAtUtc};
  assert.throws(()=>materializeCycleTwoUnsignedCandidate({...args,expectedInputSha256:h("9")}),/INPUT_FILE_PIN/);
  assert.throws(()=>materializeCycleTwoUnsignedCandidate({...args,observedAtUtc:"2027-01-02T00:00:00.000Z"}),/ELAPSED_DRAW_OR_ACQUISITION/);
  assert.equal(existsSync(outputDirectory),false);
  const out=materializeCycleTwoUnsignedCandidate(args);
  assert.equal(out.materializedFiles,33);assert.equal(out.paidGo,false);assert.equal(out.independentReviewVerified,false);
  const manifestBytes=readFileSync(join(outputDirectory,"UNSIGNED_REVIEW_MANIFEST.json"));
  const m=JSON.parse(manifestBytes);assert.equal(m.files.length,31);assert.equal(m.paidGo,false);assert.equal(m.scientificAuthority,false);
  assert.equal(createHash("sha256").update(manifestBytes).digest("hex"),out.packageManifestSha256);
  assert.equal(readdirSync(outputDirectory).length,33);
  assert.equal(statSync(outputDirectory).mode&0o077,0);
  for(const f of [...m.files,m.budget]){
   assert.equal(createHash("sha256").update(readFileSync(join(outputDirectory,f.name))).digest("hex"),f.sha256);
   assert.equal(statSync(join(outputDirectory,f.name)).mode&0o077,0);
  }
  assert.throws(()=>materializeCycleTwoUnsignedCandidate(args),/EEXIST/);
  assert.deepEqual(readFileSync(join(outputDirectory,"UNSIGNED_REVIEW_MANIFEST.json")),manifestBytes);
 }finally{rmSync(parent,{recursive:true,force:true})}
});

test("G11 real original date geometry keeps all 21 ordinary days 4h and the five exact matched contrasts",()=>{
 const x=fixture(),d=x.envelope.days;
 assert.equal(assertCycleTwoMatchedTreatments(d),true);
 assert.equal(d.filter(y=>y.pairId===null&&y.windowShape==="4h").length,21);
 for(let p=1;p<=5;p++){
  const rows=d.filter(y=>y.pairId==="pair-"+p);
  assert.equal(rows.length,2);assert.deepEqual(new Set(rows.map(y=>y.windowShape)),new Set(["4h",p<=3?"2x2h":"up-to-6h"]));
 }
 const moved=structuredClone(d),alt=moved.find(y=>y.pairRole==="alternative"),ordinary=moved.find(y=>y.pairId===null);
 [alt.windowShape,ordinary.windowShape]=[ordinary.windowShape,alt.windowShape];
 assert.throws(()=>assertCycleTwoMatchedTreatments(moved),/PAIR_CONTRAST|ORDINARY_TREATMENT/);
 const bad=structuredClone(x);bad.stage.slotBudgetInput.calendarDays[0].pairRole=null;
 assert.throws(()=>compileCycleTwoPlanCandidate(bad),/TREATMENT_CALENDAR_DRIFT/);
 const other=buildCycleTwoTreatmentEnvelopeCandidate({geometry:x.geometry,expectedGeometrySha256:x.expectedGeometrySha256,crossoverSeed:digest("another synthetic seed")});
 assert.equal(assertCycleTwoMatchedTreatments(other.days),true);assert.equal(other.phase6PaidGo,false);
 assert.throws(()=>buildCycleTwoTreatmentEnvelopeCandidate({geometry:x.geometry,expectedGeometrySha256:h("0"),crossoverSeed:digest("seed")}),/TREATMENT_INPUT/);
});

test("G11 owner supplied actual frame and all 32 prospective treatment orders reproduce historical budget sensitivity",()=>{
 const f=JSON.parse(readFileSync("checkpoints-progress/2026-12-25/S223_CYCLE2_OWNER_FRAME_READBACK.json","utf8")),expected=JSON.parse(readFileSync("config/phase6b/cycle-02/historical-budget-sensitivity-REVIEW_ONLY.json","utf8")),x=fixture();
 const r=previewCycleTwoBudgetOrders({geometry:x.geometry,expectedGeometrySha256:x.expectedGeometrySha256,frame:f});
 assert.deepEqual(r,expected);assert.equal(r.scenarioCount,32);assert.equal(r.seedSelected,false);assert.equal(r.currentQuotaVerified,false);assert.equal(r.paidGo,false);
 assert(r.scenarios.every(s=>s.templates===6144&&Object.keys(s.categories).length===7));
 assert.throws(()=>previewCycleTwoBudgetOrders({geometry:x.geometry,expectedGeometrySha256:x.expectedGeometrySha256,frame:{...f,pairedEligible:19}}),/FRAME_READBACK/);
 assert.throws(()=>previewCycleTwoBudgetOrders({geometry:x.geometry,expectedGeometrySha256:x.expectedGeometrySha256,frame:{...f,geometrySha256:h("0")}}),/FRAME_READBACK/);
});
