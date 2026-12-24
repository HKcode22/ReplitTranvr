// Owner-only SQL emitter. No DB connections, provider, signing or credentials.
// The caller runs exactly ONE transaction as the existing predecessor owner.
// Refuse installed objects rather than replacing or silently granting access.
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {buildDetachedPostCustodyCensusCandidate,detachedPostCustodyCensusSignature} from "./uv022-post-custody-census.mjs";
export const preSig="phase7_private.read_detached_t6_pre_commit_v39(text,text,text,text,integer,text,text,text,text)";
const scopes=Object.freeze({
 post:{signature:detachedPostCustodyCensusSignature,predecessor:"clean.read_phase5_detached_reservation_proof_v39(text,text,text,text,text,text,text,text,timestamptz,timestamptz)",role:"phase5_fids_source_prod_20261107",login:"phase5_p5_source_login_20261108",schema:"clean",volatility:"s",tables:["clean.phase5_other_rest_reviewed_call_v39","clean.phase5_other_rest_physical_reservation_v39"]},
 pre:{signature:preSig,predecessor:"phase7_private.read_bound_conditional_t6_group_v39(text,bigint,text,text,integer,text,text,text,text)",role:"phase7_post_scoped_prod20261120",login:"phase7_post_scoped_prod20261120",schema:"phase7_private",volatility:"v",tables:["phase7_private.pre_fragment_v39","phase7_private.pre_source_link_v39","phase7_private.pre_preservation_policy_v39","phase7_private.derived_release_bundle_v39","clean.flight_snapshots","clean.flight_population","clean.fids_query_response","clean.phase5_fids_original_binding_v39","clean.phase5_fids_allowed_query_v39","clean.phase5_cd_pre_task_v39","clean.phase5_t24_postcommit_witness_v39"]}
});
const need=(v,tag)=>{if(!v)throw Error("UV022_SCIENTIFIC_INSTALL_"+tag)};
export function scientificReaderInstallSql(lane,{readMigration=()=>readFileSync(new URL("../migrations/staged/V0131__phase7_detached_t6_pre_attestation_read_v39.sql",import.meta.url),"utf8")}={}){
 need(Object.hasOwn(scopes,lane),"LANE");
 const x=scopes[lane],tables=x.tables.map(t=>"'"+t+"'").join(","),direct=x.login===x.role;
 // Existing independently scoped owner and existing role, never SET ROLE,
 // ALTER OWNER, CREATE ROLE, blanket grants or implicit superuser fallback.
 const guard=`DO $uv022$
 DECLARE target oid; login_oid oid;
 BEGIN
 IF current_database()<>'neondb' OR current_user<>session_user OR pg_is_in_recovery()
 OR current_setting('server_version_num')::int NOT BETWEEN 160000 AND 169999
 OR current_setting('transaction_read_only')<>'off'
 OR NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname=current_user AND NOT rolsuper)
 OR NOT EXISTS(SELECT 1 FROM pg_proc WHERE oid=to_regprocedure('${x.predecessor}')
 AND pg_get_userbyid(proowner)=current_user AND prosecdef AND proconfig @> ARRAY['search_path=pg_catalog, pg_temp'])
 OR to_regprocedure('${x.signature}') IS NOT NULL
 THEN RAISE EXCEPTION 'UV022_SCIENTIFIC_INSTALL_EXISTING_OWNER_OR_ABSENT_FUNCTION_REQUIRED'; END IF;
 SELECT oid INTO target FROM pg_roles WHERE rolname='${x.role}' AND rolcanlogin=${direct} AND NOT rolsuper AND NOT rolcreaterole AND NOT rolcreatedb AND NOT rolbypassrls AND NOT rolreplication AND NOT rolinherit;
 SELECT oid INTO login_oid FROM pg_roles WHERE rolname='${x.login}' AND rolcanlogin AND NOT rolsuper AND NOT rolcreaterole AND NOT rolcreatedb AND NOT rolbypassrls AND NOT rolreplication AND NOT rolinherit;
 IF target IS NULL OR login_oid IS NULL OR target=(SELECT oid FROM pg_roles WHERE rolname=current_user)
 OR EXISTS(SELECT 1 FROM pg_auth_members WHERE member=target)
 OR (${!direct} AND ((SELECT count(*) FROM pg_auth_members WHERE member=login_oid)<>1 OR NOT EXISTS(SELECT 1 FROM pg_auth_members WHERE member=login_oid AND roleid=target AND set_option AND NOT inherit_option AND NOT admin_option)))
 OR (${!direct} AND (has_schema_privilege(login_oid,'${x.schema}','CREATE') OR has_function_privilege(login_oid,'${x.predecessor}','EXECUTE')))
 OR NOT has_schema_privilege(target,'${x.schema}','USAGE')
 OR has_schema_privilege(target,'${x.schema}','CREATE')
 OR NOT has_schema_privilege(current_user,'${x.schema}','CREATE')
 OR NOT has_function_privilege(target,'${x.predecessor}','EXECUTE')
 OR EXISTS(SELECT 1 FROM unnest(ARRAY[${tables}]::text[]) t(rel) WHERE to_regclass(t.rel) IS NULL OR has_any_column_privilege(target,to_regclass(t.rel),'SELECT,INSERT,UPDATE,REFERENCES') OR has_table_privilege(target,to_regclass(t.rel),'DELETE,TRUNCATE,TRIGGER'))
 THEN RAISE EXCEPTION 'UV022_SCIENTIFIC_INSTALL_RESTRICTED_ACTOR_REQUIRED'; END IF;
 END $uv022$;`;
 let body;
 if(lane==="post")body=buildDetachedPostCustodyCensusCandidate().map(x=>x+";").join("\n");
 else {
  const raw=readMigration();
  // Reuse exact reviewed V0131 body and owner guard. Strip only outer
  // transaction lines, leaving its own timeout/guard/revocation unchanged.
  need(typeof raw==="string"&&/^BEGIN;$/m.test(raw)&&/^COMMIT;\s*$/m.test(raw)&&raw.includes("CREATE FUNCTION phase7_private.read_detached_t6_pre_commit_v39("),"MIGRATION_SHAPE");
  body=raw.replace(/^BEGIN;\s*$/m,"").replace(/^COMMIT;\s*$/m,"");
 }
 const verify=`DO $uv022$
 DECLARE target oid; f oid;
 BEGIN
 SELECT oid INTO target FROM pg_roles WHERE rolname='${x.role}';
 f:=to_regprocedure('${x.signature}');
 IF NOT EXISTS(SELECT 1 FROM pg_proc p WHERE p.oid=f AND pg_get_userbyid(p.proowner)=current_user AND p.prosecdef AND p.provolatile='${x.volatility}' AND p.proconfig @> ARRAY['search_path=pg_catalog, pg_temp'])
 OR NOT has_function_privilege(target,f,'EXECUTE')
 OR (${!direct} AND has_function_privilege('${x.login}',f,'EXECUTE'))
 OR EXISTS(SELECT 1 FROM pg_proc p CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE p.oid=f AND (a.grantee NOT IN(p.proowner,target) OR (a.grantee=target AND a.is_grantable)))
 THEN RAISE EXCEPTION 'UV022_SCIENTIFIC_INSTALL_EXACT_ACL_READBACK_FAILED'; END IF;
 END $uv022$;`;
 return ["BEGIN;","SET LOCAL statement_timeout='30000ms';","SET LOCAL lock_timeout='2000ms';",guard,body,"GRANT EXECUTE ON FUNCTION "+x.signature+" TO "+x.role+";",verify,"COMMIT;","SELECT '"+lane+"' AS lane, p.oid IS NOT NULL AS installed, p.prosecdef AS security_definer, has_function_privilege('"+x.role+"',p.oid,'EXECUTE') AS intended_execute, EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE') AS public_execute FROM pg_proc p WHERE p.oid=to_regprocedure('"+x.signature+"');"].join("\n")+"\n";
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{need(process.argv.length===3,"USAGE");process.stdout.write(scientificReaderInstallSql(process.argv[2]))}
 catch(e){console.error(/^UV022_SCIENTIFIC_INSTALL_/.test(e?.message??"")?e.message:"UV022_SCIENTIFIC_INSTALL_REFUSED");process.exitCode=2}
}
