-- STAGED prospective W068 only. No grants, runtime activation or provider.
-- UV021: installing a provably inaccessible new interface does not require
-- disabling the existing study. Serialize with authorization changes, keep
-- all existing guards, and refuse any unexpected default EXECUTE grant.
-- Reuse V0083 immutable physical identity, existing caps and V0104 STOP.
BEGIN;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='30s';
LOCK TABLE clean.adb_phase6_authorization IN SHARE ROW EXCLUSIVE MODE;
DO $preflight$
BEGIN
 IF pg_is_in_recovery() OR current_setting('server_version_num')::integer NOT BETWEEN 160000 AND 169999
 OR current_setting('session_replication_role')<>'origin'
 OR (SELECT count(*) FROM clean.adb_phase6_authorization WHERE enabled)>1
 OR EXISTS(SELECT 1 FROM clean.adb_phase6_authorization WHERE enabled AND revoked_at_utc IS NOT NULL)
 OR to_regprocedure('clean.reserve_phase5_detached_post_once_v39(text,text,text,text,text,text,text,text,timestamptz,timestamptz)') IS NOT NULL
 OR NOT EXISTS(SELECT 1 FROM pg_proc WHERE oid=to_regprocedure('clean.reserve_phase5_other_rest_once_v39(text,text,text,text,text,text)') AND prosecdef AND pg_get_userbyid(proowner)=current_user)
 OR NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass('clean.phase5_other_rest_reviewed_call_v39') AND tgname='p5_other_reviewed_immutable' AND tgenabled IN ('O','A'))
 OR NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass('clean.phase5_other_rest_physical_reservation_v39') AND tgname='a00_phase5_other_physical_rest_live_guard_v39' AND tgenabled IN ('O','A'))
 THEN RAISE EXCEPTION 'P5_DETACHED_POST_STAGE_EXPECTS_INERT_PG16_OWNER_V0083_V0104'; END IF;
END $preflight$;

CREATE FUNCTION clean.reserve_phase5_detached_post_once_v39(
 p_manifest text,p_request text,p_run text,p_rights text,p_price text,p_token text,
 p_context text,p_budget text,p_start timestamptz,p_end timestamptz
) RETURNS timestamptz LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp AS $reserve$
DECLARE c clean.phase5_other_rest_reviewed_call_v39%ROWTYPE;
BEGIN
 IF p_context IS NULL OR p_context !~ '^[0-9a-f]{64}$'
 OR p_budget IS NULL OR p_budget !~ '^[0-9a-f]{64}$'
 OR p_start IS NULL OR p_end IS NULL OR p_start>p_end
 OR (p_start AT TIME ZONE 'UTC')::date<>(p_end AT TIME ZONE 'UTC')::date
 THEN RAISE EXCEPTION 'P5_DETACHED_POST_CONTEXT_INPUT'; END IF;
 -- Match V0083 lock ordering: cycle before immutable reviewed call.
 PERFORM 1 FROM clean.phase5_fids_cycle_budget_v39 WHERE manifest_sha256=p_manifest FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'P5_DETACHED_POST_CYCLE_MISSING'; END IF;
 SELECT * INTO c FROM clean.phase5_other_rest_reviewed_call_v39
 WHERE manifest_sha256=p_manifest AND request_sha256=p_request FOR UPDATE;
 IF NOT FOUND OR c.rest_category<>'OUTCOME_REST_UNIT_BUDGET'
 OR c.source_query_digest IS NOT NULL OR c.api_units_per_get<>2
 OR c.github_run_id IS DISTINCT FROM p_run
 OR c.rights_review_sha256 IS DISTINCT FROM p_rights
 OR c.provider_price_sha256 IS DISTINCT FROM p_price
 OR c.reviewed_request_context_sha256 IS DISTINCT FROM p_context
 OR c.reviewed_category_budget_sha256 IS DISTINCT FROM p_budget
 OR c.earliest_dispatch_utc IS DISTINCT FROM p_start
 OR c.hard_latest_dispatch_utc IS DISTINCT FROM p_end
 OR c.planned_charge_day_utc IS DISTINCT FROM (p_start AT TIME ZONE 'UTC')::date
 THEN RAISE EXCEPTION 'P5_DETACHED_POST_REVIEWED_CALL_CONTEXT_MISMATCH'; END IF;
 -- The existing function remains the sole mutation path. No new replay key,
 -- independent budget counter, bypass of actual DB clock or retention STOP.
 RETURN clean.reserve_phase5_other_rest_once_v39(p_manifest,p_request,p_run,p_rights,p_price,p_token);
END $reserve$;
REVOKE ALL ON FUNCTION clean.reserve_phase5_detached_post_once_v39(text,text,text,text,text,text,text,text,timestamptz,timestamptz) FROM PUBLIC;
-- PostgreSQL default privileges may include explicit grants besides PUBLIC.
-- Inspect the actual new ACL inside the same DDL transaction. Any nonowner
-- EXECUTE grantee aborts the entire installation; no grants or old-object
-- permissions are changed to make the test pass.
DO $acl$
BEGIN
 IF NOT EXISTS(
  SELECT 1 FROM pg_proc p
  WHERE p.oid=to_regprocedure('clean.reserve_phase5_detached_post_once_v39(text,text,text,text,text,text,text,text,timestamptz,timestamptz)')
  AND p.prosecdef AND pg_get_userbyid(p.proowner)=current_user
  AND NOT EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
   WHERE a.privilege_type='EXECUTE' AND a.grantee<>p.proowner)
 ) THEN RAISE EXCEPTION 'P5_DETACHED_POST_STAGE_UNEXPECTED_EXECUTE_GRANT'; END IF;
END $acl$;
-- No production role receives EXECUTE here. Exact independently reviewed
-- function/actor commissioning is separate from this inert migration.
COMMIT;
