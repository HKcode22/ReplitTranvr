import {phase5UtcFixtureWindow as sameUtcDayWindow,readPhase5UtcFixtureWindow,PHASE5_FIXTURE_SETUP_TIMEOUT_MS} from "./helpers/phase5_utc_fixture_window_v39";
/**
 * Real disposable PG16 B0062+V0079+V0082+V0083 only.
 * All reviewed requests, prices, account rights and GH runs are synthetic.
 * Zero provider HTTP; a reservation consumes a conservative credit envelope,
 * NOT a received provider response or scientific Phase5/Phase6 GO.
 */
import {Pool,type PoolClient} from "pg";
import {createHash,randomUUID} from "node:crypto";
import {readFileSync} from "node:fs";
import {afterAll,beforeAll,describe,it,test,expect} from "vitest";
import {readP5BRestBudget,readP5BRestBudgetInSnapshot,readP5BHostedBudgetProjectionInSnapshot,HOSTED_BUDGET_PROJECTION_PATH,HOSTED_BUDGET_PROJECTION_READ_SQL} from "../scripts/v39_phase5b_budget_reconcile_owner.mjs";
import {HOSTED_BUDGET_CATALOG_SQL,HOSTED_BUDGET_ROLES,HOSTED_BUDGET_COLUMNS,projectP6HostedBudgetCatalog} from "../scripts/v39_phase6_nonpaid_source_day_github_runtime_v39.mjs";
import {readP6RestLedgerAccounting} from "../server/lib/disruption/phase6RollingRestSettlementReadback_v39.mjs";
import {readLockedP6OutcomeRetirementInventory} from "../scripts/v39_phase6_closed_epoch_retirement_v39.mjs";
import {buildP5PrelaunchSlotBudgetEnvelope} from "../server/lib/disruption/phase5PrelaunchUnknownAirportSlotBudgetEnvelope_v39.mjs";

const URL="postgresql://postgres:postgres@localhost:5432/neondb?sslmode=disable";
const enabled=process.env.V39_P5_V0083_NONFIDS_REAL_PG16==="1";
const suite=enabled?describe:describe.skip;
const liveGuard=process.env.V39_P5_PHYSICAL_REST_GUARD_DISPOSABLE_PG16==="1";
const guardSql="migrations/staged/V0104__phase5_physical_rest_live_authority_retention_guard_v39.sql";
const detachedContext=process.env.V39_P5_DETACHED_CONTEXT_DISPOSABLE_PG16==="1";
const detachedSql="migrations/staged/V0129__phase5_detached_post_context_reservation_v39.sql";

const SHA=(c:string)=>c.repeat(64);
const sha=(s:string)=>createHash("sha256").update(s).digest("hex");
const manifest=SHA("a"),cal=SHA("b"),conf=SHA("c"),rights=SHA("d");
const provider=SHA("e"),price=SHA("f"),categoryReview=SHA("1");
const run="12345678910",group="phase5_other_rest_ci_group";
const login="phase5_other_rest_ci_login";
const guestURL="postgresql://"+login+":ci-only@localhost:5432/neondb?sslmode=disable";
const specs=[
 ["FIDS_RETRY_UNIT_BUDGET",2,"2"],
 ["VALIDATION_UNIT_BUDGET",4,"4"],
 ["OUTCOME_REST_UNIT_BUDGET",3,"3"],
 ["HISTORY_BOOTSTRAP_UNIT_BUDGET",5,"5"],
 ["DIAGNOSTIC_UNIT_BUDGET",1,"6"],
] as const;
const categories=["FIDS_BASE_UNITS","FIDS_SPLIT_UNITS",
 ...specs.map(x=>x[0])];
const requestDigest=(cat:string,code:string)=>sha("V0083-CI-"+cat+"-"+code);
const retrySource=sha("V0083-CI-FIDS-PROSPECTIVE-SOURCE-ORIGINAL");
const token=(req:string,units:number)=>sha(
 manifest+"|"+req+"|"+run+"|"+units+"|"+rights+"|"+price
);
test("V0083 disposable PG fixture respects the actual 23:50 blackout and UTC rollover",async()=>{
 const safe=sameUtcDayWindow(Date.parse("2026-12-03T23:45:00.000Z"));
 expect(new Date(safe.latest).toISOString()).toBe("2026-12-03T23:49:59.000Z");expect(safe.waitUntil).toBeNull();
 for(const at of ["23:49:00.000","23:50:00.000","23:57:00.000"]){
  expect(sameUtcDayWindow(Date.parse("2026-12-03T"+at+"Z")).waitUntil).toBe(Date.parse("2026-12-04T00:00:01.000Z"));
 }
 let now=Date.parse("2026-12-03T23:57:00.000Z"),reads=0;const sleeps:number[]=[];
 const refreshed=await readPhase5UtcFixtureWindow(async()=>{reads++;return now;},async ms=>{sleeps.push(ms);now+=ms;});
 expect(refreshed.dayUtc).toBe("2026-12-04");expect(new Date(refreshed.latest).toISOString()).toBe("2026-12-04T00:15:01.000Z");
 expect(refreshed.earliest).toBe(Date.parse("2026-12-04T00:00:00.000Z"));
 expect(reads).toBe(2);expect(sleeps.every(ms=>ms>0&&ms<=30000)).toBe(true);
 await expect(readPhase5UtcFixtureWindow(async()=>Date.parse("2026-12-03T23:57:00.000Z"),async()=>{})).rejects.toThrow("CLOCK_NOT_ADVANCED");
});
suite("V0083 5 actual REST budget categories (real disposable PG16)",()=>{
 let admin:Pool,worker:Pool,runner:PoolClient|null=null;
 let dayUtc:string,dispatch:string,latest:string;
 const planned=new Map<string,number>(specs.map(([cat,n])=>[cat,n]));
 const reqs=new Map<string,string>();
 beforeAll(async()=>{
  if(process.env.GITHUB_ACTIONS!=="true"||!enabled||
     process.env.DATABASE_URL!==URL||
     process.env.AERODATABOX_API_KEY||
     process.env.V39_PHASE6_PROCESS_ARMED!=="0"||
     process.env.V39_PHASE6_OWNER_APPROVED!=="0")
   throw Error("REFUSED_NOT_DISPOSABLE_V0083_NONFIDS_CI");
  admin=new Pool({connectionString:URL,max:3});
  if(liveGuard)await admin.query(readFileSync(guardSql,"utf8"));
  if(detachedContext&&!liveGuard)throw Error("V0129_NEEDS_V0104");
  const window=await readPhase5UtcFixtureWindow(async()=>new Date((await admin.query("SELECT clock_timestamp() at")).rows[0].at).getTime()),now=window.now;
  dayUtc=window.dayUtc;
  dispatch=new Date(window.earliest).toISOString();
  latest=new Date(window.latest).toISOString();
  if(latest.slice(0,10)!==dayUtc||Date.parse(latest)-now<=60000)
   throw Error("REFUSED_CI_UTC_MIDNIGHT_WINDOW_NEEDS_FRESH_DATE");
  await admin.query(
   "INSERT INTO clean.adb_phase6_authorization "+
   "(authorization_id,manifest_sha256,calendar_hash,config_hash,code_sha,"+
   "schema_version,phase6_start_date,alert_cap_per_parent_day,"+
   "unsettled_burst_margin_credits,protected_alert_floor,enabled,"+
   "predecessor_evidence_ids) VALUES "+
   "('CI-V0083',$1,$2,$3,$4,'v39',$5::date,1900,10,1000,true,"+
   "'[\"synthetic-v0083-no-provider\"]'::jsonb)",
   [manifest,cal,conf,"f".repeat(40),dayUtc]
  );
  if(detachedContext){
   const install=readFileSync(detachedSql,"utf8");
   const name="clean.reserve_phase5_detached_post_once_v39(text,text,text,text,text,text,text,text,timestamptz,timestamptz)";
   const c=await admin.connect();
   const authoritySql="SELECT to_jsonb(a) AS row FROM clean.adb_phase6_authorization a ORDER BY authorization_id";
   try{
    const before=(await c.query(authoritySql)).rows;
    expect(before).toHaveLength(1);expect(before[0].row.enabled).toBe(true);
    // Test a real unexpected default EXECUTE grant. CREATE FUNCTION and
    // PUBLIC revocation must roll back together; never repair a foreign ACL
    // by silently changing it in a production migration.
    await c.query("CREATE ROLE phase5_v0129_ci_unexpected_grantee NOLOGIN");
    await c.query("ALTER DEFAULT PRIVILEGES IN SCHEMA clean GRANT EXECUTE ON FUNCTIONS TO phase5_v0129_ci_unexpected_grantee");
    try{
     await expect(c.query(install)).rejects.toThrow("P5_DETACHED_POST_STAGE_UNEXPECTED_EXECUTE_GRANT");
     await c.query("ROLLBACK");
     expect((await c.query("SELECT to_regprocedure($1)::text AS present",[name])).rows[0].present).toBeNull();
     expect((await c.query(authoritySql)).rows).toEqual(before);
    }finally{
     await c.query("ROLLBACK");
     await c.query("ALTER DEFAULT PRIVILEGES IN SCHEMA clean REVOKE EXECUTE ON FUNCTIONS FROM phase5_v0129_ci_unexpected_grantee");
     await c.query("DROP ROLE phase5_v0129_ci_unexpected_grantee");
    }
    // Same real migration succeeds under the single existing active
    // fixture authority with exact unchanged row and owner-only ACL.
    await c.query(install);
    expect((await c.query(authoritySql)).rows).toEqual(before);
    const actual=await c.query("SELECT p.prosecdef AS definer,NOT EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.privilege_type='EXECUTE' AND a.grantee<>p.proowner) AS owner_only FROM pg_proc p WHERE p.oid=to_regprocedure($1)",[name]);
    expect(actual.rows).toEqual([{definer:true,owner_only:true}]);
   }finally{await c.query("ROLLBACK").catch(()=>{});c.release();}
  }
  await admin.query(
   "INSERT INTO clean.phase5_fids_cycle_budget_v39 "+
   "(manifest_sha256,cycle_api_ceiling,other_category_reserved_units,"+
   "protected_api_floor_units) VALUES ($1,50000,15,100)",[manifest]);
  await admin.query(
   "INSERT INTO clean.phase5_fids_utc_charge_budget_v39 "+
   "(manifest_sha256,charge_day_utc,daily_api_ceiling,daily_other_reserved_units)"+
   " VALUES ($1,$2::date,1900,15)",[manifest,dayUtc]);
  await admin.query(
   "INSERT INTO clean.phase5_fids_seven_rest_release_v39 "+
   "(manifest_sha256,reviewed_source_request_grid_sha256,"+
   "reviewed_provider_range_sha256,verified_provider_max_range_minutes,"+
   "reviewed_category_budget_sha256) VALUES ($1,$2,$3,240,$4)",
   [manifest,SHA("7"),SHA("8"),categoryReview]
  );
  for(const cat of categories){
   const units=cat==="FIDS_BASE_UNITS"?2:planned.get(cat)??0;
   await admin.query(
    "INSERT INTO clean.phase5_fids_cycle_rest_category_cap_v39 "+
    "(manifest_sha256,category,ceiling_units) VALUES ($1,$2,$3)",
    [manifest,cat,units]
   );
   await admin.query(
    "INSERT INTO clean.phase5_fids_utc_rest_category_budget_v39 "+
    "(manifest_sha256,charge_day_utc,category,planned_units) "+
    "VALUES ($1,$2::date,$3,$4)",[manifest,dayUtc,cat,units]
   );
  }
  // A retry must refer to an exact original FIDS query. This CI source
  // query has NO physical attempt, proving a caller cannot bill a generic
  // retry as if a genuine failed source attempt had occurred.
  await admin.query(
   "INSERT INTO clean.phase5_fids_day_budget_v39 "+
   "(manifest_sha256,run_day_index,budget_day_utc,calendar_hash,"+
   "config_hash,frame_hash,early_draw_sha256,daily_api_ceiling,"+
   "daily_other_reserved_units) "+
   "VALUES ($1,1,$2::date,$3,$4,$5,$6,1900,15)",
   [manifest,dayUtc,cal,conf,SHA("9"),SHA("3")]
  );
  const serviceStart=new Date(now+2*3600000).toISOString();
  const serviceEnd=new Date(now+3*3600000).toISOString();
  const cutoff=new Date(now+3600000).toISOString();
  await admin.query(
   "INSERT INTO clean.phase5_fids_allowed_query_v39 "+
   "(query_digest,manifest_sha256,run_day_index,query_key,slot_id,horizon,"+
   "airport_icao,early_draw_sha256,reviewed_release_sha256,"+
   "rights_review_sha256,provider_contract_sha256,github_run_id,"+
   "service_window_start_utc,service_window_end_utc,from_local,to_local,"+
   "airport_iana_timezone,provider_api_version,fids_protocol_version,"+
   "planned_dispatch_utc,planned_charge_utc_date,hard_latest_dispatch_utc,"+
   "prediction_cutoff_utc,state) "+
   "VALUES ($1,$2,1,'V0083_CI_RETRY_SOURCE','HUB','T-90m','WSSS',"+
   "$3,$4,$5,$6,$7,$8,$9,'2026-11-08T08:00',"+
   "'2026-11-08T09:00','Asia/Singapore','1.15.4','v39',$10,"+
   "$11::date,$12,$13,'ACTIVE')",
   [retrySource,manifest,SHA("3"),SHA("4"),rights,provider,run,
    serviceStart,serviceEnd,dispatch,dayUtc,latest,cutoff]
  );
  await admin.query(
   "INSERT INTO clean.phase5_fids_exact_query_partition_v39 "+
   "(query_digest,manifest_sha256,segment_index,partition_index,"+
   "window_shape,rest_category,reviewed_provider_range_sha256) "+
   "VALUES ($1,$2,1,1,'4h','FIDS_BASE_UNITS',$3)",
   [retrySource,manifest,SHA("8")]
  );
  for(const [cat,units,code] of specs){
   const req=requestDigest(cat,code);reqs.set(cat,req);
   await admin.query(
    "INSERT INTO clean.phase5_other_rest_reviewed_call_v39 "+
    "(request_sha256,manifest_sha256,rest_category,source_query_digest,"+
    "planned_charge_day_utc,earliest_dispatch_utc,hard_latest_dispatch_utc,github_run_id,"+
    "rights_review_sha256,provider_price_sha256,"+
    "reviewed_request_context_sha256,reviewed_category_budget_sha256,"+
    "api_units_per_get) "+
    "VALUES ($1,$2,$3,$4,$5::date,$6::timestamptz,$7::timestamptz,"+
    "$8,$9,$10,$11,$12,$13)",
    [req,manifest,cat,cat==="FIDS_RETRY_UNIT_BUDGET"?retrySource:null,
     dayUtc,dispatch,latest,run,
     rights,price,SHA(code),categoryReview,units]
   );
  }
  const duplicateValidation=requestDigest("VALIDATION_UNIT_BUDGET","x");
  reqs.set("OVERFUNDED_VALIDATION",duplicateValidation);
  await admin.query(
   "INSERT INTO clean.phase5_other_rest_reviewed_call_v39 "+
   "(request_sha256,manifest_sha256,rest_category,planned_charge_day_utc,"+
   "earliest_dispatch_utc,hard_latest_dispatch_utc,github_run_id,"+
   "rights_review_sha256,provider_price_sha256,"+
   "reviewed_request_context_sha256,reviewed_category_budget_sha256,"+
   "api_units_per_get) "+
   "VALUES ($1,$2,'VALIDATION_UNIT_BUDGET',$3::date,$4,$5,$6,$7,$8,$9,$10,4)",
   [duplicateValidation,manifest,dayUtc,dispatch,latest,run,rights,
    price,SHA("0"),categoryReview]
  );
  await admin.query("CREATE ROLE "+group+" NOLOGIN NOSUPERUSER NOINHERIT");
  await admin.query("CREATE ROLE "+login+" LOGIN PASSWORD 'ci-only' "+
    "NOSUPERUSER NOCREATEROLE NOCREATEDB NOINHERIT");
  await admin.query("GRANT "+group+" TO "+login+
    " WITH SET TRUE,INHERIT FALSE,ADMIN FALSE");
  // LOGIN can resolve function/table names for an explicit negative test,
  // but has neither EXECUTE nor table rights until SET-only NOLOGIN role.
  await admin.query("GRANT USAGE ON SCHEMA clean TO "+login);
  await admin.query("GRANT USAGE ON SCHEMA clean TO "+group);
  await admin.query(
   "GRANT EXECUTE ON FUNCTION clean.reserve_phase5_other_rest_once_v39"+
   "(text,text,text,text,text,text) TO "+group);
  worker=new Pool({connectionString:guestURL,max:1});
 },PHASE5_FIXTURE_SETUP_TIMEOUT_MS);
 afterAll(async()=>{
  if(runner)runner.release();
  if(worker)await worker.end();
  if(admin)await admin.end();
 });
 async function read(){
  const attempts=(await admin.query(
   "SELECT COUNT(*)::int n FROM clean.phase5_other_rest_physical_reservation_v39"
  )).rows[0].n;
  const rows=(await admin.query(
   "SELECT category,physically_reserved_units n,planned_units p "+
   "FROM clean.phase5_fids_utc_rest_category_budget_v39 ORDER BY category"
  )).rows;
  const cycle=(await admin.query(
   "SELECT physically_reserved_units n,other_category_reserved_units other "+
   "FROM clean.phase5_fids_cycle_budget_v39"
  )).rows[0];
  return {attempts,rows,cycle};
 }
 async function reserve(cat:string,units:number){
  const q=reqs.get(cat)!;
  if(!runner)throw Error("CI_SET_ROLE_DEDICATED_SESSION_MISSING");
  return runner.query(
   "SELECT clean.reserve_phase5_other_rest_once_v39($1,$2,$3,$4,$5,$6) result",
   [manifest,q,run,rights,price,token(q,units)]
  );
 }
 it("S009 reads exact real catalog columns with column-only grants on disposable PostgreSQL 16",async()=>{
  // Suite beforeAll already requires exact local disposable PG16 and no provider.
  // Test DDL is transaction-local fixture setup; rollback leaves other tests intact.
  const c=await admin.connect(),role=HOSTED_BUDGET_ROLES[0];
  let began=false;
  try{
   await c.query("BEGIN");began=true;
   const identity=await c.query("SELECT current_database() db,current_setting('server_version_num')::int ver,current_user actor");
   expect(identity.rows[0].db).toBe("neondb");
   expect(identity.rows[0].actor).toBe("postgres");
   expect(identity.rows[0].ver).toBeGreaterThanOrEqual(160000);
   expect(identity.rows[0].ver).toBeLessThan(170000);
   const existing=await c.query("SELECT count(*)::int n FROM pg_roles WHERE rolname=$1",[role]);
   expect(existing.rows[0].n).toBe(0);
   await c.query("CREATE ROLE "+role+" NOLOGIN NOSUPERUSER NOCREATEROLE NOCREATEDB NOINHERIT NOREPLICATION NOBYPASSRLS");
   await c.query("GRANT USAGE ON SCHEMA clean TO "+role);
   const tables=new Map<string,string[]>();
   for(const row of HOSTED_BUDGET_COLUMNS){
    expect(row.relation).toMatch(/^clean\.[a-z0-9_]+$/);expect(row.column_name).toMatch(/^[a-z0-9_]+$/);
    tables.set(row.relation,[...(tables.get(row.relation)??[]),row.column_name]);
   }
   for(const [rel,cols] of tables)await c.query("GRANT SELECT ("+cols.join(",")+") ON "+rel+" TO "+role);
   // Execute the real production catalog SQL with the restricted effective role.
   // The separate live runtime performs its own exact login/reader clock check.
   await c.query("SET LOCAL ROLE "+role);
   const read=async()=>projectP6HostedBudgetCatalog((await c.query(HOSTED_BUDGET_CATALOG_SQL,
    [HOSTED_BUDGET_ROLES,JSON.stringify(HOSTED_BUDGET_COLUMNS)])).rows);
   const first=await read(),p=first.roles.find(x=>x.role===role)!;
   expect(first.requiredColumns).toBe(34);expect(first.requiredBudgetTables).toBe(9);
   expect(p.readableColumns).toBe(34);expect(p.writableBudgetTableCount).toBe(0);
   expect(first.actualLedgerReadVerified).toBe(false);expect(first.phase6PaidGo).toBe(false);
   const acl=await c.query("SELECT has_table_privilege(current_user,'clean.adb_phase6_authorization','SELECT') whole,has_column_privilege(current_user,'clean.adb_phase6_authorization','enabled','SELECT') col");
   expect(acl.rows[0]).toEqual({whole:false,col:true});
   // Exact ledger SQL works with these column grants, without table SELECT.
   // Fixture transaction is writable solely to stage and roll back test DDL;
   // production caller verifies and owns a separate READ ONLY transaction.
   const dbStart=new Date((await c.query("SELECT clock_timestamp() at")).rows[0].at).getTime();
   const shared=await readP5BRestBudgetInSnapshot(c,dbStart,{manifest,calendar:cal,caps:[2,0,2,4,3,5,1],chargeDays:1,totalUnits:17,peakDailyUnits:17});
   expect(shared).toMatchObject({status:"REST_LEDGER_RECONCILED_NOT_BILLING_OR_PAID_GO",plannedUnits:17,irreversibleReservedUnits:0,mismatchCount:0,phase6PaidGo:false});
   await c.query("RESET ROLE");
   await c.query("REVOKE SELECT (enabled) ON clean.adb_phase6_authorization FROM "+role);
   await c.query("GRANT UPDATE (enabled) ON clean.adb_phase6_authorization TO "+role);
   await c.query("SET LOCAL ROLE "+role);
   const changed=(await read()).roles.find(x=>x.role===role)!;
   expect(changed.readableColumns).toBe(33);
   expect(changed.missingRequiredColumns).toEqual(["clean.adb_phase6_authorization.enabled"]);
   expect(changed.writableBudgetTableCount).toBe(1);
   expect(changed.metadataOnlyReadCandidate).toBe(false);
   await c.query("ROLLBACK");began=false;
  }finally{
   if(began)await c.query("ROLLBACK").catch(()=>{});
   c.release(true);
  }
 });
 it("default LOGIN cannot call SECURITY DEFINER, no table raw access",async()=>{
  const q=reqs.get("VALIDATION_UNIT_BUDGET")!;
  await expect(worker.query(
   "SELECT clean.reserve_phase5_other_rest_once_v39($1,$2,$3,$4,$5,$6)",
   [manifest,q,run,rights,price,token(q,4)]
  )).rejects.toThrow(/permission denied|reserve_phase5_other_rest_once/);
  const acl=(await worker.query(
   "SELECT has_function_privilege(current_user,"+
   "'clean.reserve_phase5_other_rest_once_v39(text,text,text,text,text,text)',"+
   "'EXECUTE') x,"+
   "has_table_privilege(current_user,"+
   "'clean.phase5_fids_utc_rest_category_budget_v39','UPDATE') y"
  )).rows[0];
  expect(acl.x).toBe(false);expect(acl.y).toBe(false);
  expect(q).toHaveLength(64);
  // SET ROLE is session-scoped, not a persistent Pool setting.
  runner=await worker.connect();
  await runner.query("SET ROLE "+group);
  const role=(await runner.query(
   "SELECT current_user current_role,session_user login"
  )).rows[0];
  expect(role.current_role).toBe(group);expect(role.login).toBe(login);
  expect((await read()).attempts).toBe(0);
 });
 (detachedContext?it:it.skip)("V0129 binds immutable reviewed context and same two-unit V0083 token without granting live permissions",async()=>{
  const c=await admin.connect(),name="clean.reserve_phase5_detached_post_once_v39(text,text,text,text,text,text,text,text,timestamptz,timestamptz)";
  const req=requestDigest("OUTCOME_REST_UNIT_BUDGET","detached"),context=sha("synthetic-detached-reviewed-context"),before=await read();
  const base=[manifest,req,run,rights,price,token(req,2),context,categoryReview,dispatch,latest];
  const reserveDetached=(args:unknown[])=>c.query("SELECT clean.reserve_phase5_detached_post_once_v39($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) result",args);
  try{
   await c.query("BEGIN");
   const acl=await c.query("SELECT has_function_privilege($1,$2,'EXECUTE') group_exec,has_function_privilege($3,$2,'EXECUTE') login_exec",[group,name,login]);
   expect(acl.rows[0]).toEqual({group_exec:false,login_exec:false});
   await c.query("GRANT EXECUTE ON FUNCTION "+name+" TO "+group);
   await c.query("INSERT INTO clean.phase5_other_rest_reviewed_call_v39(request_sha256,manifest_sha256,rest_category,planned_charge_day_utc,earliest_dispatch_utc,hard_latest_dispatch_utc,github_run_id,rights_review_sha256,provider_price_sha256,reviewed_request_context_sha256,reviewed_category_budget_sha256,api_units_per_get) VALUES($1,$2,'OUTCOME_REST_UNIT_BUDGET',$3,$4,$5,$6,$7,$8,$9,$10,2)",[req,manifest,dayUtc,dispatch,latest,run,rights,price,context,categoryReview]);
   // W067: exact actual PG16 ledger fingerprints, no provider or live DB.
   // The existing closure path obtains these under its consumer-table locks.
   const closurePlan={manifestSha256:manifest,accessNotAfterUtc:dispatch};
   const readCensus=async()=>{
    const counts=(await c.query("SELECT (SELECT count(*)::int FROM clean.phase5_other_rest_reviewed_call_v39 WHERE manifest_sha256=$1 AND rest_category='OUTCOME_REST_UNIT_BUDGET' AND hard_latest_dispatch_utc>$2::timestamptz) AS windows,(SELECT count(*)::int FROM clean.phase5_other_rest_physical_reservation_v39 WHERE manifest_sha256=$1 AND rest_category='OUTCOME_REST_UNIT_BUDGET') AS reservations",[manifest,dispatch])).rows[0];
    return {studyOutcomeWindowsAfterClosure:counts.windows,studyOutcomeReservations:counts.reservations};
   };
   const initialCensus=await readCensus(),initialLedger=await readLockedP6OutcomeRetirementInventory(c,closurePlan,initialCensus);
   expect(initialLedger.every((x:any)=>!x.reserved&&x.afterClosure)).toBe(true);
   expect(initialLedger.length).toBeGreaterThanOrEqual(1);
   await c.query("SET LOCAL TIME ZONE 'Pacific/Auckland'");
   expect(await readLockedP6OutcomeRetirementInventory(c,closurePlan,initialCensus)).toEqual(initialLedger);
   await c.query("SET LOCAL TIME ZONE 'UTC'");
   await c.query("SET LOCAL ROLE "+group);
   const reject=async(args:unknown[],message:string)=>{
    await c.query("SAVEPOINT ci_refusal");
    try{await expect(reserveDetached(args)).rejects.toThrow(message);}
    finally{await c.query("ROLLBACK TO SAVEPOINT ci_refusal");await c.query("RELEASE SAVEPOINT ci_refusal");}
   };
   for(const [index,value] of [[6,SHA("0")],[7,SHA("0")],[8,new Date(Date.parse(dispatch)+1000).toISOString()],[3,SHA("0")],[4,SHA("0")]] as const){
    const changed=[...base];changed[index]=value;
    await reject(changed,"P5_DETACHED_POST_REVIEWED_CALL_CONTEXT_MISMATCH");
   }
   const nonOutcome=reqs.get("VALIDATION_UNIT_BUDGET")!;
   await reject([manifest,nonOutcome,run,rights,price,token(nonOutcome,4),SHA("4"),categoryReview,dispatch,latest],"P5_DETACHED_POST_REVIEWED_CALL_CONTEXT_MISMATCH");
   const r=await reserveDetached(base);expect(r.rows[0].result).toBeInstanceOf(Date);
   await reject(base,"DUPLICATE_PHYSICAL_GET_NEVER_RETRY");
   await c.query("RESET ROLE");
   const res=await c.query("SELECT approved_api_units,request_sha256,reservation_sha256 FROM clean.phase5_other_rest_physical_reservation_v39 WHERE request_sha256=$1",[req]);
   expect(res.rows).toEqual([{approved_api_units:2,request_sha256:req,reservation_sha256:token(req,2)}]);
   const actualCensus=await readCensus(),actualLedger=await readLockedP6OutcomeRetirementInventory(c,closurePlan,actualCensus);
   expect(actualCensus.studyOutcomeReservations).toBe(initialCensus.studyOutcomeReservations+1);
   expect(actualLedger.length).toBe(initialLedger.length);
   expect(actualLedger.filter((x:any)=>x.reserved)).toHaveLength(1);
   expect(actualLedger.filter((x:any)=>!initialLedger.some((y:any)=>y.ledgerRowSha256===x.ledgerRowSha256))).toHaveLength(1);
   expect(initialLedger.filter((x:any)=>!actualLedger.some((y:any)=>y.ledgerRowSha256===x.ledgerRowSha256))).toHaveLength(1);
   await expect(readLockedP6OutcomeRetirementInventory(c,closurePlan,initialCensus)).rejects.toThrow("OUTCOME_LEDGER_DRIFT");
   const used=await c.query("SELECT physically_reserved_units n FROM clean.phase5_fids_utc_rest_category_budget_v39 WHERE manifest_sha256=$1 AND category='OUTCOME_REST_UNIT_BUDGET'",[manifest]);
   expect(used.rows[0].n).toBe(2);
  }finally{await c.query("ROLLBACK").catch(()=>{});c.release();}
  expect(await read()).toEqual(before);
  const after=await admin.query("SELECT has_function_privilege($1,$2,'EXECUTE') x",[group,name]);expect(after.rows[0].x).toBe(false);
 });
 it("rejects changed price, rights, signed reservation or synthetic unknown GET",async()=>{
  const q=reqs.get("VALIDATION_UNIT_BUDGET")!;
  await expect(runner!.query(
   "SELECT clean.reserve_phase5_other_rest_once_v39($1,$2,$3,$4,$5,$6)",
   [manifest,q,run,rights,SHA("0"),token(q,4)]
  )).rejects.toThrow("REVIEWED_GITHUB_RIGHTS_OR_PRICE_MISMATCH");
  await expect(runner!.query(
   "SELECT clean.reserve_phase5_other_rest_once_v39($1,$2,$3,$4,$5,$6)",
   [manifest,q,run,SHA("0"),price,token(q,4)]
  )).rejects.toThrow("REVIEWED_GITHUB_RIGHTS_OR_PRICE_MISMATCH");
  await expect(reserve("VALIDATION_UNIT_BUDGET",2))
   .rejects.toThrow("RESERVATION_DIGEST_NOT_REVIEWED");
  await expect(runner!.query(
   "SELECT clean.reserve_phase5_other_rest_once_v39($1,$2,$3,$4,$5,$6)",
   [manifest,SHA("0"),run,rights,price,SHA("0")]
  )).rejects.toThrow("REVIEWED_OTHER_REST_GET_MISSING");
  expect((await read()).attempts).toBe(0);
 });
 it("refuses FIDS retry without a real first committed source GET attempt",async()=>{
  await expect(reserve("FIDS_RETRY_UNIT_BUDGET",2))
   .rejects.toThrow(
    "FIDS_RETRY_WITHOUT_UNRESOLVED_ORIGINAL_SOURCE_ATTEMPT");
  expect((await read()).attempts).toBe(0);
 });
 it("rolls back actual reservation if category UPDATE fails after INSERT",async()=>{
  await admin.query(`CREATE FUNCTION clean.ci_v0083_fail_after_charge() RETURNS trigger
   LANGUAGE plpgsql AS $$
   BEGIN IF NEW.category='VALIDATION_UNIT_BUDGET'
     THEN RAISE EXCEPTION 'CI_EXPECTED_V0083_POST_RESERVATION_ROLLBACK';
   END IF; RETURN NEW; END $$`);
  await admin.query(`CREATE TRIGGER ci_v0083_injected_after_update
   AFTER UPDATE ON clean.phase5_fids_utc_rest_category_budget_v39
   FOR EACH ROW EXECUTE FUNCTION clean.ci_v0083_fail_after_charge()`);
  try{
   await expect(reserve("VALIDATION_UNIT_BUDGET",4)).rejects.toThrow(
    "CI_EXPECTED_V0083_POST_RESERVATION_ROLLBACK");
   const s=await read();
   expect(s.attempts).toBe(0);
   expect(s.rows.every((r:any)=>r.n===0)).toBe(true);
  }finally{
   await admin.query(
    "DROP TRIGGER ci_v0083_injected_after_update ON "+
    "clean.phase5_fids_utc_rest_category_budget_v39");
   await admin.query("DROP FUNCTION clean.ci_v0083_fail_after_charge()");
  }
 });
 (liveGuard?it:it.skip)("F015/W067/H067 UV020 actual 55 hard-due count: V0104 holds through partial cleanup and releases only after due-only independent readback",async()=>{
  const before=await read();
  const acl=(await runner!.query("SELECT has_function_privilege(current_user,'clean.phase5_physical_rest_live_guard_v39()','EXECUTE') exec,has_table_privilege(current_user,'clean.adb_incident_stop','SELECT') incident_read,has_table_privilege(current_user,'clean.fids_query_response','SELECT') raw_read")).rows[0];
  expect(acl).toEqual({exec:false,incident_read:false,raw_read:false});
  const stop=(await admin.query("INSERT INTO clean.adb_incident_stop(cause,occurred_at_utc,detail,resolved) VALUES('deletion',clock_timestamp(),'{\"synthetic\":true}'::jsonb,false) RETURNING id")).rows[0].id;
  await expect(reserve("OUTCOME_REST_UNIT_BUDGET",3)).rejects.toThrow("P5_PHYSICAL_REST_DELETION_STOP_UNRESOLVED");
  expect(await read()).toEqual(before);
  await admin.query("UPDATE clean.adb_incident_stop SET resolved=true WHERE id=$1",[stop]);
  // Dec14 UV020 database census: 55 hard-overdue live payloads globally
  // blocked physical admission. Use the real V0104 trigger + V0103 sweeper,
  // not just a mock diagnostic. All rows and requests below are synthetic.
  const ids=Array.from({length:55},()=>randomUUID()),fresh=randomUUID();
  await admin.query(`WITH a AS (
    SELECT x.id,clock_timestamp()-CASE WHEN x.id=$2::uuid THEN interval '2 hours'
     ELSE interval '25 hours'+x.ordinality*interval '1 minute' END t
    FROM unnest($1::uuid[]) WITH ORDINALITY x(id,ordinality))
    INSERT INTO clean.fids_query_response(population_query_id,source_airport_icao,
     query_direction,service_window_start_utc,service_window_end_utc,from_local,to_local,
     airport_iana_timezone,fids_retrieval_utc,raw_persisted_at_utc,available_at,
     response_hash,raw_payload,provider_api_version,fids_protocol_version,openapi_sha256)
    SELECT a.id,'WSSS','Departure',a.t+interval '30 hours',a.t+interval '34 hours',
      to_char((a.t+interval '30 hours') AT TIME ZONE 'Asia/Singapore','YYYY-MM-DD"T"HH24:MI'),
      to_char((a.t+interval '34 hours') AT TIME ZONE 'Asia/Singapore','YYYY-MM-DD"T"HH24:MI'),
      'Asia/Singapore',a.t,a.t,a.t,
      encode(sha256(convert_to(a.id::text,'UTF8')),'hex'),'{"synthetic":true}'::jsonb,'ci','ci',$3 FROM a`,[[...ids,fresh],fresh,provider]);
  const status=async()=> (await admin.query("SELECT clean.phase5_primary_fids_expiry_status_v39() r")).rows[0].r;
  expect(await status()).toMatchObject({hardDueOriginals:55,eligibleOriginals:55});
  // Each refusal rolls back every ledger/budget change. A partial cleanup
  // is not full clearance and cannot bypass the remaining global hold.
  await expect(reserve("OUTCOME_REST_UNIT_BUDGET",3)).rejects.toThrow("P5_PHYSICAL_REST_PRIMARY_FIDS_HARD_DUE_OR_INVALID");
  expect(await read()).toEqual(before);
  const first=(await admin.query("SELECT clean.phase5_primary_fids_expiry_sweep_v39(32) r")).rows[0].r;
  expect(first).toMatchObject({originalsCleared:32,remainingHardDueAtCutoff:23,providerCalls:0});
  expect(await status()).toMatchObject({hardDueOriginals:23,eligibleOriginals:23});
  await expect(reserve("OUTCOME_REST_UNIT_BUDGET",3)).rejects.toThrow("P5_PHYSICAL_REST_PRIMARY_FIDS_HARD_DUE_OR_INVALID");
  expect(await read()).toEqual(before);
  const second=(await admin.query("SELECT clean.phase5_primary_fids_expiry_sweep_v39(32) r")).rows[0].r;
  expect(second).toMatchObject({originalsCleared:23,remainingHardDueAtCutoff:0,providerCalls:0});
  expect(await status()).toMatchObject({hardDueOriginals:0,eligibleOriginals:0});
  // Read back committed receipts on a separately checked-out transaction.
  const readback=await admin.connect();
  try{
   await readback.query("BEGIN READ ONLY");
   for(const batch of [first,second]){
    const receipt=(await readback.query("SELECT clean.phase5_primary_fids_expiry_receipt_v39($1) r",[batch.runId])).rows[0].r;
    expect(receipt).toMatchObject({originalsCleared:batch.originalsCleared,nonemptyPrimaryReceiptVerified:true,databaseWrites:0});
   }
   const actual=(await readback.query("SELECT count(*)::int n FROM clean.fids_query_response WHERE population_query_id=ANY($1::uuid[]) AND raw_payload IS NULL AND raw_expired_at_utc IS NOT NULL",[ids])).rows[0].n;
   expect(actual).toBe(55);
   expect((await readback.query("SELECT raw_payload IS NOT NULL live FROM clean.fids_query_response WHERE population_query_id=$1",[fresh])).rows[0].live).toBe(true);
  }finally{await readback.query("ROLLBACK");readback.release();}
  expect(await read()).toEqual(before);
  // The following pre-existing positive real reservation test must still
  // succeed for all four categories with unchanged signed budget/roles.

 });
 it("atomically reserves the four non-retry REST categories independently",async()=>{
  for(const [cat,cost] of specs.filter(([c])=>
    c!=="FIDS_RETRY_UNIT_BUDGET")){
   const x=await reserve(cat,cost);
   expect(x.rowCount).toBe(1);
   expect(x.rows[0].result).toBeInstanceOf(Date);
  }
  const s=await read();
  expect(s.attempts).toBe(4);
  expect(s.cycle).toEqual({n:0,other:15});
  expect(s.rows.filter((r:any)=>sourceCats.has(r.category))
   .every((r:any)=>r.n===0)).toBe(true);
  expect(s.rows.filter((r:any)=>
   !sourceCats.has(r.category)&&r.category!=="FIDS_RETRY_UNIT_BUDGET")
   .every((r:any)=>r.n===r.p)).toBe(true);
  expect(s.rows.find((r:any)=>
    r.category==="FIDS_RETRY_UNIT_BUDGET").n).toBe(0);
 });
 it("rejects replay and cannot spend a second VALIDATION GET beyond frozen category",async()=>{
  await expect(reserve("VALIDATION_UNIT_BUDGET",4))
   .rejects.toThrow("DUPLICATE_PHYSICAL_GET_NEVER_RETRY");
  await expect(reserve("OVERFUNDED_VALIDATION",4))
   .rejects.toThrow("OTHER_CATEGORY_CAP_EXHAUSTED");
  const s=await read();expect(s.attempts).toBe(4);
  const privilege=(await runner!.query(
   "SELECT has_table_privilege(current_user,"+
   "'clean.phase5_fids_utc_rest_category_budget_v39','UPDATE') u,"+
   "has_table_privilege(current_user,"+
   "'clean.phase5_other_rest_physical_reservation_v39','INSERT') i"
  )).rows[0];expect(privilege).toEqual({u:false,i:false});
 });
 it("rejects post-hoc OTHER-category UPDATE, preserves FIDS source +2 branch",async()=>{
  await expect(admin.query(
   "UPDATE clean.phase5_fids_utc_rest_category_budget_v39 "+
   "SET physically_reserved_units=0 "+
   "WHERE category='VALIDATION_UNIT_BUDGET'"
  )).rejects.toThrow("SAME_TRANSACTION_ONE_SHOT_PROOF");
  await expect(admin.query(
   "UPDATE clean.phase5_fids_utc_rest_category_budget_v39 "+
   "SET planned_units=3 WHERE category='FIDS_BASE_UNITS'"
  )).rejects.toThrow("IMMUTABLE");
  // Exact +2 BASE branch remains permitted inside the SOURCE physical
  // reservation transaction; this synthetically tests only its category
  // immutability branch, rolling back before recording any real GET.
  const client=await admin.connect();
  try{
   await client.query("BEGIN");
   await client.query(
    "UPDATE clean.phase5_fids_utc_rest_category_budget_v39 "+
    "SET physically_reserved_units=physically_reserved_units+2 "+
    "WHERE category='FIDS_BASE_UNITS'"
   );
   const n=(await client.query(
    "SELECT physically_reserved_units n FROM "+
    "clean.phase5_fids_utc_rest_category_budget_v39 "+
    "WHERE category='FIDS_BASE_UNITS'"
   )).rows[0].n;
   expect(n).toBe(2);
  }finally{
   await client.query("ROLLBACK");client.release();
  }
  expect((await read()).attempts).toBe(4);
 });
 it("independently reads actual ledger reservations and per-category counters without certifying absent POST original or bills",async()=>{
  const c=await admin.connect();
  try{
   const out=await readP6RestLedgerAccounting({manifestSha256:manifest,epochUtc:dispatch,chainDeadlineUtc:latest,
    paidCapableChildRuns:[{parentRunId:12345678911,runId:Number(run),lane:"POST"},{parentRunId:12345678911,runId:12345678912,lane:"SOURCE"}]},c,{expectedActor:"postgres"});
   expect(out.readOnlyRepeatableRead).toBe(true);
   expect(out.knownChildReservedUnits).toBe(13);
   expect(out.children[0].reservationCount).toBe(4);
   expect(out.children[0].disposition).toBe("MULTIPLE_OR_WRONG_RESERVATION_SCOPE");
   expect(out.children[1].disposition).toBe("NO_RESERVATION_ROW_FOUND_NOT_BILL_PROOF");
   expect(out.manifestCategoryAccounting.completeAndConsistent).toBe(true);
   expect(out.manifestCategoryAccounting.ledgerUnits).toBe(13);
   const expected={manifest,calendar:cal,caps:[2,0,2,4,3,5,1],chargeDays:1,totalUnits:17,peakDailyUnits:17};
   const whole=await readP5BRestBudget(c,expected,"postgres");
   expect(whole).toMatchObject({status:"REST_LEDGER_RECONCILED_NOT_BILLING_OR_PAID_GO",plannedUnits:17,
    irreversibleReservedUnits:13,fidsReservedUnits:0,otherReservedUnits:13,mismatchCount:0,phase6PaidGo:false});
   await expect(readP5BRestBudget(c,{...expected,caps:[2,0,2,4,4,5,1]},"postgres")).rejects.toThrow("FROZEN_CAP_DRIFT");
   expect(out.actualProviderBilledUnitsVerified).toBe(false);
   expect(out.permitClose).toBe(false);
   const separate=await readP6RestLedgerAccounting({manifestSha256:manifest,epochUtc:dispatch,chainDeadlineUtc:latest,paidCapableChildRuns:[]},c,{expectedActor:"postgres"});
   expect(separate.unattributedReservationCountInWindow).toBe(4);
   expect(separate.knownChildReservedUnits).toBe(0);
  }finally{c.release();}
 });
 it("uses production-default commissioned identity and the actual 37-date frozen budget in real PG16",async()=>{
  const input=JSON.parse(readFileSync("data-collection/phase5/evidence/phase6-monday-stage-input-795ace55.json","utf8"));
  const commission=JSON.parse(readFileSync("data-collection/phase5/evidence/2026-11-22_phase7_pre_policy_owner_commission_review.json","utf8"));
  const envelope=buildP5PrelaunchSlotBudgetEnvelope(input.slotBudgetInput),m=input.manifestSha256;
  expect(m).toBe(commission.manifestSha256);
  expect(sha(JSON.stringify(input.calendarDays))).toBe(input.calendarSha256);
  expect(input.calendarDays).toHaveLength(31);expect(envelope.utcCategoryRows).toHaveLength(37);
  expect(envelope.cycleSourceUnits+envelope.cycleOtherUnits).toBe(36740);
  // Reuse the authentic migrated tables; never replace them with a mock
  // schema. This separate manifest has no physical attempts or paid GET.
  await admin.query("INSERT INTO clean.phase5_fids_cycle_budget_v39 "+
   "(manifest_sha256,cycle_api_ceiling,other_category_reserved_units,protected_api_floor_units) VALUES ($1,$2,$3,$4)",
   [m,envelope.cycleRestCeilingUnits,envelope.cycleOtherUnits,envelope.protectedRestFloorUnits]);
  await admin.query("INSERT INTO clean.phase5_fids_seven_rest_release_v39 "+
   "(manifest_sha256,reviewed_source_request_grid_sha256,reviewed_provider_range_sha256,verified_provider_max_range_minutes,reviewed_category_budget_sha256) VALUES ($1,$2,$3,240,$4)",
   [m,SHA("7"),input.slotBudgetInput.providerRangeEvidenceSha256,envelope.prelaunchEnvelopeSha256]);
  const caps=new Map<string,number>();
  for(const day of envelope.utcCategoryRows){
   await admin.query("INSERT INTO clean.phase5_fids_utc_charge_budget_v39 "+
    "(manifest_sha256,charge_day_utc,daily_api_ceiling,daily_other_reserved_units) VALUES ($1,$2::date,$3,$4)",
    [m,day.chargeDayUtc,day.dailyRestCeilingUnits,day.dailyOtherReservedUnits]);
   for(const [category,units] of Object.entries(day.categories)){
    caps.set(category,(caps.get(category)??0)+units);
    await admin.query("INSERT INTO clean.phase5_fids_utc_rest_category_budget_v39 "+
     "(manifest_sha256,charge_day_utc,category,planned_units) VALUES ($1,$2::date,$3,$4)",[m,day.chargeDayUtc,category,units]);
   }
  }
  for(const [category,units] of caps)await admin.query("INSERT INTO clean.phase5_fids_cycle_rest_category_cap_v39 "+
   "(manifest_sha256,category,ceiling_units) VALUES ($1,$2,$3)",[m,category,units]);
  const c=await admin.connect();
  try{
   await c.query("UPDATE clean.adb_phase6_authorization SET manifest_sha256=$1,calendar_hash=$2 WHERE singleton_key",[m,input.calendarSha256]);
   // No expected-scope override: the previous test could never detect a
   // wrong production manifest because it supplied synthetic defaults.
   const actual=await readP5BRestBudget(c,undefined,"postgres");
   expect(actual).toMatchObject({status:"REST_LEDGER_RECONCILED_NOT_BILLING_OR_PAID_GO",chargeDays:37,categoryCells:259,
    plannedUnits:36740,irreversibleReservedUnits:0,mismatchCount:0,readOnlyRepeatableRead:true,phase6PaidGo:false,providerCalls:0,databaseWrites:0});
   expect(categories.map(cat=>actual.categories.find((x:{category:string;cap:number})=>x.category===cat)?.cap)).toEqual([11904,384,1260,496,22400,0,296]);
   expect(actual.elapsedDateUnreservedUnits+actual.currentAndFutureDateUnreservedUpperBound).toBe(36740);
   // Reuse the already seeded exact commissioned 37-day budget. Stage
   // additive fixture DDL only within a rollback-only disposable transaction.
   await c.query("BEGIN");
   try{
    const role="phase6_private_frozen_reader_v39";
    await c.query("CREATE SCHEMA IF NOT EXISTS phase6_private");
    await c.query("CREATE ROLE "+role+" NOLOGIN NOSUPERUSER NOCREATEROLE NOCREATEDB NOINHERIT NOREPLICATION NOBYPASSRLS");
    await c.query("GRANT USAGE ON SCHEMA phase6_private TO "+role);
    const sql=readFileSync(HOSTED_BUDGET_PROJECTION_PATH,"utf8");
    expect(sql.match(/^BEGIN;$/gm)).toHaveLength(1);
    expect(sql.match(/^COMMIT;$/gm)).toHaveLength(1);
    await c.query(sql.replace(/^BEGIN;$/m,"").replace(/^COMMIT;$/m,""));
    await c.query("SET LOCAL ROLE "+role);
    const started=new Date((await c.query("SELECT clock_timestamp() at")).rows[0].at).getTime();
    const projected=await readP5BHostedBudgetProjectionInSnapshot(c,started,"postgres");
    expect(projected).toMatchObject({status:actual.status,plannedUnits:actual.plannedUnits,
     irreversibleReservedUnits:actual.irreversibleReservedUnits,categories:actual.categories,days:actual.days,
     day8SourceBaseBudgetCells:actual.day8SourceBaseBudgetCells,day8OutcomeBudgetCell:actual.day8OutcomeBudgetCell,unresolvedDatabaseStops:actual.unresolvedDatabaseStops,
     mismatchCount:0,aggregateProjectionVerified:true,directBudgetTableRead:false,phase6PaidGo:false});
    expect(projected!.readOnlyRepeatableRead).toBeUndefined();
    // Catalog OIDs avoid name resolution under a role with no clean USAGE.
    // Preserve the existing denied raw-read test and never grant access for CI.
    const permission=await c.query(`SELECT
     has_any_column_privilege(current_user,t.oid,'SELECT') raw,
     has_schema_privilege(current_user,n.oid,'USAGE') schema_usage
     FROM pg_catalog.pg_class t JOIN pg_catalog.pg_namespace n ON n.oid=t.relnamespace
     WHERE n.nspname='clean' AND t.relname='adb_phase6_authorization'`);
    expect(permission.rowCount).toBe(1);
    expect(permission.rows[0]).toEqual({raw:false,schema_usage:false});
    await c.query("SAVEPOINT raw_denied");
    await expect(c.query("SELECT manifest_sha256 FROM clean.adb_phase6_authorization")).rejects.toThrow(/permission denied/);
    await c.query("ROLLBACK TO SAVEPOINT raw_denied");
    await c.query("SAVEPOINT stop_raw_denied");
    await expect(c.query("SELECT resolved FROM clean.adb_incident_stop")).rejects.toThrow(/permission denied/);
    await c.query("ROLLBACK TO SAVEPOINT stop_raw_denied");
    await c.query("RESET ROLE");
    await c.query("INSERT INTO clean.adb_incident_stop(cause,occurred_at_utc,detail,resolved) VALUES('deletion',clock_timestamp(),'{\"synthetic\":true}'::jsonb,false)");
    await c.query("SET LOCAL ROLE "+role);
    const stopped=await readP5BHostedBudgetProjectionInSnapshot(c,started,"postgres");
    expect(stopped).toMatchObject({unresolvedDatabaseStops:actual.unresolvedDatabaseStops+1,mismatchCount:0,phase6PaidGo:false});
    await c.query("RESET ROLE");
    await c.query("UPDATE clean.adb_phase6_authorization SET calendar_hash=$1 WHERE singleton_key",[cal]);
    await c.query("SET LOCAL ROLE "+role);
    expect((await c.query(HOSTED_BUDGET_PROJECTION_READ_SQL)).rows[0].v).toEqual({schema:"v39.phase5b.frozen-rest-budget-aggregate.v1",authorized:false});
    await expect(readP5BHostedBudgetProjectionInSnapshot(c,started,"postgres")).rejects.toThrow("PROJECTION_FROZEN_SCOPE");
    await c.query("RESET ROLE");
    await c.query("UPDATE clean.adb_phase6_authorization SET calendar_hash=$1 WHERE singleton_key",[input.calendarSha256]);
    await c.query("GRANT EXECUTE ON FUNCTION phase6_private.read_frozen_rest_budget_aggregate_v39() TO PUBLIC");
    await c.query("SET LOCAL ROLE "+role);
    await expect(readP5BHostedBudgetProjectionInSnapshot(c,started,"postgres")).rejects.toThrow("PROJECTION_CATALOG_DRIFT");
   }finally{await c.query("ROLLBACK");}
   const after=(await c.query("SELECT clock_timestamp() at,current_setting('transaction_read_only') ro")).rows[0];
   expect(Date.parse(actual.observedAtUtc)).toBeGreaterThanOrEqual(Date.parse(actual.snapshotObservedAtUtc));
   expect(Date.parse(actual.observedAtUtc)).toBeLessThanOrEqual(new Date(after.at).getTime());expect(after.ro).toBe("off");
   await c.query("UPDATE clean.adb_phase6_authorization SET manifest_sha256=$1 WHERE singleton_key",
    ["31677d1afccb59d4c0469108156b9cf5314cbc2d6578d4451f8f0a4b2e8ec3ac"]);
   await expect(readP5BRestBudget(c,undefined,"postgres")).rejects.toThrow("FROZEN_STUDY");
   await c.query("UPDATE clean.adb_phase6_authorization SET manifest_sha256=$1,calendar_hash=$2 WHERE singleton_key",[m,cal]);
   await expect(readP5BRestBudget(c,undefined,"postgres")).rejects.toThrow("FROZEN_STUDY");
  }finally{
   await c.query("UPDATE clean.adb_phase6_authorization SET manifest_sha256=$1,calendar_hash=$2 WHERE singleton_key",[manifest,cal]);c.release();
  }
 });
 it("reconciles a real begun session after a lost BEGIN acknowledgement and closes unacknowledged cleanup",async()=>{
  const expected={manifest,calendar:cal,caps:[2,0,2,4,3,5,1],chargeDays:1,totalUnits:17,peakDailyUnits:17};
  for(const [beginLost,rollbackLost] of [[true,false],[true,true],[false,true]]){
   const c=await admin.connect();let rollbacks=0,ended=0;
   const transport={query:async(sql:string,params?:unknown[])=>{
    const result=await c.query(sql,params);
    if(sql==="ROLLBACK"){rollbacks++;if(rollbackLost)throw Error("CI_BUDGET_ROLLBACK_ACK_LOST");}
    if(beginLost&&sql.startsWith("BEGIN "))throw Error("CI_BUDGET_BEGIN_ACK_LOST");
    return result;
   },end:async()=>{ended++;await c.end();}};
   try{
    await expect(readP5BRestBudget(transport,expected,"postgres")).rejects.toThrow(rollbackLost?"ROLLBACK_UNACKNOWLEDGED":"CI_BUDGET_BEGIN_ACK_LOST");
    expect(rollbacks).toBe(1);expect(ended).toBe(rollbackLost?1:0);
    if(rollbackLost)await expect(c.query("SELECT 1")).rejects.toThrow(/closed|terminated/);
    else expect((await c.query("SELECT current_setting('transaction_read_only') ro")).rows[0].ro).toBe("off");
   }finally{c.release();}
  }
 });
});
const sourceCats=new Set(["FIDS_BASE_UNITS","FIDS_SPLIT_UNITS"]);
