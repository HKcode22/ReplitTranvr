-- V0124: opt-in S024 timing admission for an exact signed prospective profile.
-- Legacy manifests and V0087/V0092 entrypoints retain their original 180s.
-- No profile is seeded; no existing queue row or cutoff is changed.
BEGIN;
SET LOCAL lock_timeout='3000ms';
SET LOCAL statement_timeout='15000ms';

DO $preflight$
DECLARE r pg_catalog.pg_roles%ROWTYPE;
BEGIN
 IF current_database()<>'neondb' OR pg_catalog.pg_is_in_recovery()
    OR current_setting('server_version_num')::integer NOT BETWEEN 160000 AND 169999
    OR pg_catalog.to_regclass('clean.phase5_cd_pre_task_v39') IS NULL
    OR pg_catalog.to_regclass('clean.phase5_cd_pre_timing_profile_v39') IS NULL
    OR pg_catalog.to_regprocedure(
      'clean.phase5_cd_claim_signed_roster_v39(text[],text[],text,integer,integer)') IS NULL
    OR pg_catalog.to_regprocedure(
      'clean.phase5_cd_claim_signed_roster_prospective_v39(text[],text[],text,text,text,text,text,text,integer,integer)') IS NOT NULL
    OR pg_catalog.to_regprocedure(
      'clean.phase5_cd_pre_timing_profile_matches_v39(text,text,text,text,text)') IS NOT NULL
    OR pg_catalog.has_table_privilege('phase5_fids_pre_writer_prod_20261107',
      'clean.phase5_cd_pre_timing_profile_v39','SELECT')
    OR pg_catalog.has_table_privilege('phase5_fids_pre_writer_prod_20261107',
      'clean.phase5_cd_pre_timing_profile_v39','INSERT')
 THEN RAISE EXCEPTION 'P5_CD_V0124_EXPECTS_INERT_V0123_PROFILE_AND_V0092'; END IF;
 SELECT * INTO r FROM pg_catalog.pg_roles
  WHERE rolname='phase5_cd_queue_function_owner_v39';
 IF NOT FOUND OR r.rolcanlogin OR r.rolsuper OR r.rolcreaterole OR r.rolcreatedb
    OR r.rolreplication OR r.rolbypassrls
    OR pg_catalog.to_regrole('phase5_fids_pre_writer_prod_20261107') IS NULL
    OR NOT pg_catalog.has_table_privilege(current_user,
      'clean.phase5_cd_pre_timing_profile_v39','SELECT')
 THEN RAISE EXCEPTION 'P5_CD_V0124_QUEUE_OWNER_OR_PROFILE_CUSTODY'; END IF;
END $preflight$;

-- The SECURITY DEFINER queue owner can inspect only the immutable profile
-- catalog. The PRE group receives function execution, never table access.
GRANT SELECT ON clean.phase5_cd_pre_timing_profile_v39
 TO phase5_cd_queue_function_owner_v39;
DO $temporary_set$
DECLARE actor name:=current_user;
BEGIN
 IF NOT (SELECT rolsuper FROM pg_catalog.pg_roles WHERE rolname=actor) THEN
  EXECUTE pg_catalog.format(
   'GRANT phase5_cd_queue_function_owner_v39 TO %I WITH ADMIN FALSE, INHERIT FALSE, SET TRUE',actor);
  IF NOT pg_catalog.pg_has_role(actor,'phase5_cd_queue_function_owner_v39','SET') THEN
   RAISE EXCEPTION 'P5_CD_V0124_TEMPORARY_SET_MEMBERSHIP_UNAVAILABLE';
  END IF;
 END IF;
END $temporary_set$;
GRANT CREATE ON SCHEMA clean TO phase5_cd_queue_function_owner_v39;
SET ROLE phase5_cd_queue_function_owner_v39;

CREATE FUNCTION clean.phase5_cd_pre_timing_profile_matches_v39(
 p_manifest text,p_protocol text,p_policy text,p_review text,p_reviewer text
) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp AS $profile$
 SELECT COALESCE(EXISTS(
  SELECT 1 FROM clean.phase5_cd_pre_timing_profile_v39 p
   WHERE p.manifest_sha256=p_manifest AND p.protocol_sha256=p_protocol
    AND p.policy_sha256=p_policy AND p.review_sha256=p_review
    AND p.reviewer_fingerprint_sha256=p_reviewer
    AND p.t24_early_window_seconds=900 AND p.t6_early_window_seconds=900
    AND p.t90_early_window_seconds=300 AND p.commit_margin_ms=2000
 ),false)
$profile$;

CREATE FUNCTION clean.phase5_cd_claim_signed_roster_prospective_v39(
 p_packet_sha256s text[],p_horizons text[],p_owner text,
 p_manifest text,p_protocol text,p_policy text,p_review text,p_reviewer text,
 p_limit integer DEFAULT 2,p_lease_seconds integer DEFAULT 90
) RETURNS SETOF clean.phase5_cd_pre_task_v39
LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,pg_temp AS $claim$
DECLARE n_sha integer; n_h integer;
BEGIN
 n_sha:=COALESCE(cardinality(p_packet_sha256s),0);
 n_h:=COALESCE(cardinality(p_horizons),0);
 IF n_sha<1 OR n_sha>96 OR n_h<1 OR n_h>3
  OR p_owner IS NULL OR p_owner !~ '^[A-Za-z0-9_.:-]{5,96}$'
  OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 16
  OR p_lease_seconds IS NULL OR p_lease_seconds NOT BETWEEN 15 AND 120
  OR p_manifest IS NULL OR p_manifest !~ '^[a-f0-9]{64}$'
  OR p_protocol IS NULL OR p_protocol !~ '^[a-f0-9]{64}$'
  OR p_policy IS NULL OR p_policy !~ '^[a-f0-9]{64}$'
  OR p_review IS NULL OR p_review !~ '^[a-f0-9]{64}$'
  OR p_reviewer IS NULL OR p_reviewer !~ '^[a-f0-9]{64}$'
  OR array_position(p_packet_sha256s,NULL) IS NOT NULL
  OR array_position(p_horizons,NULL) IS NOT NULL
  OR EXISTS(SELECT 1 FROM unnest(p_packet_sha256s) p(x) WHERE x !~ '^[a-f0-9]{64}$')
  OR EXISTS(SELECT 1 FROM unnest(p_horizons) h(x) WHERE x NOT IN ('T-24h','T-6h','T-90m'))
  OR (SELECT count(DISTINCT x) FROM unnest(p_packet_sha256s) p(x))<>n_sha
  OR (SELECT count(DISTINCT x) FROM unnest(p_horizons) h(x))<>n_h
 THEN RAISE EXCEPTION 'P5_CD_V0124_PROSPECTIVE_CLAIM_ARGUMENTS_INVALID'; END IF;
 IF NOT clean.phase5_cd_pre_timing_profile_matches_v39(
    p_manifest,p_protocol,p_policy,p_review,p_reviewer) THEN
  RAISE EXCEPTION 'P5_CD_V0124_PROSPECTIVE_PROFILE_NOT_INSTALLED_OR_MISMATCHED';
 END IF;
 RETURN QUERY
  WITH selected AS (
   SELECT t.task_id FROM clean.phase5_cd_pre_task_v39 t
   WHERE t.state='READY' AND t.manifest_sha256=p_manifest
    AND t.packet_sha256=ANY(p_packet_sha256s) AND t.horizon=ANY(p_horizons)
    AND t.prediction_cutoff_utc-make_interval(secs=>CASE t.horizon
      WHEN 'T-24h' THEN 900 WHEN 'T-6h' THEN 900 ELSE 300 END)<=clock_timestamp()
    AND t.prediction_cutoff_utc>clock_timestamp()+INTERVAL '2 seconds'
    AND t.source_expires_at_utc>clock_timestamp()
   ORDER BY t.prediction_cutoff_utc,t.task_id
   FOR UPDATE SKIP LOCKED LIMIT p_limit
  )
  UPDATE clean.phase5_cd_pre_task_v39 t
   SET state='CLAIMED',lease_owner=p_owner,
    lease_generation=t.lease_generation+1,
    lease_until_utc=clock_timestamp()+make_interval(secs=>p_lease_seconds)
  FROM selected s WHERE t.task_id=s.task_id
  RETURNING t.*;
END $claim$;

REVOKE ALL ON FUNCTION clean.phase5_cd_pre_timing_profile_matches_v39(
 text,text,text,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION clean.phase5_cd_claim_signed_roster_prospective_v39(
 text[],text[],text,text,text,text,text,text,integer,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION clean.phase5_cd_pre_timing_profile_matches_v39(
 text,text,text,text,text) TO phase5_fids_pre_writer_prod_20261107;
GRANT EXECUTE ON FUNCTION clean.phase5_cd_claim_signed_roster_prospective_v39(
 text[],text[],text,text,text,text,text,text,integer,integer)
 TO phase5_fids_pre_writer_prod_20261107;
RESET ROLE;
REVOKE CREATE ON SCHEMA clean FROM phase5_cd_queue_function_owner_v39;
DO $temporary_reset$
DECLARE actor name:=current_user;
BEGIN
 IF NOT (SELECT rolsuper FROM pg_catalog.pg_roles WHERE rolname=actor) THEN
  EXECUTE pg_catalog.format(
   'REVOKE phase5_cd_queue_function_owner_v39 FROM %I GRANTED BY %I',actor,actor);
  IF pg_catalog.pg_has_role(actor,'phase5_cd_queue_function_owner_v39','SET') THEN
   RAISE EXCEPTION 'P5_CD_V0124_TEMPORARY_SET_MEMBERSHIP_NOT_REVOKED';
  END IF;
 END IF;
END $temporary_reset$;

DO $postflight$
BEGIN
 IF pg_catalog.pg_get_userbyid((SELECT proowner FROM pg_catalog.pg_proc WHERE oid=
      'clean.phase5_cd_claim_signed_roster_prospective_v39(text[],text[],text,text,text,text,text,text,integer,integer)'::regprocedure))
      IS DISTINCT FROM 'phase5_cd_queue_function_owner_v39'
  OR pg_catalog.pg_get_userbyid((SELECT proowner FROM pg_catalog.pg_proc WHERE oid=
      'clean.phase5_cd_pre_timing_profile_matches_v39(text,text,text,text,text)'::regprocedure))
      IS DISTINCT FROM 'phase5_cd_queue_function_owner_v39'
  OR pg_catalog.has_schema_privilege('phase5_cd_queue_function_owner_v39','clean','CREATE')
  OR pg_catalog.has_table_privilege('phase5_fids_pre_writer_prod_20261107',
      'clean.phase5_cd_pre_timing_profile_v39','SELECT')
  OR pg_catalog.has_table_privilege('phase5_fids_pre_writer_prod_20261107',
      'clean.phase5_cd_pre_timing_profile_v39','INSERT')
  OR NOT pg_catalog.has_function_privilege('phase5_fids_pre_writer_prod_20261107',
      'clean.phase5_cd_claim_signed_roster_prospective_v39(text[],text[],text,text,text,text,text,text,integer,integer)','EXECUTE')
  OR NOT pg_catalog.has_function_privilege('phase5_fids_pre_writer_prod_20261107',
      'clean.phase5_cd_pre_timing_profile_matches_v39(text,text,text,text,text)','EXECUTE')
  OR EXISTS(SELECT 1 FROM pg_catalog.pg_proc fn
    CROSS JOIN LATERAL pg_catalog.aclexplode(COALESCE(fn.proacl,pg_catalog.acldefault('f',fn.proowner))) a
    WHERE fn.oid IN (
     'clean.phase5_cd_claim_signed_roster_prospective_v39(text[],text[],text,text,text,text,text,text,integer,integer)'::regprocedure,
     'clean.phase5_cd_pre_timing_profile_matches_v39(text,text,text,text,text)'::regprocedure)
     AND a.grantee=0 AND a.privilege_type='EXECUTE')
 THEN RAISE EXCEPTION 'P5_CD_V0124_PROFILE_FUNCTION_OWNER_OR_ACL_POSTFLIGHT'; END IF;
END $postflight$;
COMMIT;
