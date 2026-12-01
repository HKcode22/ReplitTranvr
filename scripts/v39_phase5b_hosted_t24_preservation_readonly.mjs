/** Restricted original Day8 T24 aggregate, never paid authority. */
import {readFileSync} from "node:fs";
import {readP6DayEpochRestrictedReaderClock} from "../server/lib/disruption/phase6DayEpochSignedIndexOnce_v39.mjs";
import {PILOT_PRESERVATION_SQL,PILOT_MANIFEST,projectHostedDay8T24Preservation} from "./v39_phase5b_prospective_source_pilot_owner.mjs";
export const DAY8_T24_PROJECTION_PATH="migrations/staged/V0118__phase5b_day8_t24_preservation_aggregate_reader_v39.sql";
const PROJECTION_FUNCTION="phase6_private.read_day8_t24_preservation_aggregate_v39()",PROJECTION_ROLE="phase6_private_frozen_reader_v39";
export const DAY8_T24_PROJECTION_CATALOG_SQL=`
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
  WHERE ((n.nspname='clean' AND t.relname IN ('adb_phase6_authorization','adb_phase6_calendar_day','adb_incident_stop','phase5_fids_allowed_query_v39','phase5_fids_physical_attempt_v39','phase5_fids_original_binding_v39','fids_query_response','phase5_cd_pre_task_v39','flight_snapshots','phase5_t24_postcommit_witness_v39')) OR (n.nspname='phase7_private' AND t.relname IN ('pre_source_link_v39','pre_fragment_v39','pre_preservation_policy_v39'))) AND t.relkind IN ('r','p')) base_relations,
 NOT EXISTS(SELECT 1 FROM pg_class t JOIN pg_namespace n ON n.oid=t.relnamespace
  WHERE ((n.nspname='clean' AND t.relname IN ('adb_phase6_authorization','adb_phase6_calendar_day','adb_incident_stop','phase5_fids_allowed_query_v39','phase5_fids_physical_attempt_v39','phase5_fids_original_binding_v39','fids_query_response','phase5_cd_pre_task_v39','flight_snapshots','phase5_t24_postcommit_witness_v39')) OR (n.nspname='phase7_private' AND t.relname IN ('pre_source_link_v39','pre_fragment_v39','pre_preservation_policy_v39'))) AND t.relkind IN ('r','p')
   AND (t.relrowsecurity OR t.relforcerowsecurity OR
    has_any_column_privilege(current_user,t.oid,'SELECT,INSERT,UPDATE,REFERENCES') OR
    has_table_privilege(current_user,t.oid,'DELETE,TRUNCATE,TRIGGER'))) base_isolated
 FROM pg_proc p JOIN pg_language l ON l.oid=p.prolang
 WHERE p.oid=to_regprocedure('${PROJECTION_FUNCTION}')`;
export const DAY8_T24_PROJECTION_READ_SQL="SELECT phase6_private.read_day8_t24_preservation_aggregate_v39() AS v";
const hold=x=>{throw Error("HOLD_P6_HOSTED_T24_PRESERVATION_"+x);};
const clock=x=>{const t=Date.parse(x);if(typeof x!=="string"||!Number.isFinite(t)||new Date(t).toISOString()!==x)hold("CLOCK");return t;};
export function exactDay8T24ProjectionBody(){
 const parts=readFileSync(new URL("../"+DAY8_T24_PROJECTION_PATH,import.meta.url),"utf8").split("$preservation$");
 const fixed=PILOT_PRESERVATION_SQL.replaceAll("$1","'"+PILOT_MANIFEST+"'").replaceAll("$2","'T-24h'").replaceAll("$3","'2026-12-02T03:45:00.000Z'").replaceAll("$4","8");
 if(parts.length!==3||!parts[1].includes("WITH evidence AS MATERIALIZED ("+fixed+"\n )"))hold("OWNER_SQL_DRIFT");
 return parts[1];
}
function requireT24Catalog(q){
 const f=q.rows[0];
 if(q.rowCount!==1||f.owner!=="neondb_owner"||f.body!==exactDay8T24ProjectionBody()||f.definer!==true||f.volatility!=="s"||
  f.returns_set!==false||f.nargs!==0||f.returns_jsonb!==true||f.language!=="plpgsql"||
  !Array.isArray(f.config)||f.config.length!==2||!f.config.includes("search_path=pg_catalog, pg_temp")||!f.config.some(x=>/^timezone=UTC$/i.test(x))||
  f.can_execute!==true||f.reader_grants!==1||f.exact_grants!==true||f.base_relations!==13||f.base_isolated!==true)hold("CATALOG_DRIFT");
}
export async function verifyHostedDay8T24CatalogReadiness(client,ctx){
 let open=false;try{open=true;await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");const a=clock(await readP6DayEpochRestrictedReaderClock(client,ctx.readerLogin));requireT24Catalog(await client.query(DAY8_T24_PROJECTION_CATALOG_SQL));const b=clock(await readP6DayEpochRestrictedReaderClock(client,ctx.readerLogin));if(b<a||b-a>60000)hold("READINESS_CLOCK");return {t24CatalogVerified:true,databaseWrites:0};}finally{if(open)await client.query("ROLLBACK");}
}
export async function readHostedDay8T24Preservation(client,ctx,{readClock=readP6DayEpochRestrictedReaderClock}={}){
 if(!client||typeof client.query!=="function"||typeof ctx?.readerLogin!=="string"||!(/^[a-f0-9]{40}$/).test(ctx.mainSha??""))hold("SCOPE");
 let open=false,cleanupAttempted=false;
 const rollback=async()=>{cleanupAttempted=true;try{await client.query("ROLLBACK");open=false;}catch{hold("ROLLBACK_UNKNOWN");}};
 try{
  open=true;await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await client.query("SET LOCAL TIME ZONE 'UTC'; SET LOCAL statement_timeout='25000ms'; SET LOCAL lock_timeout='2000ms'");
  const start=await readClock(client,ctx.readerLogin),a=clock(start);
  const q=await client.query(DAY8_T24_PROJECTION_CATALOG_SQL);
  if(q.rowCount===0){await rollback();return {schema:"v39.phase5b.hosted-day8-t24-preservation-readonly.v1",status:"HOLD_HOSTED_T24_PROJECTION_NOT_INSTALLED",
   reviewedMainSha:ctx.mainSha,observedAtUtc:start,actualRestrictedReaderVerified:true,aggregateProjectionVerified:false,
   independentRestrictedReadback:false,independentOwnerReadback:false,paidAdmissionGranted:false,phase6PaidGo:false,providerCalls:0,databaseWrites:0};}
  requireT24Catalog(q);
  const data=await client.query(DAY8_T24_PROJECTION_READ_SQL);
  if(data.rowCount!==1)hold("AGGREGATE_DENOMINATOR");
  const result=projectHostedDay8T24Preservation(data.rows[0]?.v,start);
  const end=await readClock(client,ctx.readerLogin),b=clock(end);
  if(b<a||b-a>60000||result.minimumEvidenceExpiryUtc!==null&&clock(result.minimumEvidenceExpiryUtc)<=b)hold("CLOCK_OR_EXPIRY");
  await rollback();
  return Object.freeze({...result,schema:"v39.phase5b.hosted-day8-t24-preservation-readonly.v1",
   reviewedMainSha:ctx.mainSha,observedAtUtc:end,snapshotObservedAtUtc:start,actualRestrictedReaderVerified:true,
   aggregateProjectionVerified:true,independentRestrictedReadback:true,independentOwnerReadback:false,
   paidAdmissionGranted:false,phase6PaidGo:false});
 }finally{if(open&&!cleanupAttempted)await rollback();}
}
