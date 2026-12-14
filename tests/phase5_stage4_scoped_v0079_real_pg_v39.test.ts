/**
 * End-to-end offline proof: fake HTTP response, real disposable PostgreSQL16,
 * irreversible V0079 reservation and atomic original raw+population binding.
 * No network, no live production database, no permitted paid collection.
 */
import {Pool} from "pg";
import {beforeAll,afterAll,describe,expect,it} from "vitest";
import {verifyPreparedDailyDraw,type PreparedDrawRow,
 type PreparedDayForReadback} from "../server/lib/disruption/phase5EarlyPreselectionReadback_v39";
import {runP5ScopedFidsSource,type P5SourceSingleQueryPlan}
 from "../server/lib/disruption/phase5ScopedFidsSourceBridge_v39";
import {createP5V0079ScopedDbPorts}
 from "../server/lib/disruption/phase5V0079ScopedDbPorts_v39";
import {P5_ACTUAL_SOURCE_RETAINED_ALIAS_READONLY_SQL}
 from "../server/lib/disruption/phase5ActualSourceNativeFlightCandidateAudit_v39";
const URL="postgresql://postgres:postgres@localhost:5432/v39_ci?sslmode=disable";
const run=process.env.V39_P5_STAGE4_REAL_PG==="1"?describe:describe.skip;
const H=(s:string)=>s.repeat(64);
const manifest=H("a"),query=H("b"),calendar=H("c"),
 config=H("d"),frame=H("e"),rights=H("2"),contract=H("3"),release=H("1");
const gitRun="12345678910";
let pool:Pool,plan:P5SourceSingleQueryPlan;
let fetches=0;
const fakeFetch:typeof fetch=async()=>{
 fetches++;
 const base=Date.parse(plan.acquisition.serviceWindowStartUtc);
 const move=(number:string,id:string,minutes:number)=>({
  id,number,codeshareStatus:"IsOperator",isCargo:false,isPrivate:false,isCharter:false,
  departure:{airport:{icao:"WSSS"},scheduledTime:{utc:new Date(base+minutes*60000).toISOString()}},
  arrival:{airport:{icao:"OMAA"},scheduledTime:{utc:new Date(base+(minutes+360)*60000).toISOString()}}
 });
 const departures=fetches===1?[
  move("ZX123","synthetic-retime",20),move("ZX124","synthetic-duplicate-a",40),
  move("ZX124","synthetic-duplicate-b",40),move("ZX125","synthetic-unchanged",60),
  move("ZX127","synthetic-repeated-id",100),move("ZX127","synthetic-repeated-id",100)
 ]:[move("ZX123","synthetic-retime",25),move("ZX125","synthetic-unchanged",60),
  move("ZX126","synthetic-distinct",80),...(fetches===2?[move("ZX124","synthetic-now-single",40)]:[]),...(fetches===3?[move("ZX128","synthetic-third-only",120)]:[])];
 return new Response(JSON.stringify({departures,arrivals:[]}),{
  status:200,headers:{"content-type":"application/json"}
 });
};
run("Phase5 real V0079 source adapter + fake HTTP, disposable B0062 PG16 only",()=>{
 beforeAll(async()=>{
  if(process.env.GITHUB_ACTIONS!=="true"||
     process.env.DATABASE_URL!==URL||
     process.env.V39_P5_STAGE4_REAL_PG!=="1")
    throw Error("REFUSED_STAGE4_NONDISPOSABLE_DB");
  pool=new Pool({connectionString:URL,max:5});
  const now=new Date((await pool.query("SELECT clock_timestamp() AS t")).rows[0].t);
  const start=new Date(now.getTime()+29*3600000);
  const utcChargeDay=now.toISOString().slice(0,10);
  expect(start.toISOString().slice(0,10)).not.toBe(utcChargeDay);
  const selected=new Date(now.getTime()-2*3600000).toISOString();
  const day:PreparedDayForReadback={
   runDayIndex:1,scheduledStartUtc:start,frozenDrawSeed:"stage4-ci-seed",
   drawType:"NEW_TEMPLATE",anchorIcao:"WSSS",
   slotRegions:{HUB:"ASIA",MID_A:"MIDDLE_EAST",
    MID_B:"SOUTH_AMERICA",REGIONAL:"NORTH_AMERICA"},
   pairAirportSet:null,calendarHash:calendar,configHash:config,frameHash:frame,
  };
  const rows:PreparedDrawRow[]=[
    ["HUB","WSSS","ASIA"],["MID_A","OMAA","MIDDLE_EAST"],
    ["MID_B","SKBO","SOUTH_AMERICA"],["REGIONAL","KGPT","NORTH_AMERICA"]
   ].map(([slot,icao,region])=>({
    slot_id:slot,target_region:region,draw_type:"NEW_TEMPLATE",
    selected_icao:icao,frozen_draw_seed:day.frozenDrawSeed,
    selected_at_utc:selected,
    adaptive_state_hash:slot==="REGIONAL"?H("5"):null,
    probability_vector:slot==="REGIONAL"?
     [{icao:"KGPT",probability:1,drawScore:1}]:null,
    airport_layer_design_probability:slot==="REGIONAL"?1:null,
   }));
  const drawSha=verifyPreparedDailyDraw(day,rows).stateHash;
  plan={
    sourcePartition:{
      schema:"v39.phase5.amendment-c.source-segment-partition.v1",
      windowShape:"4h",segmentIndex:1,partitionIndex:1,
      verifiedProviderMaxRangeMinutes:240,
      reviewedProviderRangeEvidenceSha256:H("7")
    },
    day,savedEarlyDrawRows:rows,expectedEarlyDrawSha256:drawSha,
    reviewedReleaseSha256:release,reviewedProviderRightsSha256:rights,
    openapiSha256:contract,independentlyApprovedSourceAndRetention:true,
    githubOnlyOwnerApproved:true,providerApiVersion:"CI-PROVIDER",
    fidsProtocolVersion:"CI-PROTOCOL",localFrom:"2026-11-09T22:00",
    localTo:"2026-11-10T02:00",ianaTimezone:"Asia/Singapore",
    acquisition:{
     runDayIndex:1,budgetDayUtc:start.toISOString().slice(0,10),
     slot:"HUB",icao:"WSSS",horizon:"T-24h",
     providerQueryDirection:"Departure",
     serviceWindowStartUtc:start.toISOString(),
     serviceWindowEndUtc:new Date(start.getTime()+4*3600000).toISOString(),
     earliestPlannedCutoffUtc:new Date(now.getTime()+15*60000).toISOString(),
     scheduledRequestUtc:new Date(now.getTime()-5000).toISOString(),
     plannedAirportSelectionUtc:selected,maxResponseAndPersistSeconds:120,
     apiUnitsPerAttempt:2,maxAttempts:1,queryKey:"CI-P5-D1-HUB-T24",
    },
  };
  await pool.query(
   `INSERT INTO clean.adb_phase6_calendar_day(
    run_day_index,budget_day_id,calendar_hash,config_hash,date_utc,
    utc_slot,time_class,window_shape,evaluation_partition,draw_type,
    slot_regions,anchor_icao,pair_airport_set,frozen_draw_seed,
    scheduled_start_utc,active_duration_minutes,frame_hash)
    VALUES(1,'P6D01',$1,$2,$3::date,'CI','CI','4h','CI','NEW_TEMPLATE',
    $4::jsonb,'WSSS',NULL,'stage4-ci-seed',$5,240,$6)`,
   [calendar,config,start.toISOString().slice(0,10),
    JSON.stringify(day.slotRegions),start.toISOString(),frame]);
  for(const x of rows){
   await pool.query(
    `INSERT INTO clean.adb_sampling_draw(
     run_day_index,slot_id,target_region,draw_type,selected_icao,
     frozen_draw_seed,adaptive_state_hash,probability_vector,
     airport_layer_design_probability,selected_at_utc)
     VALUES(1,$1,$2,'NEW_TEMPLATE',$3,'stage4-ci-seed',$4,$5::jsonb,$6,$7)`,
    [x.slot_id,x.target_region,x.selected_icao,x.adaptive_state_hash,
     x.probability_vector?JSON.stringify(x.probability_vector):null,
     x.airport_layer_design_probability,selected]);
  }
  await pool.query(
   `INSERT INTO clean.phase5_fids_cycle_budget_v39(
     manifest_sha256,cycle_api_ceiling,other_category_reserved_units,
     protected_api_floor_units) VALUES($1,100,10,10)`,[manifest]);
  await pool.query(
   `INSERT INTO clean.phase5_fids_day_budget_v39(
    manifest_sha256,run_day_index,budget_day_utc,calendar_hash,config_hash,
    frame_hash,early_draw_sha256,daily_api_ceiling,daily_other_reserved_units)
    VALUES($1,1,$2,$3,$4,$5,$6,50,10)`,
   [manifest,start.toISOString().slice(0,10),calendar,config,frame,drawSha]);
  await pool.query(
   `INSERT INTO clean.phase5_fids_utc_charge_budget_v39(
    manifest_sha256,charge_day_utc,daily_api_ceiling,daily_other_reserved_units)
    VALUES($1,$2,50,10)`,[manifest,utcChargeDay]);
  await pool.query(
   `INSERT INTO clean.phase5_fids_allowed_query_v39(
    query_digest,manifest_sha256,run_day_index,query_key,slot_id,horizon,
    airport_icao,early_draw_sha256,reviewed_release_sha256,
    rights_review_sha256,provider_contract_sha256,github_run_id,
    service_window_start_utc,service_window_end_utc,
    from_local,to_local,airport_iana_timezone,provider_api_version,
    fids_protocol_version,planned_dispatch_utc,planned_charge_utc_date,
    hard_latest_dispatch_utc,prediction_cutoff_utc,state)
    VALUES($1,$2,1,$3,'HUB','T-24h','WSSS',$4,$5,$6,$7,$8,
    $9,$10,'2026-11-09T22:00','2026-11-10T02:00','Asia/Singapore',
    'CI-PROVIDER','CI-PROTOCOL',$11,$14::date,$12,$13,'ACTIVE')`,
   [query,manifest,plan.acquisition.queryKey,drawSha,release,rights,
    contract,gitRun,plan.acquisition.serviceWindowStartUtc,
    plan.acquisition.serviceWindowEndUtc,
    plan.acquisition.scheduledRequestUtc,
    new Date(now.getTime()+60000).toISOString(),
    plan.acquisition.earliestPlannedCutoffUtc,utcChargeDay]);
 });
 afterAll(async()=>{if(pool)await pool.end();});
 const make=(p:P5SourceSingleQueryPlan=plan,digest=query,dbPool:Pool=pool)=>createP5V0079ScopedDbPorts({
  plan:p,manifestSha256:manifest,exactQueryDigest:digest,
  githubRunId:gitRun,scopedPool:dbPool,fetchImpl:fakeFetch,
 });
 it("rejects signed first partition if actual PostgreSQL frozen treatment shape differs",async()=>{
  // A four-hour GET is a valid partition of either a 4h parent or the
  // first 4h of a six-hour parent. Only the stored calendar distinguishes.
  const altered={...plan,sourcePartition:{
    ...plan.sourcePartition,windowShape:"up-to-6h" as const
  }};
  const ports=make(altered);
  await expect(runP5ScopedFidsSource(altered,ports))
   .rejects.toThrow("FROZEN_QUERY_OR_SELECTION_CHANGED");
  expect(fetches).toBe(0);
  expect((await pool.query(
    "SELECT physically_reserved_units n FROM clean.phase5_fids_cycle_budget_v39"
  )).rows[0].n).toBe(0);
 });
 it("rejects changed original query before any provider or physical reservation",async()=>{
  const fake={...plan,localTo:"2026-11-10T03:00"};
  const p=make(fake);
  await expect(runP5ScopedFidsSource(fake,p))
   .rejects.toThrow("FROZEN_QUERY_OR_SELECTION_CHANGED");
  expect(fetches).toBe(0);
  expect((await pool.query("SELECT physically_reserved_units n FROM clean.phase5_fids_cycle_budget_v39"))
   .rows[0].n).toBe(0);
 });
 it("commits physical reservation before one fake HTTP; binds original in real PG transaction",async()=>{
  // Exercise the real SQL, not mocked commit acknowledgements. Track
  // logical checkouts to prove query identity, persistence readiness and
  // reservation share one session, released before the separate pool read.
  const operations:string[]=[];
  let session=0;
  const classify=(sql:string)=>sql.includes("reserve_phase5_fids_physical_get_v39(")?"reserve":
   sql.includes("AS population_default_usable")?"readiness":
   sql.includes("FROM clean.phase5_fids_physical_attempt_v39")?"reservation-readback":
   sql.includes("FROM clean.phase5_fids_allowed_query_v39 q")?"identity":
   sql==="BEGIN"?"begin":"other";
  const tracked={
   query:async(sql:string,args?:unknown[])=>{
    operations.push("pool:"+classify(sql));return pool.query(sql,args);
   },
   connect:async()=>{
    const client=await pool.connect(),id=++session;
    return {
     query:async(sql:string,args?:unknown[])=>{
      operations.push(id+":"+classify(sql));return client.query(sql,args);
     },
     release:()=>{operations.push(id+":release");client.release();}
    };
   }
  } as unknown as Pool;
  const result=await runP5ScopedFidsSource(plan,make(plan,query,tracked));
  expect(operations.filter(x=>x.endsWith(":reserve"))).toHaveLength(1);
  const reserveIndex=operations.findIndex(x=>x.endsWith(":reserve"));
  const id=operations[reserveIndex].split(":")[0];
  expect(id).not.toBe("pool");
  expect(operations.slice(reserveIndex-2,reserveIndex+3)).toEqual([
   id+":identity",id+":readiness",id+":reserve",id+":release","pool:reservation-readback"
  ]);
  expect(operations).not.toContain(id+":begin");
  expect(result.status).toBe("SOURCE_ORIGINAL_BOUND_TIMELY_NOT_FLIGHT_PRE");
  expect(result.actualPreCertified).toBe(false);
  expect(result.providerOriginalBound).toBe(true);
  expect(fetches).toBe(1);
  const c=(await pool.query(
   `SELECT c.physically_reserved_units,d.daily_source_reserved_units
    FROM clean.phase5_fids_cycle_budget_v39 c
    JOIN clean.phase5_fids_day_budget_v39 d USING(manifest_sha256)`)).rows[0];
  expect(c).toMatchObject({physically_reserved_units:2,daily_source_reserved_units:2});
  const utcCharge=(await pool.query(
    "SELECT charge_day_utc,physically_reserved_units FROM clean.phase5_fids_utc_charge_budget_v39"
  )).rows[0];
  expect(utcCharge.physically_reserved_units).toBe(2);
  expect(new Date(utcCharge.charge_day_utc).toISOString().slice(0,10))
    .toBe(new Date(plan.acquisition.scheduledRequestUtc).toISOString().slice(0,10));
  const b=(await pool.query(
   `SELECT b.response_hash,b.decoded_original_body_sha256,r.response_hash AS original_hash
    FROM clean.phase5_fids_original_binding_v39 b
    JOIN clean.fids_query_response r USING(population_query_id)`)).rows;
  expect(b).toHaveLength(1);
  expect(b[0].response_hash).toBe(b[0].original_hash);
  // The two duplicate normalized identities survive as distinct provisional
  // observations; no paid original rollback due to ON CONFLICT row loss.
  const rows=(await pool.query(
   "SELECT flight_number,analytic_identity_id,canonical_flight_instance_id,codeshare_resolution_status,provider_record_key "+
   "FROM clean.flight_population ORDER BY flight_number,analytic_identity_id")).rows;
  expect(rows).toHaveLength(6);
  const duplicates=rows.filter(x=>x.flight_number==="ZX124");
  expect(duplicates).toHaveLength(2);
  expect(new Set(duplicates.map(x=>x.analytic_identity_id)).size).toBe(2);
  expect(duplicates.every(x=>x.canonical_flight_instance_id===null&&
   x.codeshare_resolution_status==="phase5_duplicate_identity_ambiguous")).toBe(true);
  expect(rows.filter(x=>x.canonical_flight_instance_id!==null)).toHaveLength(2);
  const repeated=rows.filter(x=>x.flight_number==="ZX127");
  expect(repeated).toHaveLength(2);
  expect(repeated.every(x=>x.canonical_flight_instance_id===null&&/^fidsrec:p5amb:[0-9a-f]{64}$/.test(x.provider_record_key))).toBe(true);
  expect(new Set(repeated.map(x=>x.provider_record_key)).size).toBe(2);
 });
 it("replaying same query cannot reserve or issue a second physical GET",async()=>{
  await expect(runP5ScopedFidsSource(plan,make())).rejects
   .toThrow("P5_PHYSICAL_QUERY_NOT_ACTIVE_OR_ALREADY_RESERVED");
  expect(fetches).toBe(1);
  expect((await pool.query(
   "SELECT count(*)::int n FROM clean.phase5_fids_physical_attempt_v39")).rows[0].n)
   .toBe(1);
 });

 it("screens a genuine second bound synthetic original for retained conflicting retime keys",async()=>{
  // One distinct allowed query/reservation, never replay the previous one.
  const query2=H("8"),plan2={...plan,acquisition:{...plan.acquisition,queryKey:"CI-P5-D1-HUB-T24-SECOND",earliestPlannedCutoffUtc:new Date(Date.parse(plan.acquisition.earliestPlannedCutoffUtc)+15*60000).toISOString()}};
  await pool.query(
   `INSERT INTO clean.phase5_fids_allowed_query_v39(
    query_digest,manifest_sha256,run_day_index,query_key,slot_id,horizon,
    airport_icao,early_draw_sha256,reviewed_release_sha256,rights_review_sha256,
    provider_contract_sha256,github_run_id,service_window_start_utc,service_window_end_utc,
    from_local,to_local,airport_iana_timezone,provider_api_version,fids_protocol_version,
    planned_dispatch_utc,planned_charge_utc_date,hard_latest_dispatch_utc,prediction_cutoff_utc,state)
   SELECT $1,manifest_sha256,run_day_index,$2,slot_id,horizon,airport_icao,early_draw_sha256,
    reviewed_release_sha256,rights_review_sha256,provider_contract_sha256,github_run_id,
    service_window_start_utc,service_window_end_utc,from_local,to_local,airport_iana_timezone,
    provider_api_version,fids_protocol_version,planned_dispatch_utc,planned_charge_utc_date,
    hard_latest_dispatch_utc,$4::timestamptz,state
   FROM clean.phase5_fids_allowed_query_v39 WHERE query_digest=$3`,
   [query2,plan2.acquisition.queryKey,query,plan2.acquisition.earliestPlannedCutoffUtc]);
  const second=await runP5ScopedFidsSource(plan2,make(plan2,query2));
  expect(second.status).toBe("SOURCE_ORIGINAL_BOUND_TIMELY_NOT_FLIGHT_PRE");
  expect(fetches).toBe(2);
  const binding=(await pool.query("SELECT population_query_id FROM clean.phase5_fids_original_binding_v39 WHERE query_digest=$1",[query2])).rows[0];
  const clock=(await pool.query("SELECT clock_timestamp() AS now")).rows[0].now;
  const observed=(await pool.query(P5_ACTUAL_SOURCE_RETAINED_ALIAS_READONLY_SQL,
   [binding.population_query_id,manifest,clock,contract,rights])).rows;
  const members=(await pool.query(
    "SELECT analytic_identity_id,flight_number FROM clean.flight_population WHERE population_query_id=$1",
    [binding.population_query_id])).rows;
  expect(observed).toHaveLength(4);
  const flags=new Map(observed.map(x=>[x.flight_instance_id,x.conflicting_retained_identity]));
  // A later singleton cannot erase still-live earlier duplicate identity evidence.
  expect(members).toHaveLength(4);
  for(const m of members)expect(flags.get(m.analytic_identity_id)).toBe(
   m.flight_number==="ZX123"||m.flight_number==="ZX124");
  // A different study or expired-at-review original isn't re-used as proof.
  const wrongScope=(await pool.query(P5_ACTUAL_SOURCE_RETAINED_ALIAS_READONLY_SQL,
   [binding.population_query_id,H("9"),clock,contract,rights])).rows;
  expect(wrongScope).toHaveLength(0);
  const afterExpiry=(await pool.query(P5_ACTUAL_SOURCE_RETAINED_ALIAS_READONLY_SQL,
   [binding.population_query_id,manifest,new Date(new Date(clock).getTime()+24*3600000),contract,rights])).rows;
  expect(afterExpiry).toHaveLength(0);
  expect((await pool.query("SELECT count(*)::int n FROM clean.phase5_fids_physical_attempt_v39")).rows[0].n).toBe(2);
 });
 it("keeps another bound original complete despite same-cutoff legacy-key conflicts",async()=>{
  // Deliberate synthetic same-cutoff stress case, not a calendar change.
  const query2=H("8"),query3=H("9"),plan3={...plan,acquisition:{...plan.acquisition,
   queryKey:"CI-P5-D1-HUB-T24-THIRD",earliestPlannedCutoffUtc:new Date(Date.parse(plan.acquisition.earliestPlannedCutoffUtc)+15*60000).toISOString()}};
  await pool.query(
   `INSERT INTO clean.phase5_fids_allowed_query_v39(
    query_digest,manifest_sha256,run_day_index,query_key,slot_id,horizon,
    airport_icao,early_draw_sha256,reviewed_release_sha256,rights_review_sha256,
    provider_contract_sha256,github_run_id,service_window_start_utc,service_window_end_utc,
    from_local,to_local,airport_iana_timezone,provider_api_version,fids_protocol_version,
    planned_dispatch_utc,planned_charge_utc_date,hard_latest_dispatch_utc,prediction_cutoff_utc,state)
   SELECT $1,manifest_sha256,run_day_index,$2,slot_id,horizon,airport_icao,early_draw_sha256,
    reviewed_release_sha256,rights_review_sha256,provider_contract_sha256,github_run_id,
    service_window_start_utc,service_window_end_utc,from_local,to_local,airport_iana_timezone,
    provider_api_version,fids_protocol_version,planned_dispatch_utc,planned_charge_utc_date,
    hard_latest_dispatch_utc,prediction_cutoff_utc,state
    FROM clean.phase5_fids_allowed_query_v39 WHERE query_digest=$3`,
    [query3,plan3.acquisition.queryKey,query2]);
  const third=await runP5ScopedFidsSource(plan3,make(plan3,query3));
  expect(third.status).toBe("SOURCE_ORIGINAL_BOUND_TIMELY_NOT_FLIGHT_PRE");
  expect(fetches).toBe(3);
  const binding=(await pool.query("SELECT population_query_id FROM clean.phase5_fids_original_binding_v39 WHERE query_digest=$1",[query3])).rows[0];
  const rows=(await pool.query("SELECT flight_number,canonical_flight_instance_id,analytic_identity_id,provider_record_key,codeshare_resolution_status FROM clean.flight_population WHERE population_query_id=$1",[binding.population_query_id])).rows;
  expect(rows).toHaveLength(4);
  const demoted=rows.filter(x=>x.flight_number!=="ZX128");
  expect(demoted).toHaveLength(3);
  expect(demoted.every(x=>x.canonical_flight_instance_id===null&&
   /^provisional:[0-9a-f]{64}$/.test(x.analytic_identity_id)&&/^fidsrec:p5amb:[0-9a-f]{64}$/.test(x.provider_record_key)&&
   x.codeshare_resolution_status==="phase5_legacy_observation_key_ambiguous")).toBe(true);
  expect(rows.find(x=>x.flight_number==="ZX128")?.canonical_flight_instance_id).toMatch(/^leg:p5v1:/);
  const original=(await pool.query("SELECT raw_payload FROM clean.fids_query_response WHERE population_query_id=$1",[binding.population_query_id])).rows[0];
  expect(original.raw_payload.departures.map((x:{id:string})=>x.id)).toEqual(["synthetic-retime","synthetic-unchanged","synthetic-distinct","synthetic-third-only"]);
  const previous=(await pool.query("SELECT p.canonical_flight_instance_id FROM clean.flight_population p JOIN clean.phase5_fids_original_binding_v39 b USING(population_query_id) WHERE b.query_digest=$1",[query2])).rows;
  expect(previous).toHaveLength(4);
  expect(previous.every(x=>/^leg:p5v1:/.test(x.canonical_flight_instance_id))).toBe(true);
  await expect(runP5ScopedFidsSource(plan3,make(plan3,query3))).rejects.toThrow("P5_PHYSICAL_QUERY_NOT_ACTIVE_OR_ALREADY_RESERVED");
  expect(fetches).toBe(3);
 });

 it("preserves distinct originals on the actual V0078 schema, where legacy global key no longer exists",async()=>{
  const {readFileSync}=await import("node:fs");
  await pool.query(readFileSync("migrations/staged/V0078__phase4_gate5_fids_reobservation_uniqueness_v39.sql","utf8"));
  expect((await pool.query("SELECT count(*)::int n FROM pg_constraint WHERE conrelid='clean.flight_population'::regclass AND conname='flight_population_key'")).rows[0].n).toBe(0);
  const query4=H("6"),plan4={...plan,acquisition:{...plan.acquisition,queryKey:"CI-P5-D1-HUB-T24-FOURTH",earliestPlannedCutoffUtc:new Date(Date.parse(plan.acquisition.earliestPlannedCutoffUtc)+15*60000).toISOString()}};
  await pool.query(`INSERT INTO clean.phase5_fids_allowed_query_v39(
    query_digest,manifest_sha256,run_day_index,query_key,slot_id,horizon,
    airport_icao,early_draw_sha256,reviewed_release_sha256,rights_review_sha256,
    provider_contract_sha256,github_run_id,service_window_start_utc,service_window_end_utc,
    from_local,to_local,airport_iana_timezone,provider_api_version,
    fids_protocol_version,planned_dispatch_utc,planned_charge_utc_date,hard_latest_dispatch_utc,prediction_cutoff_utc,state)
   SELECT $1,manifest_sha256,run_day_index,$2,slot_id,horizon,airport_icao,early_draw_sha256,reviewed_release_sha256,rights_review_sha256,provider_contract_sha256,github_run_id,
    service_window_start_utc,service_window_end_utc,from_local,to_local,airport_iana_timezone,provider_api_version,fids_protocol_version,planned_dispatch_utc,planned_charge_utc_date,hard_latest_dispatch_utc,prediction_cutoff_utc,state
   FROM clean.phase5_fids_allowed_query_v39 WHERE query_digest=$3`,[query4,plan4.acquisition.queryKey,H("8")]);
  // Reproduce production omission using a genuinely restricted disposable
  // PG login (not the migration superuser). It must reject before reservation.
  await pool.query("CREATE ROLE p5b_v0078_ci_source LOGIN NOSUPERUSER NOCREATEROLE NOCREATEDB NOBYPASSRLS PASSWORD 'disposable-ci-fixture'");
  await pool.query("GRANT USAGE ON SCHEMA clean TO p5b_v0078_ci_source");
  await pool.query("GRANT SELECT ON clean.phase5_fids_cycle_budget_v39,clean.phase5_fids_day_budget_v39,clean.phase5_fids_utc_charge_budget_v39,clean.phase5_fids_allowed_query_v39,clean.phase5_fids_physical_attempt_v39,clean.phase5_fids_original_binding_v39,clean.adb_phase6_calendar_day,clean.fids_query_response,clean.flight_population TO p5b_v0078_ci_source");
  await pool.query("GRANT INSERT ON clean.fids_query_response,clean.flight_population,clean.phase5_fids_original_binding_v39 TO p5b_v0078_ci_source");
  await pool.query("GRANT EXECUTE ON FUNCTION clean.reserve_phase5_fids_physical_get_v39(text,text,text,text,text,text) TO p5b_v0078_ci_source");
  const restricted=new Pool({connectionString:"postgresql://p5b_v0078_ci_source:disposable-ci-fixture@localhost:5432/v39_ci?sslmode=disable",max:2});
  try{
   expect((await restricted.query("SELECT current_user AS role,has_sequence_privilege(current_user,pg_get_serial_sequence('clean.flight_population','id'),'USAGE') AS seq")).rows[0]).toMatchObject({role:"p5b_v0078_ci_source",seq:false});
   await expect(runP5ScopedFidsSource(plan4,make(plan4,query4,restricted))).rejects.toThrow("SOURCE_PERSISTENCE_PRIVILEGES_NOT_READY_NO_RESERVATION");
   expect(fetches).toBe(3);
   expect((await pool.query("SELECT count(*)::int n FROM clean.phase5_fids_physical_attempt_v39")).rows[0].n).toBe(3);
   await pool.query("GRANT USAGE ON SEQUENCE clean.flight_population_id_seq TO p5b_v0078_ci_source");
   // Actual B0062 invoker trigger is another persistence dependency. Do not
   // grant direct membership fabrication rights. Harden only the exact trigger.
   await expect(runP5ScopedFidsSource(plan4,make(plan4,query4,restricted))).rejects.toThrow("SOURCE_PERSISTENCE_PRIVILEGES_NOT_READY_NO_RESERVATION");
   expect(fetches).toBe(3);
   await pool.query("ALTER FUNCTION clean.ensure_population_research_membership() SECURITY DEFINER");
   await pool.query("ALTER FUNCTION clean.ensure_population_research_membership() SET search_path TO pg_catalog, pg_temp");
   await pool.query("REVOKE EXECUTE ON FUNCTION clean.ensure_population_research_membership() FROM PUBLIC");
   expect((await restricted.query("SELECT has_table_privilege(current_user,'clean.population_research_membership','INSERT') ins,has_function_privilege(current_user,'clean.ensure_population_research_membership()','EXECUTE') exec")).rows[0]).toMatchObject({ins:false,exec:false});
   const fourth=await runP5ScopedFidsSource(plan4,make(plan4,query4,restricted));
   expect(fourth.status).toBe("SOURCE_ORIGINAL_BOUND_TIMELY_NOT_FLIGHT_PRE");
   expect(fetches).toBe(4);
  }finally{await restricted.end();}
  const rows=(await pool.query("SELECT p.canonical_flight_instance_id,p.codeshare_resolution_status FROM clean.flight_population p JOIN clean.phase5_fids_original_binding_v39 b USING(population_query_id) WHERE b.query_digest=$1",[query4])).rows;
  expect(rows).toHaveLength(3);
  expect((await pool.query("SELECT count(*)::int n FROM clean.population_research_membership m JOIN clean.flight_population p USING(population_member_id) JOIN clean.phase5_fids_original_binding_v39 b USING(population_query_id) WHERE b.query_digest=$1",[query4])).rows[0].n).toBe(3);
  expect(rows.every(x=>/^leg:p5v1:/.test(x.canonical_flight_instance_id)&&x.codeshare_resolution_status!=="phase5_legacy_observation_key_ambiguous")).toBe(true);
  expect((await pool.query("SELECT count(*)::int n FROM clean.phase5_fids_original_binding_v39")).rows[0].n).toBe(4);
  await expect(runP5ScopedFidsSource(plan4,make(plan4,query4))).rejects.toThrow("P5_PHYSICAL_QUERY_NOT_ACTIVE_OR_ALREADY_RESERVED");
  expect(fetches).toBe(4);
 });

});
