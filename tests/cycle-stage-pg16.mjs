// Real schema, disposable localhost PostgreSQL only:
//   node --import tsx tests/cycle-stage-pg16.mjs
// Stages one synthetic future cycle with the two restricted logins, turns it
// over, then stages the next one with no code change.
import assert from "node:assert/strict";
import {createHash,generateKeyPairSync,sign} from "node:crypto";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import pg from "pg";
import {completeCycleStageInput,gitBlobSha1} from "../server/collection/cycle-stage-input.mjs";
import {checkStage} from "../scripts/uv022-cycle-stage.mjs";
import {P5_TWO_STAGE_ROLES,verifyP5TwoStageOneLiveSession} from "../scripts/v39_phase5_two_stage_logins_independent_live_readonly_once.mjs";
import {runTurnoverStep} from "../scripts/uv022-cycle-turnover.mjs";
import {proposeP5RealCorrectedPairDateGeometry} from "../server/lib/disruption/phase5CorrectedPairDateGeometryProposal_v39.ts";
import {buildP5PrelaunchSlotBudgetEnvelope} from "../server/lib/disruption/phase5PrelaunchUnknownAirportSlotBudgetEnvelope_v39.mjs";
import {commitP5InertB0062UtcStageOnce} from "../server/lib/disruption/phase5B0062InertCalendarUtcBudgetStage_v39.mjs";
import {buildP5V0082UnknownAirportSevenCostOnlyDraft} from "../server/lib/disruption/phase5V0082UnknownAirportSevenCostOnlyDraft_v39.mjs";
import {commitP5V0093CostOnlySevenRestOnce} from "../server/lib/disruption/phase5V0093CostOnlySevenRestFreezeWriter_v39.mjs";
import {inspectP5B0062IndependentCalendarStage,inspectP5V0093IndependentExactPostStage} from "../server/lib/disruption/phase5V0093IndependentPostStageReadback_v39.mjs";
import {commitEarlyPhase5Draw} from "../server/lib/disruption/phase5EarlyAdaptiveDrawOwner_v39.ts";
import {runDueDraw} from "../scripts/uv022-cycle-draw.mjs";
import {readStagedCodeSha} from "../scripts/uv022-cycle-stage.mjs";
import {inspectSwitchOn,switchCycleOn,switchCycleOff,requirePhysicalRestGuard} from "../server/collection/cycle-switch.mjs";
import {canonicalCalendarSignaturePreimage} from "../server/collection/cycle2-calendar-signature.mjs";
import {rollOver,rolloverAdapters} from "../scripts/uv022-cycle-rollover.mjs";

const url=process.env.UV022_STAGE_PG_URL;
assert.ok(url&&["localhost","127.0.0.1"].includes(new URL(url).hostname),"disposable localhost database only");
const migrations=process.env.UV022_STAGE_MIGRATIONS_DIR??"migrations/staged";
const root=new URL("..",import.meta.url).pathname;
const H=3600000,D=86400000,SLOTS=["HUB","MID_A","MID_B","REGIONAL"];
const digest=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
const pairBytes=readFileSync(join(root,"config/phase6b/pairs/owner-corrected-five-pair-selection.json"));
const settingsFile=JSON.parse(readFileSync(join(root,"config/phase6b/cycle-02/stage-settings.json"),"utf8"));

function syntheticCycle(cycle,firstRunDateUtc){
 const g=proposeP5RealCorrectedPairDateGeometry({ownerCorrectedReadback:JSON.parse(pairBytes),firstRunDateUtc});
 const geometry={...g,firstRunDateUtc,basisOwnerPairBlobSha:gitBlobSha1(pairBytes)};
 const sha=label=>digest({synthetic:cycle,label});
 const manifestSha256=sha("manifest"),calendarSha256=sha("calendar"),configSha256=sha("config"),frameSha256=sha("frame");
 const calendarDays=g.days.map((d,i)=>{
  // Pairs 1-3 run the alternative first: the direction Cycle 2 drew.
  const n=d.pairId===null?0:Number(d.pairId.slice(5));
  const role=n===0?null:(d.crossoverPeriod===1)===(n<=3)?"alternative":"control";
  return {runDayIndex:i+1,startUtc:d.conservativeStartUtc,utcSlot:d.utcSlot.slice(0,2),timeClass:d.utcSlot,
   windowShape:role==="alternative"?(n<=3?"2x2h":"up-to-6h"):"4h",partition:i<20?"train":i<25?"validation":"test",
   pairId:n===0?null:"pair_00"+n,crossoverPeriod:d.crossoverPeriod,pairRole:role,
   drawType:d.crossoverPeriod===2?"PAIR_REPLAY":"NEW_TEMPLATE",
   pairAirportSet:n===0?null:Object.fromEntries(SLOTS.map(s=>[s,{icao:d.airportsIfKnown[s]}]))};
 });
 const chargeDates=new Set();
 for(const day of calendarDays){
  const s=Date.parse(day.startUtc);
  const segments=day.windowShape==="2x2h"?[[s,s+2*H],[s+3*H,s+5*H]]:[[s,s+(day.windowShape==="up-to-6h"?6:4)*H]];
  for(const [start,end] of segments)for(let part=start;part<end;part+=4*H)for(const offset of [24*H,6*H,1.5*H])
   for(let t=part-offset-120000;t<Math.min(part+4*H,end)-offset-120000;t+=2*H)chargeDates.add(new Date(t).toISOString().slice(0,10));
 }
 const slotBudgetInput={schema:"v39.phase5.prelaunch-slot-budget-input.v1",manifestSha256,calendarSha256,configSha256,frameSha256,
  providerRangeEvidenceSha256:sha("range"),timingEvidenceSha256:sha("timing"),asOfUtc:new Date(Date.now()-D).toISOString(),
  providerMaxRangeMinutes:240,refreshEveryMinutes:120,physicalGetsPerRefreshUpperBound:1,getLeadSeconds:120,apiUnitsPerPhysicalGet:2,
  cycleRestCeilingUnits:50000,protectedRestFloorUnits:1000,
  calendarDays:calendarDays.map(d=>({runDayIndex:d.runDayIndex,startUtc:d.startUtc,windowShape:d.windowShape,utcSlot:d.utcSlot,partition:d.partition})),
  restOtherByUtcDate:[...chargeDates].sort().map(chargeDayUtc=>({chargeDayUtc,dailyRestCeilingUnits:1900,
   categories:Object.fromEntries(["FIDS_RETRY_UNIT_BUDGET","VALIDATION_UNIT_BUDGET","OUTCOME_REST_UNIT_BUDGET","HISTORY_BOOTSTRAP_UNIT_BUDGET","DIAGNOSTIC_UNIT_BUDGET"].map(k=>[k,0]))}))};
 const base={manifestSha256,calendarSha256,configSha256,frameSha256,calendarDays,slotBudgetInput,
  expectedSignedSlotEnvelopeSha256:buildP5PrelaunchSlotBudgetEnvelope(slotBudgetInput).prelaunchEnvelopeSha256};
 const input=completeCycleStageInput({base,geometry,pairSelectionBytes:pairBytes,crossoverSeed:sha("seed"),
  settings:{...settingsFile,cycle,signedManifestSha256:manifestSha256,signedCalendarSha256:calendarSha256},codeSha40:"f".repeat(40)});
 const stage={input,stageSha256:digest(input),costSha256:buildP5V0082UnknownAirportSevenCostOnlyDraft({
  schema:"v39.phase5.v0082-cost-only-from-slot-input.v1",slotBudgetInput,expectedReviewerSlotEnvelopeSha256:base.expectedSignedSlotEnvelopeSha256}).costOnlyCategoryDraftSha256};
 return {...stage,...checkStage(stage)};
}

const admin=new pg.Client({connectionString:url});
await admin.connect();
const pools=[];
try{
 const version=Number((await admin.query("SELECT current_setting('server_version_num') v")).rows[0].v);
 const has=async(table,column)=>(await admin.query("SELECT 1 FROM information_schema.columns WHERE table_schema='clean' AND table_name=$1"+
  (column?" AND column_name=$2":"")+" LIMIT 1",column?[table,column]:[table])).rows.length===1;
 // V0082/V0093 and the cost writer need PostgreSQL 16; CI runs 16.
 const full=version>=160000;
 if(full&&!await has("phase5_fids_seven_rest_release_v39"))
  await admin.query(readFileSync(join(migrations,"V0082__phase5_seven_rest_categories_exposed_partition_hold_v39.sql"),"utf8"));
 if(full&&!await has("phase5_fids_seven_rest_release_v39","budget_release_mode"))
  await admin.query(readFileSync(join(migrations,"V0093__phase5_v0082_typed_cost_only_upper_bound_inert_v39.sql"),"utf8"));
 // Exactly the privileges the two production logins hold.
 for(const spec of P5_TWO_STAGE_ROLES){
  await admin.query(`DO $$BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='${spec.role}') THEN CREATE ROLE ${spec.role} LOGIN NOINHERIT PASSWORD 'ci-only-stage'; END IF; END$$`);
  await admin.query(`GRANT USAGE ON SCHEMA clean TO ${spec.role}`);
  await admin.query(`REVOKE ALL ON ALL TABLES IN SCHEMA clean FROM ${spec.role}`);
  await admin.query(`GRANT SELECT ON ${spec.read.map(t=>"clean."+t).join(",")} TO ${spec.role}`);
  await admin.query(`GRANT INSERT ON ${spec.insert.map(t=>"clean."+t).join(",")} TO ${spec.role}`);
 }
 const login=spec=>{const u=new URL(url);u.username=spec.role;u.password="ci-only-stage";
  const p=new pg.Pool({connectionString:u.href,max:1});pools.push(p);return p;};
 const [calendarRole,costRole]=P5_TWO_STAGE_ROLES;
 const calendarPool=login(calendarRole),costPool=login(costRole);
 const reader=new pg.Pool({connectionString:url,max:1,options:"-c default_transaction_read_only=on"});pools.push(reader);
 if(full){
  await verifyP5TwoStageOneLiveSession(calendarPool,calendarRole);
  await verifyP5TwoStageOneLiveSession(costPool,costRole);
 }
 // Start from a database with no staged cycle (disposable database).
 await admin.query("DELETE FROM clean.adb_sampling_draw");
 await admin.query("DELETE FROM clean.adb_phase6_calendar_day");
 await admin.query("DELETE FROM clean.adb_phase6_authorization");

 const dateAfter=days=>new Date(Date.now()+days*D).toISOString().slice(0,10);
 const stageBoth=async s=>{
  await commitP5InertB0062UtcStageOnce(calendarPool,s.input,s.review);
  if(!full)return;
  await inspectP5B0062IndependentCalendarStage(reader,s.input,s.review,costRole.role);
  await commitP5V0093CostOnlySevenRestOnce(costPool,s.input,s.review,s.freeze);
  const out=await inspectP5V0093IndependentExactPostStage(reader,s.input,s.review,s.freeze);
  assert.equal(out.status,"INDEPENDENT_EXACT_B0062_V0093_POST_STAGE_READONLY_MATCH_NO_GO");
 };
 const first=syntheticCycle(8,dateAfter(30));
 await stageBoth(first);
 await assert.rejects(commitP5InertB0062UtcStageOnce(calendarPool,first.input,first.review),/REFUSED_P5_/,"a second stage is refused");

 // The owner steps as the workflow runs them: check, turnover, restore, turnover.
 const check=await runTurnoverStep(admin,{step:"check-turnover"});
 assert.equal(check.cycle.manifestSha256,first.input.manifestSha256);
 assert.equal(check.rowCounts["clean.adb_phase6_calendar_day"],31);
 assert.deepEqual(check.blockers,["CYCLE_NOT_FINISHED"]);
 const move={step:"turnover",approvedManifestSha256:first.input.manifestSha256,abandonUnfinished:true};
 await assert.rejects(runTurnoverStep(admin,{...move,approvedManifestSha256:"0".repeat(64)}),/FINISHED_CYCLE_NOT_APPROVED/);
 await assert.rejects(runTurnoverStep(admin,{...move,abandonUnfinished:false}),/CYCLE_NOT_FINISHED/);
 // A private packet of the finished cycle must be deleted before its row moves.
 if((await admin.query("SELECT to_regclass('phase6_private.frozen_native_packet_v39') t")).rows[0].t){
  const bytes=Buffer.alloc(120,"x");
  await admin.query("INSERT INTO phase6_private.frozen_native_packet_v39(logical_path,run_day_index,shard_index,kind,content_sha256,reviewed_code_sha,"+
   "manifest_sha256,rights_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,payload_bytes) VALUES "+
   "('data-collection/phase5/frozen/source_cistage01.json',1,1,'SOURCE_DAY_REGISTRY',$1,$2,$3,$4,$4,now(),now()+interval '1 hour',$5)",
   [createHash("sha256").update(bytes).digest("hex"),"f".repeat(40),first.input.manifestSha256,digest("ci-rights"),bytes]);
  assert.ok((await runTurnoverStep(admin,{step:"check-turnover"})).blockers.includes("PRIVATE_PACKETS_STILL_HELD"));
  await assert.rejects(runTurnoverStep(admin,move),/PRIVATE_PACKETS_STILL_HELD/);
  await admin.query("SET session_replication_role=replica");
  await admin.query("DELETE FROM phase6_private.frozen_native_packet_v39 WHERE logical_path='data-collection/phase5/frozen/source_cistage01.json'");
  await admin.query("SET session_replication_role=origin");
 }
 assert.equal((await runTurnoverStep(admin,move)).status,"CYCLE_TURNED_OVER");
 const back={step:"turnover-restore",approvedManifestSha256:first.input.manifestSha256};
 assert.equal((await runTurnoverStep(admin,back)).status,"CYCLE_RESTORED");
 assert.equal((await runTurnoverStep(admin,{step:"check-turnover"})).cycle.manifestSha256,first.input.manifestSha256);
 assert.equal((await runTurnoverStep(admin,move)).status,"CYCLE_TURNED_OVER");

 // Day 1 of the next cycle starts inside the draw window (under 72h ahead).
 const second=syntheticCycle(9,dateAfter(3));
 await stageBoth(second);
 const rows=(await admin.query("SELECT manifest_sha256 FROM clean.adb_phase6_authorization")).rows;
 assert.deepEqual(rows.map(r=>r.manifest_sha256),[second.input.manifestSha256]);
 const days=(await admin.query("SELECT COUNT(*)::int n,COUNT(*) FILTER (WHERE calendar_hash=$1)::int mine FROM clean.adb_phase6_calendar_day",[second.input.calendarSha256])).rows[0];
 assert.deepEqual(days,{n:31,mine:31});
 // Day 1 draw, with the pair airports still carrying history from the earlier
 // cycle. Its calendar rows are gone, which used to refuse every such draw.
 const day1=second.input.calendarDays[0];
 await admin.query("DELETE FROM clean.adb_sampling_frame_registry");
 await admin.query("DELETE FROM clean.adb_sampling_frame WHERE frame_version='ci-stage'");
 await admin.query("DELETE FROM clean.adb_airport_sampling_state");
 await admin.query("INSERT INTO clean.adb_sampling_frame_registry(registry_key,active_frame_version,frame_hash) VALUES('ACTIVE','ci-stage',$1)",[second.input.frameSha256]);
 for(const slot of SLOTS){
  const icao=day1.pairAirportSet[slot].icao;
  await admin.query("INSERT INTO clean.adb_sampling_frame(icao,tier,tier_source,region,feed_schedule,feed_live,pre_eligible,post_eligible,frame_version) VALUES($1,$2,'curated',$3,true,true,true,true,'ci-stage')",
   [icao,slot==="HUB"?"HUB":slot==="REGIONAL"?"REGIONAL":"MID",day1.slotRegions[slot]]);
  await admin.query("INSERT INTO clean.adb_airport_sampling_state(icao,last_selected_at,last_selected_run_day) VALUES($1,clock_timestamp()-interval '20 days',1)",[icao]);
 }
 assert.equal(await readStagedCodeSha(reader),second.input.codeSha40,"later steps rebuild with the staged commit");
 const writerForDue=new pg.Pool({connectionString:url,max:1});pools.push(writerForDue);
 assert.equal((await runDueDraw(writerForDue)).status,"NO_ENABLED_CYCLE","a disabled cycle draws nothing");
 // Switching on: the owner signature over this calendar, the real physical
 // guard on PostgreSQL 16, then off and on again.
 const {privateKey,publicKey}=generateKeyPairSync("ed25519");
 const signed=input=>JSON.stringify({wire:{calendarDraftSha256:input.calendarSha256,manifestSha256:input.manifestSha256,
  signerPublicKeyPem:publicKey.export({type:"spki",format:"pem"}),
  signatureBase64:sign(null,canonicalCalendarSignaturePreimage({calendarDraftSha256:input.calendarSha256,manifestSha256:input.manifestSha256}),privateKey).toString("base64")}});
 const fingerprint=createHash("sha256").update(publicKey.export({type:"spki",format:"der"})).digest("hex");
 const owner=new pg.Pool({connectionString:url,max:1});pools.push(owner);
 if(full){
  const has_=async name=>(await admin.query("SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='clean' AND p.proname=$1",[name])).rows.length>0;
  if(!await has_("phase5_physical_rest_live_guard_v39"))await assert.rejects(requirePhysicalRestGuard(admin),/GUARD_FUNCTION_MISSING/);
  for(const [fn,file] of [["reserve_phase5_other_rest_once_v39","V0083__phase5_nonfids_five_category_physical_rest_reservation_v39.sql"],
   ["phase5_primary_fids_expiry_stop_v39","V0103__phase5_bounded_primary_fids_expiry_inert_v39.sql"],
   ["phase5_physical_rest_live_guard_v39","V0104__phase5_physical_rest_live_authority_retention_guard_v39.sql"]])
   if(!await has_(fn))await admin.query(readFileSync(join(migrations,file),"utf8"));
  await requirePhysicalRestGuard(admin);
 }
 const on={input:second.input,stageSha256:second.stageSha256,signerFingerprintSha256:fingerprint,signature:signed(second.input),
  readback:async()=>{if(full)assert.equal((await inspectP5V0093IndependentExactPostStage(reader,second.input,second.review,second.freeze)).status,
   "INDEPENDENT_EXACT_B0062_V0093_POST_STAGE_READONLY_MATCH_NO_GO")},...(full?{}:{checkGuard:async()=>{}})};
 await assert.rejects(switchCycleOn(owner,{...on,signature:""}),/SIGNATURE_MISSING/);
 await assert.rejects(switchCycleOn(owner,{...on,signature:signed(first.input)}),/SIGNATURE_IS_FOR_ANOTHER_CALENDAR/);
 await assert.rejects(switchCycleOn(owner,{...on,signerFingerprintSha256:"0".repeat(64)}),/SIGNER_IS_NOT_THE_CONFIGURED_ONE/);
 const inspect=()=>inspectSwitchOn(reader,{input:on.input,readback:on.readback,...(full?{}:{checkGuard:on.checkGuard})});
 const before=await inspect();
 assert.deepEqual([before.readyExceptSignature,before.stagedRow,before.openWork,before.guard,before.independentReadback],
  [true,"STAGED_AND_OFF",[],"OK","OK"],JSON.stringify(before));
 // Open work blocks switching on; a resolved row from an earlier cycle does not.
 await admin.query("INSERT INTO clean.adb_incident_stop(id,cause) VALUES(900001,'deletion')");
 assert.deepEqual((await inspect()).openWork,["incidents"]);
 await assert.rejects(switchCycleOn(owner,on),/OPEN_WORK_INCIDENTS/);
 await admin.query("UPDATE clean.adb_incident_stop SET resolved=true,resolved_at_utc=now() WHERE id=900001");
 assert.equal((await switchCycleOn(owner,{...on,signature:Buffer.from(on.signature).toString("base64")})).status,"CYCLE_SWITCHED_ON");
 assert.equal((await inspect()).stagedRow,"ALREADY_ON");
 await assert.rejects(switchCycleOn(owner,on),/STAGED_ROW_IS_NOT_THE_EXPECTED_DISABLED_ONE|READBACK|REFUSED|HOLD/,"already on");
 assert.equal((await switchCycleOff(owner)).status,"CYCLE_SWITCHED_OFF");
 assert.equal((await switchCycleOff(owner)).status,"NO_CYCLE_WAS_ON");
 assert.equal((await switchCycleOn(owner,on)).status,"CYCLE_SWITCHED_ON","switching off is reversible");
 const writer=new pg.Pool({connectionString:url,max:1});pools.push(writer);
 const pins={runDayIndex:1,expectedManifestSha256:second.input.manifestSha256,expectedCalendarHash:second.input.calendarSha256,
  expectedConfigHash:second.input.configSha256,expectedFrameHash:second.input.frameSha256,phase5FreezeApproved:true,githubOnlyApproved:true};
 // A pick inside this cycle that matches no calendar day still has no known end.
 const hub=day1.pairAirportSet.HUB.icao;
 await admin.query("UPDATE clean.adb_airport_sampling_state SET last_selected_at=$2 WHERE icao=$1",[hub,new Date(Date.parse(day1.startUtc)+H)]);
 await assert.rejects(commitEarlyPhase5Draw(writer,pins),/REFUSED_WASHOUT_PREVIOUS_WINDOW_END_UNVERIFIED/);
 await admin.query("UPDATE clean.adb_airport_sampling_state SET last_selected_at=clock_timestamp()-interval '20 days' WHERE icao=$1",[hub]);
 // The unattended job finds the cycle and day itself.
 const drawn=await runDueDraw(writerForDue);
 assert.deepEqual([drawn.status,drawn.runDayIndex,drawn.outcome],["DAY_AIRPORTS_DRAWN",1,"EARLY_DRAW_COMMITTED"]);
 assert.equal((await commitEarlyPhase5Draw(writer,pins)).status,"EARLY_DRAW_IDEMPOTENT_READBACK");
 assert.equal((await admin.query("SELECT COUNT(*)::int n FROM clean.adb_sampling_draw WHERE run_day_index=1")).rows[0].n,4);
 assert.notEqual((await runDueDraw(writerForDue)).runDayIndex,1,"a drawn day is not drawn again");
 assert.equal((await switchCycleOff(owner)).status,"CYCLE_SWITCHED_OFF");
 // Stopped after its first draw, the cycle can still be switched on again.
 assert.equal((await switchCycleOn(owner,on)).status,"CYCLE_SWITCHED_ON","a drawn cycle resumes");
 assert.equal((await switchCycleOff(owner)).status,"CYCLE_SWITCHED_OFF");
 // The unattended switch to a third cycle, over the same real steps. The
 // second cycle is switched on and, on this disposable database, moved into
 // the past. The preservation row and the standing approval are stood in for:
 // each has its own test.
 // A drawn cycle is not switched on afresh, so the row is set directly here.
 await admin.query("SET session_replication_role=replica");
 await admin.query("UPDATE clean.adb_phase6_authorization SET enabled=true");
 await admin.query("UPDATE clean.adb_phase6_calendar_day SET scheduled_start_utc=scheduled_start_utc-interval '90 days'");
 await admin.query("SET session_replication_role=origin");
 const third=syntheticCycle(10,dateAfter(20));
 let preserved=false;
 const thirdOn={...on,input:third.input,stageSha256:third.stageSha256,signature:signed(third.input),
  readback:async()=>{if(full)await inspectP5V0093IndependentExactPostStage(reader,third.input,third.review,third.freeze)}};
 const run=async(mode,extra={})=>{
  if(mode==="check-turnover"||mode==="turnover")
   return runTurnoverStep(admin,{step:mode,approvedManifestSha256:extra.UV022_APPROVED_STAGE_SHA256});
  if(mode==="disable")return switchCycleOff(owner);
  if(mode==="calendar")return commitP5InertB0062UtcStageOnce(calendarPool,third.input,third.review);
  if(mode==="cost")return full?commitP5V0093CostOnlySevenRestOnce(costPool,third.input,third.review,third.freeze):null;
  if(mode==="check-enable")return inspectSwitchOn(reader,{input:third.input,readback:thirdOn.readback,...(full?{}:{checkGuard:on.checkGuard})});
  if(mode==="readback")return full?inspectP5V0093IndependentExactPostStage(reader,third.input,third.review,third.freeze):null;
  if(mode==="readback-calendar")return inspectP5B0062IndependentCalendarStage(reader,third.input,third.review,costRole.role);
  if(mode==="check-preservation")return {status:preserved?"MATCH":"ABSENT"};
  if(mode==="preservation"){preserved=true;return {}}
  if(mode==="enable")return switchCycleOn(owner,thirdOn);
  throw Error("UNEXPECTED_STEP_"+mode);
 };
 const adapters=()=>rolloverAdapters({next:{manifestSha256:third.input.manifestSha256,stageSha256:third.stageSha256,
  costSha256:third.costSha256,stageBeforeMs:Date.parse(third.input.calendarDays[0].startUtc)-(24*60+50)*60000},
  approved:true,previousEndMs:Date.now()-30*D,run});
 const rolled=await rollOver(adapters());
 assert.deepEqual(rolled,{status:"UV022_ROLLOVER_DONE",reason:null,
  performed:["disable","turnover","calendar",...(full?["cost"]:[]),"preservation","enable"]},JSON.stringify(rolled));
 assert.deepEqual((await rollOver(adapters())).performed,[],"a second run does nothing");
 assert.equal((await switchCycleOff(owner)).status,"CYCLE_SWITCHED_OFF");
 console.log("CYCLE_STAGE_PG_PASS "+(full?"calendar, cost, readbacks, switch on/off and day 1 draw for two successive cycles":"calendar, switch and day 1 draw only: PostgreSQL below 16"));
}finally{
 for(const p of pools)await p.end().catch(()=>{});
 await admin.end();
}
