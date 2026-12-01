/** Exact active-manifest REST ledger audit, no provider request or mutation.
 * Reuse the already-tested category accounting SQL, distinguish FIDS-only
 * V0079 counters from V0083 other-category consumption. Do not turn an
 * unspent historical reservation into a refund or a new signed window. */
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {P6_CATEGORY_ACCOUNTING_SQL} from "../server/lib/disruption/phase6RollingRestSettlementReadback_v39.mjs";
const C=["FIDS_BASE_UNITS","FIDS_SPLIT_UNITS","FIDS_RETRY_UNIT_BUDGET","VALIDATION_UNIT_BUDGET","OUTCOME_REST_UNIT_BUDGET","HISTORY_BOOTSTRAP_UNIT_BUDGET","DIAGNOSTIC_UNIT_BUDGET"];
// Commissioned authorization identity, independently bound by the Nov22
// owner commission review and phase6-monday-stage-input-795ace55.json.
// The earlier scientific-adoption stage artifact hash is not this identity.
const LIVE_MANIFEST="a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e";
const LIVE_CALENDAR="55ea0dd4b50d43af11af65a1e2910928e98a731ffa5efdeda7eee98ac451077b";
const CAPS=[11904,384,1260,496,22400,0,296];
const hold=x=>{throw Error("HOLD_P5B_BUDGET_"+x)};
const n=x=>{if(!Number.isSafeInteger(x)||x<0)hold("INVALID_COUNTER");return x};
const sum=(xs,f)=>xs.reduce((s,x)=>s+n(x[f]),0);
const date=x=>typeof x==="string"&&/^\d{4}-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x+"T00:00:00Z"))&&new Date(x+"T00:00:00Z").toISOString().slice(0,10)===x;
const dbTime=x=>x instanceof Date?x.getTime():typeof x==="string"?Date.parse(x):NaN;
export function reconcileP5BRestBudget({rows,caps,days,cycle,observedAtUtc},expected){
 if(!Array.isArray(rows)||rows.length>500||!Array.isArray(days)||days.length!==expected.chargeDays||
  !Array.isArray(caps)||caps.length!==7||!cycle||!Number.isFinite(Date.parse(observedAtUtc)))hold("DENOMINATOR");
 const byCat=new Map(),byDay=new Map(),seen=new Set();
 for(const r of caps){if(!C.includes(r.category)||byCat.has(r.category))hold("CAPS");byCat.set(r.category,{category:r.category,cap:n(r.cap),planned:0,reserved:0});}
 for(const [i,cat] of C.entries())if(byCat.get(cat)?.cap!==expected.caps[i])hold("FROZEN_CAP_DRIFT");
 for(const d of days){if(!date(d.day)||byDay.has(d.day))hold("UTC_DAY");byDay.set(d.day,{...d,categories:0,planned:0,reserved:0,sourcePlanned:0,sourceReserved:0,otherPlanned:0,otherReserved:0});}
 let mismatches=0;
 for(const r of rows){
  const cat=byCat.get(r.category),d=byDay.get(r.day),key=r.day+"|"+r.category;
  if(!cat||!d||seen.has(key)||r.planned_units===null||r.reserved_units===null)hold("MISSING_OR_UNCLASSIFIED_LEDGER_CELL");
  seen.add(key);const p=n(r.planned_units),v=n(r.reserved_units),actual=n(r.ledger_units);
  if(v!==actual||v>p)mismatches++;
  cat.planned+=p;cat.reserved+=v;d.categories++;d.planned+=p;d.reserved+=v;
  if(C.indexOf(r.category)<2){d.sourcePlanned+=p;d.sourceReserved+=v;}else{d.otherPlanned+=p;d.otherReserved+=v;}
 }
 const ds=[...byDay.values()],cs=[...byCat.values()];
 for(const d of ds)if(d.categories!==7||d.sourceReserved!==n(d.fids_reserved)||d.otherPlanned!==n(d.other_reserved)||
  d.planned>n(d.daily_ceiling)||d.planned>expected.peakDailyUnits)mismatches++;
 for(const c of cs)if(c.planned!==c.cap||c.reserved>c.cap)mismatches++;
 const planned=sum(ds,"planned"),reserved=sum(ds,"reserved"),source=sum(ds,"sourceReserved"),other=sum(ds,"otherReserved");
 if(planned!==expected.totalUnits||source!==n(cycle.fids_reserved)||sum(ds,"otherPlanned")!==n(cycle.other_reserved)||
  planned+n(cycle.protected_floor)>n(cycle.cycle_ceiling))mismatches++;
 const today=observedAtUtc.slice(0,10),future=ds.filter(d=>d.day>=today),elapsed=ds.filter(d=>d.day<today);
 // Expose only the two relevant aggregate FIDS_BASE day cells for the
 // commissioned Day8 first-window check. Reuse the reconciled rows: no
 // further query, raw access, provider call, or new budget allocation.
 const day8Scope=expected.manifest===LIVE_MANIFEST&&expected.calendar===LIVE_CALENDAR;
 const day8Cell=(day,category)=>{
  const cell=rows.find(x=>x.day===day&&x.category===category);
  if(!cell)hold("DAY8_ORIGINAL_CHARGE_CELL_MISSING");
  return {day,category,plannedUnits:n(cell.planned_units),reservedUnits:n(cell.reserved_units)};
 };
 const day8SourceBaseBudgetCells=day8Scope?["2026-12-02","2026-12-03"].map(day=>day8Cell(day,"FIDS_BASE_UNITS")):undefined;
 // Original conditional POST is paid on Dec3 UTC, not on its T6 source day.
 const day8OutcomeBudgetCell=day8Scope?day8Cell("2026-12-03","OUTCOME_REST_UNIT_BUDGET"):undefined;
 return {status:mismatches?"REST_LEDGER_RECONCILIATION_HOLD":"REST_LEDGER_RECONCILED_NOT_BILLING_OR_PAID_GO",
  observedAtUtc,manifestSha256:expected.manifest,calendarSha256:expected.calendar,
  ...(day8Scope?{day8SourceBaseBudgetCells,day8OutcomeBudgetCell}:{}),chargeDays:ds.length,categoryCells:rows.length,plannedUnits:planned,irreversibleReservedUnits:reserved,
  fidsReservedUnits:source,otherReservedUnits:other,unreservedEnvelopeUnits:planned-reserved,
  elapsedDateUnreservedUnits:sum(elapsed,"planned")-sum(elapsed,"reserved"),
  currentAndFutureDateUnreservedUpperBound:sum(future,"planned")-sum(future,"reserved"),
  actualPeakReservedUnits:Math.max(0,...ds.map(d=>d.reserved)),cycleCeiling:cycle.cycle_ceiling,protectedFloor:cycle.protected_floor,
  categories:cs,days:ds.map(({day,planned,reserved,sourceReserved,otherReserved})=>({day,planned,reserved,sourceReserved,otherReserved})),
  mismatchCount:mismatches,providerBillingVerified:false,elapsedWindowsReusable:false,providerCalls:0,databaseWrites:0,phase6PaidGo:false};
}
/** Shared exact ledger SQL and reconciliation, used only inside an already
 * admitted read-only repeatable-read transaction. Does not own transaction
 * cleanup or supply paid/billing authority. The caller MUST verify the actual
 * role and, for the hosted reader, the complete column ACL census first. */
export async function readP5BRestBudgetInSnapshot(c,started,expected={manifest:LIVE_MANIFEST,calendar:LIVE_CALENDAR,caps:CAPS,chargeDays:37,totalUnits:36740,peakDailyUnits:1280}){
 if(!c||typeof c.query!=="function"||!Number.isFinite(started))hold("SNAPSHOT_SCOPE");
  const auth=await c.query("SELECT manifest_sha256,calendar_hash,(SELECT count(*)::int FROM clean.adb_incident_stop WHERE NOT resolved) unresolved_stops FROM clean.adb_phase6_authorization WHERE enabled AND revoked_at_utc IS NULL");
  if(auth.rowCount!==1||auth.rows[0].manifest_sha256!==expected.manifest||auth.rows[0].calendar_hash!==expected.calendar)hold("FROZEN_STUDY");
  const m=expected.manifest;
  const cycle=await c.query("SELECT cycle_api_ceiling::int cycle_ceiling,other_category_reserved_units::int other_reserved,protected_api_floor_units::int protected_floor,physically_reserved_units::int fids_reserved FROM clean.phase5_fids_cycle_budget_v39 WHERE manifest_sha256=$1",[m]);
  if(cycle.rowCount!==1)hold("CYCLE");
  const caps=(await c.query("SELECT category,ceiling_units::int cap FROM clean.phase5_fids_cycle_rest_category_cap_v39 WHERE manifest_sha256=$1 ORDER BY category",[m])).rows;
  const days=(await c.query("SELECT charge_day_utc::text AS \"day\",daily_api_ceiling::int daily_ceiling,daily_other_reserved_units::int other_reserved,physically_reserved_units::int fids_reserved FROM clean.phase5_fids_utc_charge_budget_v39 WHERE manifest_sha256=$1 ORDER BY charge_day_utc",[m])).rows;
  const rows=(await c.query(P6_CATEGORY_ACCOUNTING_SQL,[m])).rows;
  const final=await c.query("SELECT clock_timestamp() at"),completed=dbTime(final.rows[0]?.at);
  if(final.rowCount!==1||!Number.isFinite(started)||!Number.isFinite(completed)||completed<started||completed-started>120000)hold("READBACK_CLOCK");
  const out=reconcileP5BRestBudget({rows,caps,days,cycle:cycle.rows[0],observedAtUtc:new Date(completed).toISOString()},expected);

 // Transaction evidence is assigned only by the outer caller after cleanup.
 return {...out,unresolvedDatabaseStops:n(auth.rows[0].unresolved_stops),snapshotObservedAtUtc:new Date(started).toISOString()};
}

export const HOSTED_BUDGET_PROJECTION_PATH="migrations/staged/V0117__phase5b_frozen_rest_budget_aggregate_reader_v39.sql";
const PROJECTION_FUNCTION="phase6_private.read_frozen_rest_budget_aggregate_v39()";
const PROJECTION_ROLE="phase6_private_frozen_reader_v39";
export const HOSTED_BUDGET_PROJECTION_CATALOG_SQL=`
 SELECT pg_get_userbyid(p.proowner) owner,p.prosrc body,p.prosecdef definer,
 p.provolatile volatility,p.proretset returns_set,p.pronargs::int nargs,
 p.prorettype='jsonb'::regtype returns_jsonb,l.lanname language,p.proconfig config,
 has_function_privilege(current_user,p.oid,'EXECUTE') can_execute,
 (SELECT count(*)::int FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
 WHERE a.grantee=to_regrole('${PROJECTION_ROLE}')::oid AND a.privilege_type='EXECUTE' AND NOT a.is_grantable) reader_grants,
 NOT EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
 WHERE a.grantee NOT IN (p.proowner,to_regrole('${PROJECTION_ROLE}')::oid) OR a.privilege_type<>'EXECUTE'
 OR (a.grantee=to_regrole('${PROJECTION_ROLE}')::oid AND a.is_grantable)) exact_grants,
 (SELECT count(*)::int FROM pg_class t JOIN pg_namespace n ON n.oid=t.relnamespace
  WHERE n.nspname='clean' AND t.relname IN ('adb_phase6_authorization','phase5_fids_cycle_budget_v39','phase5_fids_cycle_rest_category_cap_v39','phase5_fids_utc_charge_budget_v39','phase5_fids_utc_rest_category_budget_v39','phase5_fids_exact_query_partition_v39','phase5_fids_physical_attempt_v39','phase5_other_rest_physical_reservation_v39','adb_incident_stop') AND t.relkind IN ('r','p')) base_relations,
 NOT EXISTS(SELECT 1 FROM pg_class t JOIN pg_namespace n ON n.oid=t.relnamespace
  WHERE n.nspname='clean' AND t.relname IN ('adb_phase6_authorization','phase5_fids_cycle_budget_v39','phase5_fids_cycle_rest_category_cap_v39','phase5_fids_utc_charge_budget_v39','phase5_fids_utc_rest_category_budget_v39','phase5_fids_exact_query_partition_v39','phase5_fids_physical_attempt_v39','phase5_other_rest_physical_reservation_v39','adb_incident_stop') AND t.relkind IN ('r','p')
   AND (t.relrowsecurity OR t.relforcerowsecurity OR
    has_any_column_privilege(current_user,t.oid,'SELECT,INSERT,UPDATE,REFERENCES') OR
    has_table_privilege(current_user,t.oid,'DELETE,TRUNCATE,TRIGGER'))) base_isolated
 FROM pg_proc p JOIN pg_language l ON l.oid=p.prolang
 WHERE p.oid=to_regprocedure('${PROJECTION_FUNCTION}')`;
export const HOSTED_BUDGET_PROJECTION_READ_SQL="SELECT phase6_private.read_frozen_rest_budget_aggregate_v39() AS v";
/** Check actual restricted-role EXECUTE, owner, exact body and GUCs before
 * using the fixed aggregate projection. Missing migration is a clean HOLD
 * at the caller; a changed installed function is never silently accepted.
 * The caller owns role identity, read-only snapshot and cleanup evidence. */
export async function readP5BHostedBudgetProjectionInSnapshot(c,started,expectedOwner="neondb_owner"){
 if(!c||typeof c.query!=="function"||!Number.isFinite(started)||!["neondb_owner","postgres"].includes(expectedOwner))hold("PROJECTION_SCOPE");
 const q=await c.query(HOSTED_BUDGET_PROJECTION_CATALOG_SQL);
 if(q.rowCount===0)return null;
 const a=q.rows[0],parts=readFileSync(new URL("../"+HOSTED_BUDGET_PROJECTION_PATH,import.meta.url),"utf8").split("$budget$");
 if(q.rowCount!==1||parts.length!==3||a.owner!==expectedOwner||a.body!==parts[1]||
  a.definer!==true||a.volatility!=="s"||a.returns_set!==false||a.nargs!==0||a.returns_jsonb!==true||a.language!=="sql"||
  !Array.isArray(a.config)||a.config.length!==2||!a.config.includes("search_path=pg_catalog, pg_temp")||!a.config.some(x=>/^timezone=UTC$/i.test(x))||
  a.can_execute!==true||a.reader_grants!==1||a.exact_grants!==true||a.base_relations!==9||a.base_isolated!==true)
  hold("PROJECTION_CATALOG_DRIFT");
 const data=await c.query(HOSTED_BUDGET_PROJECTION_READ_SQL),v=data.rows[0]?.v;
 if(data.rowCount!==1||!v||v.schema!=="v39.phase5b.frozen-rest-budget-aggregate.v1"||v.authorized!==true||
  v.manifestSha256!==LIVE_MANIFEST||v.calendarSha256!==LIVE_CALENDAR||
  !Array.isArray(v.cycle)||v.cycle.length!==1||!Number.isSafeInteger(v.unresolvedDatabaseStops)||v.unresolvedDatabaseStops<0||
  Object.keys(v).sort().join("|")!=="authorized|calendarSha256|caps|cycle|days|manifestSha256|rows|schema|unresolvedDatabaseStops")
  hold("PROJECTION_FROZEN_SCOPE");
 const shapes=[[v.cycle,"cycle_ceiling|fids_reserved|other_reserved|protected_floor"],[v.caps,"cap|category"],
  [v.days,"daily_ceiling|day|fids_reserved|other_reserved"],[v.rows,"category|day|ledger_units|planned_units|reserved_units"]];
 for(const [rows,keys] of shapes)if(!Array.isArray(rows)||rows.length>500||rows.some(x=>!x||Object.keys(x).sort().join("|")!==keys))hold("PROJECTION_AGGREGATE_SHAPE");
 const final=await c.query("SELECT clock_timestamp() at"),completed=dbTime(final.rows[0]?.at);
 if(final.rowCount!==1||!Number.isFinite(completed)||completed<started||completed-started>120000)hold("READBACK_CLOCK");
 const out=reconcileP5BRestBudget({rows:v.rows,caps:v.caps,days:v.days,cycle:v.cycle[0],observedAtUtc:new Date(completed).toISOString()},
  {manifest:LIVE_MANIFEST,calendar:LIVE_CALENDAR,caps:CAPS,chargeDays:37,totalUnits:36740,peakDailyUnits:1280});
 return {...out,unresolvedDatabaseStops:v.unresolvedDatabaseStops,snapshotObservedAtUtc:new Date(started).toISOString(),aggregateProjectionVerified:true,directBudgetTableRead:false};
}

export async function readP5BRestBudget(c,expected={manifest:LIVE_MANIFEST,calendar:LIVE_CALENDAR,caps:CAPS,chargeDays:37,totalUnits:36740,peakDailyUnits:1280},actor="neondb_owner"){
 if(!c||typeof c.query!=="function"||typeof c.end!=="function")hold("CLIENT_SCOPE");
 let open=false,attempted=false;
 const rollback=async()=>{
  attempted=true;
  try{await c.query("ROLLBACK");open=false;}
  catch{
   // The caller owns normal release. End an uncertain session so a pooled
   // caller cannot put an unacknowledged transaction back into circulation.
   try{await c.end();}catch{}
   hold("ROLLBACK_UNACKNOWLEDGED");
  }
 };
 try{
  // BEGIN may have executed even if its acknowledgement is lost.
  open=true;await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await c.query("SET LOCAL TIME ZONE 'UTC'; SET LOCAL statement_timeout='20s'; SET LOCAL lock_timeout='2s'");
  const q=await c.query("SELECT current_database() db,current_user actor,session_user login,current_setting('server_version_num')::int ver,pg_is_in_recovery() replica,current_setting('transaction_read_only') ro,clock_timestamp() at");
  const w=q.rows[0];
  if(q.rowCount!==1||w.db!=="neondb"||w.actor!==actor||w.login!==actor||w.ver<160000||w.ver>=170000||w.replica!==false||w.ro!=="on")hold("OWNER_PG16");
  const out=await readP5BRestBudgetInSnapshot(c,dbTime(w.at),expected);
  await rollback();
  return {...out,readOnlyRepeatableRead:true};
 }finally{if(open&&!attempted)await rollback();}
}
async function cli(){
 if(process.argv.length!==2||process.env.GITHUB_ACTIONS==="true"||process.env.ADB_AUTO_COLLECT!=="0"||process.env.V39_PHASE6_PROCESS_ARMED!=="0"||
  process.env.V39_PHASE6_OWNER_APPROVED!=="0"||process.env.NODE_TLS_REJECT_UNAUTHORIZED==="0"||[process.env.AERODATABOX_API_KEY,process.env.RAPIDAPI_KEY,process.env.AERODATABOX_WEBHOOK_SECRET,process.env.V39_DATABASE_RUNTIME_URL].some(Boolean))hold("OWNER_NO_PROVIDER_SCOPE");
 const u=new URL(process.env.DATABASE_URL??"");
 if(!["postgresql:","postgres:"].includes(u.protocol)||decodeURIComponent(u.username)!=="neondb_owner"||!u.password||!u.hostname.endsWith(".neon.tech")||u.pathname!=="/neondb"||u.searchParams.getAll("sslmode").length!==1||!["require","verify-full"].includes(u.searchParams.get("sslmode")))hold("OWNER_TLS");
 u.searchParams.set("sslmode","verify-full");
 const {Client}=createRequire(resolve(process.cwd(),"package.json"))("pg");
 const c=new Client({connectionString:u.toString(),connectionTimeoutMillis:8000,query_timeout:30000});
 try{await c.connect();const out=await readP5BRestBudget(c);console.log(JSON.stringify(out));if(out.mismatchCount)process.exitCode=2;}
 finally{await c.end();}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))cli().catch(e=>{console.error(/^HOLD_P5B_BUDGET_[A-Z_]+$/.test(e?.message??"")?e.message:"HOLD_P5B_BUDGET_READBACK_UNVERIFIED");process.exitCode=2;});
