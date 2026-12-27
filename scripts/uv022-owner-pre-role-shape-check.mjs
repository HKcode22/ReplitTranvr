// G14: real-only, read-only shape check that the exact restricted actor
// `pre-attestation.mjs`'s createProductionDetachedPreEvidenceReader expects
// (phase7_post_scoped_prod20261120) is actually provisioned correctly in
// the owner's own production database, before any live flight is captured.
// Owner-temporary shell only. No DB write, no provider call, no signing,
// no session/transaction mutation beyond a single read-only check.
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {productionActors} from "../server/collection/roles.mjs";
const need=(x,c)=>{if(!x)throw Error("UV022_PRE_ROLE_SHAPE_"+c)};
const one=r=>{need(r?.rowCount===1&&r.rows?.length===1,"EXACT_ROW");return r.rows[0]};
const SIGNATURE="phase7_private.read_detached_t6_pre_commit_v39(text,text,text,text,integer,text,text,text,text)";
const ROLE=productionActors.POST_SCOPED.login;
const RELATIONS=["phase7_private.pre_fragment_v39","phase7_private.pre_source_link_v39","phase7_private.pre_preservation_policy_v39","phase7_private.derived_release_bundle_v39","clean.flight_snapshots","clean.flight_population","clean.fids_query_response","clean.phase5_fids_original_binding_v39","clean.phase5_fids_allowed_query_v39","clean.phase5_cd_pre_task_v39","clean.phase5_t24_postcommit_witness_v39"];
export async function inspectPreScopedRoleShape({pool}){
 need(typeof pool?.connect==="function","POOL");
 const c=await pool.connect();let began=false,terminal=false;
 const report={status:"PRE_ROLE_SHAPE_HOLD_NOT_VERIFIED",observedAtUtc:null,role:ROLE,signature:SIGNATURE,roleExists:false,canExecuteFunction:false,functionExists:false,directTableAccessAny:true,publicExecuteOnFunction:true,providerCalls:0,databaseWrites:0};
 try{
  await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");began=true;
  await c.query("SET LOCAL statement_timeout='8000ms'; SET LOCAL lock_timeout='1500ms'");
  const now=one(await c.query("SELECT clock_timestamp() AS at"));report.observedAtUtc=new Date(now.at).toISOString();
  const roleRow=await c.query("SELECT rolname,rolsuper,rolcreaterole,rolcreatedb,rolbypassrls,rolreplication,EXISTS(SELECT 1 FROM pg_auth_members m WHERE m.member=r.oid) member,has_schema_privilege(r.rolname,'phase7_private','USAGE') can_use,has_schema_privilege(r.rolname,'phase7_private','CREATE') can_create,has_function_privilege(r.rolname,$1,'EXECUTE') can_scope,(SELECT count(*)<>cardinality($2::text[]) OR coalesce(bool_or(has_any_column_privilege(r.rolname,c.oid,'SELECT,INSERT,UPDATE,REFERENCES') OR has_table_privilege(r.rolname,c.oid,'DELETE,TRUNCATE,TRIGGER')),true) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE (n.nspname||'.'||c.relname)=ANY($2::text[])) can_direct,EXISTS(SELECT 1 FROM pg_proc p CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE p.oid=to_regprocedure($1) AND a.grantee=0 AND a.privilege_type='EXECUTE') public_execute,to_regprocedure($1) IS NOT NULL AS fn_exists FROM pg_roles r WHERE r.rolname=$3",[SIGNATURE,RELATIONS,ROLE]);
  need(roleRow.rowCount<=1,"ROLE_CARDINALITY");
  if(roleRow.rowCount===1){
   const x=roleRow.rows[0];
   report.roleExists=true;report.functionExists=x.fn_exists===true;report.canExecuteFunction=x.can_scope===true;
   report.directTableAccessAny=x.can_direct!==false;report.publicExecuteOnFunction=x.public_execute!==false;
   const strict=x.rolsuper===false&&x.rolcreaterole===false&&x.rolcreatedb===false&&x.rolbypassrls===false&&x.rolreplication===false&&x.member===false&&x.can_use===true&&x.can_create===false;
   if(strict&&report.functionExists&&report.canExecuteFunction&&!report.directTableAccessAny&&!report.publicExecuteOnFunction)report.status="PRE_ROLE_SHAPE_MATCH_EXPECTED_RESTRICTED_SCOPE_NO_GO";
   else report.status="PRE_ROLE_SHAPE_MISMATCH_HOLD_NOT_VERIFIED";
  }else report.status="PRE_ROLE_SHAPE_ROLE_MISSING_HOLD_NOT_VERIFIED";
  terminal=true;await c.query("ROLLBACK");
  return Object.freeze(report);
 }finally{try{if(began&&!terminal)await c.query("ROLLBACK")}finally{c.release(true)}}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 let pool;
 try{
  need(process.argv.length===3&&process.argv[2]==="--once"&&process.env.GITHUB_ACTIONS!=="true"&&typeof process.env.DATABASE_URL==="string"&&process.env.DATABASE_URL.length>0,"OWNER_TEMPORARY_SHELL");
  const {default:pg}=await import("pg");
  pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:1,connectionTimeoutMillis:10000,application_name:"uv022_pre_role_shape_readonly"});
  const report=await inspectPreScopedRoleShape({pool});
  console.log(JSON.stringify(report));
  process.exitCode=report.status==="PRE_ROLE_SHAPE_MATCH_EXPECTED_RESTRICTED_SCOPE_NO_GO"?0:2;
 }catch{console.error("UV022_PRE_ROLE_SHAPE_HELD_NO_PROVIDER_NO_DB_WRITES");process.exitCode=2}
 finally{if(pool)await pool.end()}
}
