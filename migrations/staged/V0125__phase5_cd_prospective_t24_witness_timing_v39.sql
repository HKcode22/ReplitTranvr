-- V0125: bind the existing independent T24 witness to the exact installed
-- V0124 prospective manifest and its already committed Stage14 admission.
-- Staged only. No seed, queue mutation, provider, new role or historic retime.
BEGIN;
SET LOCAL lock_timeout='3000ms';
SET LOCAL statement_timeout='15000ms';
DO $preflight$
DECLARE r pg_catalog.pg_roles%ROWTYPE;
BEGIN
 IF current_database()<>'neondb' OR pg_is_in_recovery()
 OR current_setting('server_version_num')::integer NOT BETWEEN 160000 AND 169999
 OR to_regprocedure('clean.phase5_cd_pre_timing_profile_matches_v39(text,text,text,text,text)') IS NULL
 OR to_regprocedure('clean.phase5_t24_witness_before_insert_v39()') IS NULL
 OR to_regprocedure('clean.phase5_cd_t24_witness_profile_v39(bigint,text)') IS NOT NULL
 OR to_regclass('clean.phase5_cd_pre_admission_receipt_v39') IS NULL
 THEN RAISE EXCEPTION 'P5_CD_V0125_EXACT_PRIOR_PROFILE_AND_WITNESS_REQUIRED'; END IF;
 SELECT * INTO r FROM pg_catalog.pg_roles WHERE rolname='phase5_cd_queue_function_owner_v39';
 IF NOT FOUND OR r.rolcanlogin OR r.rolsuper OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls
 OR NOT EXISTS(SELECT 1 FROM pg_catalog.pg_roles WHERE rolname='phase5_fids_t24_witness_prod_20261107' AND NOT rolcanlogin AND NOT rolsuper AND NOT rolbypassrls)
 OR has_table_privilege('phase5_fids_t24_witness_prod_20261107','clean.phase5_cd_pre_timing_profile_v39','SELECT')
 THEN RAISE EXCEPTION 'P5_CD_V0125_RESTRICTED_EXISTING_ROLES_REQUIRED'; END IF;
END $preflight$;
-- Reuse the existing NOLOGIN queue owner: metadata only, never raw FIDS.
GRANT SELECT ON clean.phase5_cd_pre_admission_receipt_v39 TO phase5_cd_queue_function_owner_v39;
DO $temporary$
DECLARE actor name:=current_user;
BEGIN
 IF NOT (SELECT rolsuper FROM pg_catalog.pg_roles WHERE rolname=actor) THEN
  EXECUTE pg_catalog.format('GRANT phase5_cd_queue_function_owner_v39 TO %I WITH ADMIN FALSE, INHERIT FALSE, SET TRUE',actor);
  IF NOT pg_catalog.pg_has_role(actor,'phase5_cd_queue_function_owner_v39','SET') THEN
   RAISE EXCEPTION 'P5_CD_V0125_TEMPORARY_SET_UNAVAILABLE';
  END IF;
 END IF;
END $temporary$;
GRANT CREATE ON SCHEMA clean TO phase5_cd_queue_function_owner_v39;
SET ROLE phase5_cd_queue_function_owner_v39;
CREATE FUNCTION clean.phase5_cd_t24_witness_profile_v39(p_snapshot bigint,p_manifest text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $profile$
 SELECT p.policy_sha256||':'||p.review_sha256||':'||p.reviewer_fingerprint_sha256
 FROM clean.flight_snapshots s
 JOIN clean.phase5_cd_pre_task_v39 t ON t.flight_instance_id=s.flight_instance_id AND t.horizon='T-24h'
 JOIN clean.phase5_cd_pre_admission_receipt_v39 a ON a.task_id=t.task_id
 JOIN clean.phase5_cd_pre_timing_profile_v39 p ON p.manifest_sha256=t.manifest_sha256
 WHERE s.id=p_snapshot AND s.horizon='T-24h' AND s.prediction_state='PRE_DEPARTURE'
 AND t.manifest_sha256=p_manifest AND a.manifest_sha256=t.manifest_sha256
 AND t.selected_native_t_utc=s.selected_t_milestone_utc AND a.selected_native_t_utc=t.selected_native_t_utc
 AND t.prediction_cutoff_utc=s.prediction_cutoff_utc AND a.prediction_cutoff_utc=t.prediction_cutoff_utc
 AND t.source_population_query_id=s.population_query_id::text AND a.source_population_query_id=t.source_population_query_id
 AND t.source_response_sha256=s.fids_response_hash AND a.source_response_sha256=t.source_response_sha256
 AND a.flight_instance_id=t.flight_instance_id AND a.horizon=t.horizon
 AND a.packet_sha256=t.packet_sha256 AND a.source_rights_sha256=t.reviewed_source_rights_sha256
 AND a.lease_generation=t.lease_generation
 AND ((t.state='WRITE_STARTED_UNKNOWN' AND t.lease_owner=a.lease_owner)
      OR (t.state='VERIFIED_ON_TIME' AND t.verified_snapshot_id=s.id))
 AND p.created_at_utc<=a.admitted_at_utc
 AND a.admitted_at_utc>=s.prediction_cutoff_utc-interval '15 minutes'
 AND a.admitted_at_utc<s.prediction_cutoff_utc-interval '2 seconds'
 AND s.created_at<s.prediction_cutoff_utc
 AND p.t24_early_window_seconds=900 AND p.commit_margin_ms=2000
$profile$;
REVOKE ALL ON FUNCTION clean.phase5_cd_t24_witness_profile_v39(bigint,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION clean.phase5_cd_t24_witness_profile_v39(bigint,text)
 TO phase5_fids_t24_witness_prod_20261107;
RESET ROLE;
REVOKE CREATE ON SCHEMA clean FROM phase5_cd_queue_function_owner_v39;
DO $temporary_reset$
DECLARE actor name:=current_user;
BEGIN
 IF NOT (SELECT rolsuper FROM pg_catalog.pg_roles WHERE rolname=actor) THEN
  EXECUTE pg_catalog.format('REVOKE phase5_cd_queue_function_owner_v39 FROM %I GRANTED BY %I',actor,actor);
  IF pg_catalog.pg_has_role(actor,'phase5_cd_queue_function_owner_v39','SET') THEN
   RAISE EXCEPTION 'P5_CD_V0125_TEMPORARY_SET_NOT_REVOKED';
  END IF;
 END IF;
END $temporary_reset$;
-- Keep the existing native or V0111 conditional witness predicates, role,
-- original-source checks, immutable columns and database-stamped clock.
-- Only an exact admitted, profile-bound committed PRE can use 15 minutes.
DO $witness$
DECLARE olddef text; newdef text;
 oldselect constant text:='SELECT b.query_digest,b.rights_review_sha256';
 newselect constant text:='SELECT b.query_digest,b.rights_review_sha256,b.manifest_sha256';
 oldwindow constant text:='v_now<s.prediction_cutoff_utc-interval ''3 minutes''';
 newwindow constant text:='v_now<s.prediction_cutoff_utc-make_interval(secs=>CASE WHEN clean.phase5_cd_t24_witness_profile_v39(s.id,q.manifest_sha256) IS NULL THEN 180 ELSE 900 END)';
BEGIN
 SELECT pg_get_functiondef('clean.phase5_t24_witness_before_insert_v39()'::regprocedure) INTO olddef;
 IF olddef IS NULL OR (length(olddef)-length(replace(olddef,oldselect,'')))<>length(oldselect)
 OR (length(olddef)-length(replace(olddef,oldwindow,'')))<>length(oldwindow)
 OR position('phase5_cd_t24_witness_profile_v39' in olddef)>0
 THEN RAISE EXCEPTION 'P5_CD_V0125_EXACT_WITNESS_PREDECESSOR_REQUIRED'; END IF;
 newdef:=replace(replace(olddef,oldselect,newselect),oldwindow,newwindow);
 EXECUTE newdef;
END $witness$;
DO $postflight$
BEGIN
 IF pg_get_userbyid((SELECT proowner FROM pg_proc WHERE oid='clean.phase5_cd_t24_witness_profile_v39(bigint,text)'::regprocedure))<>'phase5_cd_queue_function_owner_v39'
 OR has_schema_privilege('phase5_cd_queue_function_owner_v39','clean','CREATE')
 OR has_table_privilege('phase5_fids_t24_witness_prod_20261107','clean.phase5_cd_pre_timing_profile_v39','SELECT')
 OR has_table_privilege('phase5_fids_t24_witness_prod_20261107','clean.phase5_cd_pre_admission_receipt_v39','SELECT')
 OR NOT has_function_privilege('phase5_fids_t24_witness_prod_20261107','clean.phase5_cd_t24_witness_profile_v39(bigint,text)','EXECUTE')
 OR EXISTS(SELECT 1 FROM pg_proc f CROSS JOIN LATERAL aclexplode(COALESCE(f.proacl,acldefault('f',f.proowner))) x WHERE f.oid='clean.phase5_cd_t24_witness_profile_v39(bigint,text)'::regprocedure AND x.grantee=0 AND x.privilege_type='EXECUTE')
 THEN RAISE EXCEPTION 'P5_CD_V0125_PROFILE_WITNESS_ACL_POSTFLIGHT'; END IF;
END $postflight$;
COMMIT;
