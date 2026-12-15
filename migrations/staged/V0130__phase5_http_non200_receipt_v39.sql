-- STAGED ONLY. F003/F017/W063/F048/S018. Existing immutable physical
-- reservation remains the sole authority. No new paid queue or grant.
BEGIN;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='30s';
DO $preflight$
BEGIN
 IF current_database()<>'neondb' OR pg_is_in_recovery()
 OR current_setting('server_version_num')::int NOT BETWEEN 160000 AND 169999
 OR current_user<>session_user OR current_user NOT IN ('neondb_owner','postgres')
 OR to_regclass('clean.phase5_fids_physical_attempt_v39') IS NULL
 OR to_regclass('clean.phase5_other_rest_physical_reservation_v39') IS NULL
 OR to_regclass('clean.phase5_fids_original_binding_v39') IS NULL
 OR to_regclass('clean.phase5_http_non200_receipt_v39') IS NOT NULL
 THEN RAISE EXCEPTION 'P5_HTTP_RECEIPT_PREDECESSOR'; END IF;
END $preflight$;
CREATE TABLE clean.phase5_http_non200_receipt_v39(
 source_reservation_sha256 text REFERENCES clean.phase5_fids_physical_attempt_v39(reservation_sha256),
 post_reservation_sha256 text REFERENCES clean.phase5_other_rest_physical_reservation_v39(reservation_sha256),
 reservation_sha256 text GENERATED ALWAYS AS (coalesce(source_reservation_sha256,post_reservation_sha256)) STORED PRIMARY KEY,
 http_status integer NOT NULL CHECK(http_status BETWEEN 100 AND 599 AND http_status<>200),
 recorded_at_utc timestamptz NOT NULL DEFAULT clock_timestamp(),
 CHECK(num_nonnulls(source_reservation_sha256,post_reservation_sha256)=1)
);
REVOKE ALL ON clean.phase5_http_non200_receipt_v39 FROM PUBLIC;
-- No body, airport, flight, source bytes, feature, or additional scientific
-- mapping. Existing operational-ledger metadata lifetime needs reviewed
-- scope; this migration does not authorize extending any raw retention.
CREATE TRIGGER phase5_http_non200_immutable_v39 BEFORE UPDATE ON clean.phase5_http_non200_receipt_v39
 FOR EACH ROW EXECUTE FUNCTION clean.phase5_fids_attempt_immutable_v39();
CREATE FUNCTION clean.record_phase5_http_non200_v39(p_kind text,p_reservation text,p_request text,p_status integer)
RETURNS timestamptz LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp AS $receipt$
DECLARE v_reserved timestamptz; v_at timestamptz;
BEGIN
 IF p_kind IS NULL OR p_kind NOT IN ('SOURCE','POST')
 OR p_reservation IS NULL OR p_reservation !~ '^[a-f0-9]{64}$'
 OR p_request IS NULL OR p_request !~ '^[a-f0-9]{64}$'
 OR p_status IS NULL OR p_status NOT BETWEEN 100 AND 599 OR p_status=200
 THEN RAISE EXCEPTION 'P5_HTTP_RECEIPT_SCOPE'; END IF;
 IF p_kind='SOURCE' THEN
  IF session_user<>'phase5_p5_source_login_20261108' OR current_setting('role')<>'phase5_fids_source_prod_20261107'
  THEN RAISE EXCEPTION 'P5_HTTP_RECEIPT_WRITER'; END IF;
  SELECT committed_at_utc INTO v_reserved FROM clean.phase5_fids_physical_attempt_v39
   WHERE reservation_sha256=p_reservation AND query_digest=p_request AND physical_attempt_number=1 AND charged_reserved_units=2;
  IF v_reserved IS NULL OR EXISTS(SELECT 1 FROM clean.phase5_fids_original_binding_v39 WHERE reservation_sha256=p_reservation)
  THEN RAISE EXCEPTION 'P5_HTTP_RECEIPT_CONTRADICTORY_OR_UNRESERVED'; END IF;
 ELSE
  IF session_user<>'phase5_p5_other_rest_reserve_login_20261110' OR current_setting('role')<>'phase5_other_rest_reserve_prod_20261108'
  THEN RAISE EXCEPTION 'P5_HTTP_RECEIPT_WRITER'; END IF;
  SELECT reserved_at_utc INTO v_reserved FROM clean.phase5_other_rest_physical_reservation_v39
   WHERE reservation_sha256=p_reservation AND request_sha256=p_request AND rest_category='OUTCOME_REST_UNIT_BUDGET' AND approved_api_units=2;
  IF v_reserved IS NULL OR EXISTS(SELECT 1 FROM clean.fids_query_response WHERE raw_payload->>'phase5PostReservationSha256'=p_reservation)
  THEN RAISE EXCEPTION 'P5_HTTP_RECEIPT_CONTRADICTORY_OR_UNRESERVED'; END IF;
 END IF;
 v_at:=clock_timestamp();
 IF v_at<v_reserved THEN RAISE EXCEPTION 'P5_HTTP_RECEIPT_CLOCK'; END IF;
 INSERT INTO clean.phase5_http_non200_receipt_v39(source_reservation_sha256,post_reservation_sha256,http_status,recorded_at_utc)
 VALUES(CASE WHEN p_kind='SOURCE' THEN p_reservation END,CASE WHEN p_kind='POST' THEN p_reservation END,p_status,v_at);
 RETURN v_at;
END $receipt$;
CREATE FUNCTION clean.read_phase5_http_non200_v39(p_kind text,p_reservation text,p_request text)
RETURNS TABLE(http_status integer,recorded_at_utc timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $read$
BEGIN
 IF session_user<>'phase5_p5_source_login_20261108' OR current_setting('role')<>'phase5_fids_source_prod_20261107'
 OR p_kind IS NULL OR p_kind NOT IN ('SOURCE','POST')
 OR p_reservation IS NULL OR p_reservation !~ '^[a-f0-9]{64}$'
 OR p_request IS NULL OR p_request !~ '^[a-f0-9]{64}$'
 THEN RAISE EXCEPTION 'P5_HTTP_RECEIPT_READER'; END IF;
 IF p_kind='SOURCE' THEN
  RETURN QUERY SELECT r.http_status,r.recorded_at_utc FROM clean.phase5_http_non200_receipt_v39 r
   JOIN clean.phase5_fids_physical_attempt_v39 a ON a.reservation_sha256=r.source_reservation_sha256
   WHERE r.reservation_sha256=p_reservation AND a.query_digest=p_request
    AND NOT EXISTS(SELECT 1 FROM clean.phase5_fids_original_binding_v39 b WHERE b.reservation_sha256=p_reservation);
 ELSE
  RETURN QUERY SELECT r.http_status,r.recorded_at_utc FROM clean.phase5_http_non200_receipt_v39 r
   JOIN clean.phase5_other_rest_physical_reservation_v39 a ON a.reservation_sha256=r.post_reservation_sha256
   WHERE r.reservation_sha256=p_reservation AND a.request_sha256=p_request AND a.rest_category='OUTCOME_REST_UNIT_BUDGET'
    AND NOT EXISTS(SELECT 1 FROM clean.fids_query_response q WHERE q.raw_payload->>'phase5PostReservationSha256'=p_reservation);
 END IF;
END $read$;
REVOKE ALL ON FUNCTION clean.record_phase5_http_non200_v39(text,text,text,integer),clean.read_phase5_http_non200_v39(text,text,text) FROM PUBLIC;
-- F048 read-only restart: prove the immutable original POST reservation
-- AND the exact independently reviewed context without granting the source
-- actor raw SELECT on the other REST ledger. This is not a dispatch grant.
CREATE FUNCTION clean.read_phase5_detached_reservation_proof_v39(
 p_manifest text,p_request text,p_run text,p_rights text,p_price text,p_token text,
 p_context text,p_budget text,p_start timestamptz,p_end timestamptz)
RETURNS timestamptz LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp AS $proof$
DECLARE v_at timestamptz;
BEGIN
 IF session_user<>'phase5_p5_source_login_20261108' OR current_setting('role')<>'phase5_fids_source_prod_20261107'
 OR p_manifest IS NULL OR p_manifest !~ '^[a-f0-9]{64}$'
 OR p_request IS NULL OR p_request !~ '^[a-f0-9]{64}$'
 OR p_rights IS NULL OR p_rights !~ '^[a-f0-9]{64}$'
 OR p_price IS NULL OR p_price !~ '^[a-f0-9]{64}$'
 OR p_token IS NULL OR p_token !~ '^[a-f0-9]{64}$'
 OR p_context IS NULL OR p_context !~ '^[a-f0-9]{64}$'
 OR p_budget IS NULL OR p_budget !~ '^[a-f0-9]{64}$'
 OR p_run IS NULL OR p_run !~ '^[0-9]{5,25}$' OR p_run='00000'
 OR p_start IS NULL OR p_end IS NULL OR p_start>=p_end
 OR (p_start AT TIME ZONE 'UTC')::date<>(p_end AT TIME ZONE 'UTC')::date
 THEN RAISE EXCEPTION 'P5_DETACHED_RESTART_SCOPE'; END IF;
 SELECT a.reserved_at_utc INTO v_at
 FROM clean.phase5_other_rest_physical_reservation_v39 a
 JOIN clean.phase5_other_rest_reviewed_call_v39 c
 ON c.manifest_sha256=a.manifest_sha256 AND c.request_sha256=a.request_sha256
 WHERE a.reservation_sha256=p_token AND a.manifest_sha256=p_manifest
 AND a.request_sha256=p_request AND a.github_run_id=p_run
 AND a.rest_category='OUTCOME_REST_UNIT_BUDGET' AND a.approved_api_units=2
 AND a.rights_review_sha256=p_rights AND a.provider_price_sha256=p_price
 AND a.charged_utc_date=(p_start AT TIME ZONE 'UTC')::date
 AND a.reserved_at_utc>=p_start AND a.reserved_at_utc<p_end
 AND c.rest_category='OUTCOME_REST_UNIT_BUDGET' AND c.source_query_digest IS NULL
 AND c.api_units_per_get=2 AND c.github_run_id=p_run
 AND c.rights_review_sha256=p_rights AND c.provider_price_sha256=p_price
 AND c.reviewed_request_context_sha256=p_context
 AND c.reviewed_category_budget_sha256=p_budget
 AND c.earliest_dispatch_utc=p_start AND c.hard_latest_dispatch_utc=p_end
 AND c.planned_charge_day_utc=(p_start AT TIME ZONE 'UTC')::date
 AND NOT (EXISTS(SELECT 1 FROM clean.phase5_http_non200_receipt_v39 h WHERE h.post_reservation_sha256=p_token)
  AND EXISTS(SELECT 1 FROM clean.fids_query_response q WHERE q.raw_payload->>'phase5PostReservationSha256'=p_token));
 RETURN v_at;
END $proof$;
REVOKE ALL ON FUNCTION clean.read_phase5_detached_reservation_proof_v39(text,text,text,text,text,text,text,text,timestamptz,timestamptz) FROM PUBLIC;
-- Read-only current admission for the replacement SOURCE child. The
-- existing V0104 atomic guard remains authoritative at INSERT. Recheck
-- its AUTH/deletion predicates after reservation without exposing owner
-- tables. No raw content, extra attempt, or new actor.
CREATE FUNCTION clean.read_phase5_source_live_admission_v39(
 p_manifest text,p_rights text,p_query text,p_run text)
RETURNS boolean LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp AS $live$
DECLARE v_at timestamptz;
BEGIN
 IF session_user<>'phase5_p5_source_login_20261108' OR current_setting('role')<>'phase5_fids_source_prod_20261107'
 OR p_manifest IS NULL OR p_manifest !~ '^[0-9a-f]{64}
-- SOURCE/POST_RESERVE and read to SOURCE. Production commissioning must
-- verify exact function bodies/ACL/metadata rights.
COMMIT;

 OR p_rights IS NULL OR p_rights !~ '^[0-9a-f]{64}
-- SOURCE/POST_RESERVE and read to SOURCE. Production commissioning must
-- verify exact function bodies/ACL/metadata rights.
COMMIT;

 OR p_query IS NULL OR p_query !~ '^[0-9a-f]{64}
-- SOURCE/POST_RESERVE and read to SOURCE. Production commissioning must
-- verify exact function bodies/ACL/metadata rights.
COMMIT;

 OR p_run IS NULL OR p_run !~ '^[0-9]{5,25}
-- SOURCE/POST_RESERVE and read to SOURCE. Production commissioning must
-- verify exact function bodies/ACL/metadata rights.
COMMIT;
 OR p_run='00000'
 THEN RETURN false; END IF;
 v_at:=clock_timestamp();
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_trigger t
  WHERE t.tgrelid='clean.phase5_fids_physical_attempt_v39'::regclass
    AND t.tgname='a00_phase5_fids_physical_rest_live_guard_v39'
    AND t.tgfoid='clean.phase5_physical_rest_live_guard_v39()'::regprocedure
    AND t.tgenabled IN ('O','A') AND t.tgtype=7)
 THEN RETURN false; END IF;
 RETURN EXISTS(SELECT 1 FROM clean.adb_phase6_authorization a
  WHERE a.singleton_key AND a.enabled AND a.revoked_at_utc IS NULL AND a.manifest_sha256=p_manifest)
 AND NOT EXISTS(SELECT 1 FROM clean.adb_incident_stop WHERE cause='deletion' AND NOT resolved)
 AND NOT EXISTS(SELECT 1 FROM clean.fids_query_response r
  WHERE r.raw_payload IS NOT NULL AND (r.raw_expired_at_utc IS NOT NULL OR r.raw_persisted_at_utc<=v_at-interval '24 hours'))
 AND EXISTS(SELECT 1 FROM clean.phase5_fids_allowed_query_v39 q
  WHERE q.manifest_sha256=p_manifest AND q.rights_review_sha256=p_rights
    AND q.query_digest=p_query AND q.hard_latest_dispatch_utc>v_at
    AND ((q.state='PREPARED' AND q.github_run_id='00000' AND q.last_reserved_attempt=0)
      OR (q.state='ACTIVE' AND q.github_run_id=p_run AND q.last_reserved_attempt IN (0,1))));
END $live$;
REVOKE ALL ON FUNCTION clean.read_phase5_source_live_admission_v39(text,text,text,text) FROM PUBLIC;
-- No runtime EXECUTE here. Disposable tests alone grant record to
-- SOURCE/POST_RESERVE and read to SOURCE. Production commissioning must
-- verify exact function bodies/ACL/metadata rights.
COMMIT;
