import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {readP5BRestBudget,readP5BRestBudgetInSnapshot} from "../scripts/v39_phase5b_budget_reconcile_owner.mjs";
import {assessDay8OriginalSourceBudget,assessDay8OriginalPostBudget} from "../scripts/v39_phase6_day08_plan_preflight.mjs";
import {buildP5PrelaunchSlotBudgetEnvelope} from "../server/lib/disruption/phase5PrelaunchUnknownAirportSlotBudgetEnvelope_v39.mjs";

const stage=JSON.parse(readFileSync(new URL("../data-collection/phase5/evidence/phase6-monday-stage-input-795ace55.json",import.meta.url)));
const envelope=buildP5PrelaunchSlotBudgetEnvelope(stage.slotBudgetInput);
const before="2026-11-28T23:59:59.900Z",after="2026-11-29T00:00:00.100Z";

// These transport fault tests complement the authentic B0062/V0079/V0082/
// V0083 PG16 production-default test, which exercises the real audit SQL.
function fixture({beginLost=false,rollbackLost=false,metadataLost=false,authManifest=stage.manifestSha256,
 authCalendar=stage.calendarSha256,completedAt=new Date(after),completedCount=1,unresolvedStops=0}={}){
 const calls=[];let active=false,ended=0;
 const rows=envelope.utcCategoryRows.flatMap(d=>Object.entries(d.categories).map(([category,planned_units])=>({
  day:d.chargeDayUtc,category,planned_units,reserved_units:0,ledger_units:0})));
 const caps=new Map();for(const r of rows)caps.set(r.category,(caps.get(r.category)??0)+r.planned_units);
 const reply=rows=>({rowCount:rows.length,rows});
 const client={
  async query(sql,args){
   if(ended)throw Error("closed");calls.push(sql);
   if(sql.startsWith("BEGIN ")){active=true;if(beginLost)throw Error("LOST_BEGIN_ACK");return reply([]);}
   if(sql==="ROLLBACK"){active=false;if(rollbackLost)throw Error("LOST_ROLLBACK_ACK");return reply([]);}
   if(sql.startsWith("SET LOCAL "))return reply([]);
   if(sql.includes("current_database()"))return reply([{db:"neondb",actor:"neondb_owner",login:"neondb_owner",ver:160016,replica:false,ro:"on",at:new Date(before)}]);
   if(sql==="SELECT clock_timestamp() at")return {rowCount:completedCount,rows:completedCount?[{at:completedAt}]:[]};
   if(sql.includes("FROM clean.adb_phase6_authorization")){
    if(metadataLost)throw Error("LOST_METADATA_READ");
    return reply([{manifest_sha256:authManifest,calendar_hash:authCalendar,unresolved_stops:unresolvedStops}]);
   }
   assert.deepEqual(args,[stage.manifestSha256]);
   if(sql.includes("FROM clean.phase5_fids_cycle_budget_v39"))return reply([{cycle_ceiling:envelope.cycleRestCeilingUnits,
    other_reserved:envelope.cycleOtherUnits,protected_floor:envelope.protectedRestFloorUnits,fids_reserved:0}]);
   if(sql.includes("FROM clean.phase5_fids_cycle_rest_category_cap_v39"))return reply([...caps].map(([category,cap])=>({category,cap})));
   if(sql.includes("FROM clean.phase5_fids_utc_charge_budget_v39"))return reply(envelope.utcCategoryRows.map(d=>({
    day:d.chargeDayUtc,daily_ceiling:d.dailyRestCeilingUnits,other_reserved:d.dailyOtherReservedUnits,fids_reserved:0})));
   if(sql.includes("WITH charges AS"))return reply(rows);
   throw Error("UNEXPECTED_QUERY");
  },
  async end(){ended++;active=false;}
 };
 return {client,calls,active:()=>active,ended:()=>ended,run:()=>readP5BRestBudget(client)};
}

test("commissioned production defaults reconcile the frozen envelope and use the completed DB clock across UTC midnight",async()=>{
 const f=fixture(),out=await f.run();
 assert.equal(out.status,"REST_LEDGER_RECONCILED_NOT_BILLING_OR_PAID_GO");
 assert.equal(out.plannedUnits,36740);assert.equal(out.chargeDays,37);assert.equal(out.categoryCells,259);
 assert.equal(out.observedAtUtc,after);assert.equal(out.snapshotObservedAtUtc,before);assert.equal(out.readOnlyRepeatableRead,true);
 const elapsed=envelope.utcCategoryRows.filter(d=>d.chargeDayUtc<"2026-11-29").reduce((n,d)=>n+Object.values(d.categories).reduce((a,b)=>a+b,0),0);
 assert.equal(out.elapsedDateUnreservedUnits,elapsed);assert.equal(out.currentAndFutureDateUnreservedUpperBound,36740-elapsed);
 assert.equal(out.phase6PaidGo,false);assert.equal(out.providerBillingVerified,false);
 assert.equal(f.active(),false);assert.equal(f.ended(),0);assert.equal(f.calls.filter(x=>x==="ROLLBACK").length,1);
});

test("lost BEGIN acknowledgement still reconciles the same session exactly once",async()=>{
 const f=fixture({beginLost:true});await assert.rejects(f.run(),/LOST_BEGIN_ACK$/);
 assert.deepEqual(f.calls,["BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY","ROLLBACK"]);
 assert.equal(f.active(),false);assert.equal(f.ended(),0);
});

test("a completed snapshot at exactly 120 seconds remains within the readback bound",async()=>{
 const completedAt=new Date(Date.parse(before)+120000),f=fixture({completedAt});
 assert.equal((await f.run()).observedAtUtc,completedAt.toISOString());
 assert.equal(f.calls.filter(x=>x==="ROLLBACK").length,1);assert.equal(f.active(),false);
});

for(const [label,options] of [
 ["lost BEGIN",{beginLost:true}],
 ["metadata read failure",{metadataLost:true}],
 ["otherwise successful audit",{}]
])test("unacknowledged rollback after "+label+" ends the connection and cannot return a receipt",async()=>{
 const f=fixture({...options,rollbackLost:true});
 await assert.rejects(f.run(),/HOLD_P5B_BUDGET_ROLLBACK_UNACKNOWLEDGED$/);
 assert.equal(f.calls.filter(x=>x==="ROLLBACK").length,1);assert.equal(f.ended(),1);
 await assert.rejects(f.client.query("SELECT 1"),/closed/);
});

for(const [label,options] of [
 ["backward clock",{completedAt:new Date("2026-11-28T23:59:59.899Z")}],
 ["invalid clock",{completedAt:new Date(NaN)}],
 ["snapshot older than 120 seconds",{completedAt:new Date(Date.parse(before)+120001)}],
 ["missing clock",{completedCount:0}]
])test(label+" prevents a budget receipt and still acknowledges cleanup",async()=>{
 const f=fixture(options);await assert.rejects(f.run(),/HOLD_P5B_BUDGET_READBACK_CLOCK$/);
 assert.equal(f.calls.filter(x=>x==="ROLLBACK").length,1);assert.equal(f.active(),false);assert.equal(f.ended(),0);
});

test("historical stage-artifact identity and foreign calendar cannot replace the commissioned authorization",async()=>{
 for(const options of [
  {authManifest:"31677d1afccb59d4c0469108156b9cf5314cbc2d6578d4451f8f0a4b2e8ec3ac"},
  {authCalendar:"a".repeat(64)}
 ]){
  const f=fixture(options);await assert.rejects(f.run(),/HOLD_P5B_BUDGET_FROZEN_STUDY$/);
  assert.equal(f.calls.filter(x=>x==="ROLLBACK").length,1);assert.equal(f.active(),false);
 }
});

test("shared snapshot reader does not start, commit or roll back the caller's transaction",async()=>{
 const f=fixture();
 const out=await readP5BRestBudgetInSnapshot(f.client,Date.parse(before));
 assert.equal(out.plannedUnits,36740);assert.equal(out.mismatchCount,0);
 assert.equal(out.phase6PaidGo,false);assert.equal(out.providerBillingVerified,false);
 assert.equal(out.readOnlyRepeatableRead,undefined);
 assert.ok(!f.calls.some(x=>/^(BEGIN|COMMIT|ROLLBACK|SET LOCAL)/.test(x)));
 await assert.rejects(readP5BRestBudgetInSnapshot(f.client,NaN),/SNAPSHOT_SCOPE/);
});


test("Day8 exact original physical charge-day/category headroom reuses the reconciled 259 cells",async()=>{
 const f=fixture(),ledger=await f.run();
 const cells=ledger.day8SourceBaseBudgetCells;
 assert.deepEqual(cells,["2026-12-02","2026-12-03"].map(day=>({
  day,category:"FIDS_BASE_UNITS",plannedUnits:envelope.utcCategoryRows.find(d=>d.chargeDayUtc===day).categories.FIDS_BASE_UNITS,reservedUnits:0})));
 const initial=["T-24h","T-6h","T-90m"].map(h=>assessDay8OriginalSourceBudget(ledger,h,after));
 assert.deepEqual(initial.map(x=>x.physicalChargeDayUtc),["2026-12-02","2026-12-02","2026-12-03"]);
 assert(initial.every(x=>x.requiredFirstWindowUnits===8&&x.categoryCellFits&&!x.prearmWindowOpen&&!x.paidAdmissionGranted));
 // Synthetic clock-advance fixture, not a fresh actual production receipt.
 const at="2026-12-02T02:15:00.000Z",live={...ledger,observedAtUtc:at,snapshotObservedAtUtc:at};
 assert.equal(assessDay8OriginalSourceBudget(live,"T-24h",at).status,"ORIGINAL_SOURCE_CATEGORY_BUDGET_FITS_ADMISSION_STILL_REQUIRED");
 const short={...live,day8SourceBaseBudgetCells:cells.map(x=>x.day==="2026-12-02"?{...x,reservedUnits:x.plannedUnits-7}:x)};
 assert.equal(assessDay8OriginalSourceBudget(short,"T-24h",at).status,"HOLD_ORIGINAL_SOURCE_CATEGORY_BUDGET");
 assert.equal(assessDay8OriginalSourceBudget(short,"T-6h",at).categoryCellFits,false);
 assert.equal(assessDay8OriginalSourceBudget(short,"T-90m",at).categoryCellFits,true);
 for(const bad of [{...live,mismatchCount:1},{...live,readOnlyRepeatableRead:false},
  {...live,manifestSha256:"a".repeat(64)},{...live,day8SourceBaseBudgetCells:[cells[1],cells[1]]},
  {...live,day8SourceBaseBudgetCells:cells.map(x=>({...x,category:"FIDS_SPLIT_UNITS"}))}])
  assert.throws(()=>assessDay8OriginalSourceBudget(bad,"T-24h",at),/BUDGET_FRESH_EXACT_AGGREGATE_REQUIRED/);
 assert.throws(()=>assessDay8OriginalSourceBudget(live,"T-24h","2026-12-02T02:17:00.001Z"),/BUDGET_FRESH_EXACT_AGGREGATE_REQUIRED/);
 const elapsed="2026-12-03T00:00:00.000Z";
 assert.equal(assessDay8OriginalSourceBudget({...live,observedAtUtc:elapsed,snapshotObservedAtUtc:elapsed},"T-24h",elapsed).categoryCellFits,false);
});


test("hosted and owner original budget must keep a reconciled ledger distinct from an unresolved actual database STOP",async()=>{
 const f=fixture({unresolvedStops:1}),ledger=await f.run();
 assert.equal(ledger.mismatchCount,0);assert.equal(ledger.unresolvedDatabaseStops,1);
 const at="2026-12-02T02:15:00.000Z",live={...ledger,observedAtUtc:at,snapshotObservedAtUtc:at};
 const out=assessDay8OriginalSourceBudget(live,"T-24h",at);
 assert.equal(out.categoryCellFits,true);assert.equal(out.databaseStopsClear,false);
 assert.equal(out.status,"HOLD_UNRESOLVED_DATABASE_STOP");assert.equal(out.paidAdmissionGranted,false);
 for(const unresolvedDatabaseStops of [undefined,null,-1,"0",1.5])
  assert.throws(()=>assessDay8OriginalSourceBudget({...live,unresolvedDatabaseStops},"T-24h",at),/BUDGET_FRESH_EXACT_AGGREGATE_REQUIRED/);
 const bad=fixture({unresolvedStops:null});
 await assert.rejects(bad.run(),/INVALID_COUNTER/);
 assert.equal(bad.calls.filter(x=>x==="ROLLBACK").length,1);
});

test("Day8 exact original POST category headroom and original signed window, same existing ledger",async()=>{
 const ledger=await fixture().run(),cell=ledger.day8OutcomeBudgetCell;
 assert.deepEqual(cell,{day:"2026-12-03",category:"OUTCOME_REST_UNIT_BUDGET",plannedUnits:envelope.utcCategoryRows.find(d=>d.chargeDayUtc===cell.day).categories.OUTCOME_REST_UNIT_BUDGET,reservedUnits:0});
 const at="2026-12-03T05:45:00.000Z",v={...ledger,observedAtUtc:at,snapshotObservedAtUtc:at};
 const p={runDayIndex:8,assessmentWatermarkUtc:"2026-12-03T06:00:00.000Z",childDispatchEarliestUtc:at,
  postDispatchEarliestUtc:"2026-12-03T05:55:00.000Z",postDispatchHardLatestUtc:"2026-12-03T05:59:00.000Z"};
 const out=assessDay8OriginalPostBudget(v,p,at);assert.equal(out.categoryCellFits,true);assert.equal(out.admissionWindowOpen,true);assert.equal(out.paidAdmissionGranted,false);
 assert.equal(assessDay8OriginalPostBudget({...v,day8OutcomeBudgetCell:{...cell,reservedUnits:cell.plannedUnits-1}},p,at).categoryCellFits,false);
 assert.equal(assessDay8OriginalPostBudget({...v,unresolvedDatabaseStops:1},p,at).databaseStopsClear,false);
 assert.throws(()=>assessDay8OriginalPostBudget(v,{...p,postDispatchHardLatestUtc:"2026-12-03T06:00:00.000Z"},at),/POST_ORIGINAL_CLOCK/);
 assert.throws(()=>assessDay8OriginalPostBudget(v,p,"2026-12-03T05:47:00.001Z"),/POST_FRESH_EXACT_AGGREGATE_REQUIRED/);
});
