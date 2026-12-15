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
-- No runtime EXECUTE here. Disposable tests alone grant record to
-- SOURCE/POST_RESERVE and read to SOURCE. Production commissioning must
-- verify exact function bodies/ACL/metadata rights.
COMMIT;
