-- I244/T241 inert conditional ADS-B candidate custody; NOT certified movement.
-- No role grants, installation, scheduler, production traffic or label promotion.
-- Commission only with independently authenticated scope and approved expiry,
-- including backups/PITR. Never store full source packets or unrelated aircraft.
BEGIN;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='15s';
CREATE TABLE phase6_private.adsb_candidate_batch_v39(
 request_receipt_sha256 text PRIMARY KEY REFERENCES phase6_private.adsb_study_request_v39(receipt_sha256),
 receipt_sha256 text NOT NULL UNIQUE CHECK(receipt_sha256~'^[a-f0-9]{64}$'),
 candidate_count integer NOT NULL CHECK(candidate_count BETWEEN 1 AND 20000),
 committed_at_utc timestamptz NOT NULL
);
CREATE TABLE phase6_private.adsb_conditional_candidate_v39(
 request_receipt_sha256 text NOT NULL REFERENCES phase6_private.adsb_candidate_batch_v39(request_receipt_sha256),
 flight_instance_id text NOT NULL CHECK(flight_instance_id~'^leg:g5a:[a-f0-9]{64}$'),
 population_query_id uuid NOT NULL,
 original_response_sha256 text NOT NULL CHECK(original_response_sha256~'^[a-f0-9]{64}$'),
 assignment_evidence_sha256 text NOT NULL CHECK(assignment_evidence_sha256~'^[a-f0-9]{64}$'),
 observation_utc timestamptz NOT NULL,
 available_at_utc timestamptz NOT NULL,
 expires_at_utc timestamptz NOT NULL,
 latitude double precision NOT NULL CHECK(latitude BETWEEN -90 AND 90),
 longitude double precision NOT NULL CHECK(longitude BETWEEN -180 AND 180),
 altitude_baro_ft double precision CHECK(altitude_baro_ft BETWEEN -2000 AND 100000),
 groundspeed_kt double precision CHECK(groundspeed_kt BETWEEN 0 AND 1500),
 ground_state text NOT NULL CHECK(ground_state IN ('GROUND_REPORTED','NOT_GROUND_REPORTED','UNKNOWN')),
 PRIMARY KEY(request_receipt_sha256,flight_instance_id),
 CHECK(observation_utc<=available_at_utc AND available_at_utc-observation_utc<=interval '2 minutes'),
 CHECK(expires_at_utc>available_at_utc AND expires_at_utc<=available_at_utc+interval '24 hours')
);
CREATE INDEX adsb_conditional_candidate_expiry_v39 ON phase6_private.adsb_conditional_candidate_v39(expires_at_utc);
CREATE FUNCTION phase6_private.adsb_candidate_commit_v39(
 p_manifest text,p_review text,p_area text,p_slot timestamptz,p_day date,p_max integer,
 p_request text,p_fids_rights text,p_rows jsonb
) RETURNS TABLE(receipt_sha256 text,candidate_count integer)
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp SET lock_timeout='2s'
AS $fn$
DECLARE v_now timestamptz;v_count integer;v_receipt text;
BEGIN
 -- Serialize against request settlement; no second commit after uncertain ACK.
 PERFORM pg_catalog.pg_advisory_xact_lock(613926,1);
 v_now:=clock_timestamp();
 IF p_fids_rights IS NULL OR p_fids_rights!~'^[a-f0-9]{64}$'
 OR jsonb_typeof(p_rows) IS DISTINCT FROM 'array' THEN RETURN;END IF;
 v_count:=jsonb_array_length(p_rows);
 IF v_count<1 OR v_count>20000 OR octet_length(p_rows::text)>8000000
 OR phase6_private.adsb_study_verify_reservation_v39(p_manifest,p_review,p_area,p_slot,p_day,p_max,p_request) IS DISTINCT FROM true
 OR EXISTS(SELECT 1 FROM phase6_private.adsb_candidate_batch_v39 x WHERE x.request_receipt_sha256=p_request)
 THEN RETURN;END IF;
 -- Every candidate must independently match a live original/member and its
 -- existing custody deadline. The scoped application verifies original-body
 -- assignment, ODbL/FIDS rights and independent scope before calling.
 IF EXISTS(
  SELECT 1 FROM jsonb_to_recordset(p_rows) AS x(
   flight_instance_id text,population_query_id uuid,original_response_sha256 text,assignment_evidence_sha256 text,
   observation_utc timestamptz,available_at_utc timestamptz,expires_at_utc timestamptz,
   latitude double precision,longitude double precision,altitude_baro_ft double precision,groundspeed_kt double precision,ground_state text)
  WHERE x.flight_instance_id IS NULL OR x.flight_instance_id!~'^leg:g5a:[a-f0-9]{64}$'
   OR x.original_response_sha256 IS NULL OR x.original_response_sha256!~'^[a-f0-9]{64}$'
   OR x.assignment_evidence_sha256 IS NULL OR x.assignment_evidence_sha256!~'^[a-f0-9]{64}$'
   OR x.available_at_utc IS NULL OR x.observation_utc IS NULL OR x.expires_at_utc IS NULL
   OR NOT isfinite(x.available_at_utc) OR NOT isfinite(x.observation_utc) OR NOT isfinite(x.expires_at_utc)
   OR x.available_at_utc<p_slot OR x.available_at_utc>v_now OR x.observation_utc>x.available_at_utc
   OR x.available_at_utc-x.observation_utc>interval '2 minutes'
   OR x.expires_at_utc<=v_now OR x.expires_at_utc>x.available_at_utc+interval '24 hours'
   OR x.latitude IS NULL OR NOT(x.latitude BETWEEN -90 AND 90)
   OR x.longitude IS NULL OR NOT(x.longitude BETWEEN -180 AND 180)
   OR (x.altitude_baro_ft IS NOT NULL AND NOT(x.altitude_baro_ft BETWEEN -2000 AND 100000))
   OR (x.groundspeed_kt IS NOT NULL AND NOT(x.groundspeed_kt BETWEEN 0 AND 1500))
   OR x.ground_state IS NULL OR x.ground_state NOT IN ('GROUND_REPORTED','NOT_GROUND_REPORTED','UNKNOWN')
   OR NOT EXISTS(
    SELECT 1 FROM clean.phase5_fids_original_binding_v39 b
    JOIN clean.fids_query_response r ON r.population_query_id=b.population_query_id AND r.response_hash=b.response_hash
    JOIN clean.flight_population f ON f.population_query_id=b.population_query_id AND f.response_hash=b.response_hash
    WHERE b.manifest_sha256=p_manifest AND b.rights_review_sha256=p_fids_rights
     AND b.population_query_id=x.population_query_id AND b.response_hash=x.original_response_sha256
     AND b.bound_at_utc<=x.observation_utc AND b.source_expires_at_utc>=x.expires_at_utc
     AND r.raw_expired_at_utc IS NULL AND r.raw_payload IS NOT NULL
     AND r.raw_persisted_at_utc>v_now-interval '24 hours'
     AND r.raw_persisted_at_utc+interval '24 hours'>=x.expires_at_utc
     AND f.analytic_identity_id=x.flight_instance_id AND f.canonical_flight_instance_id=x.flight_instance_id
     AND f.codeshare_resolution_status='g5a_conditional_operator_composite_no_native_id'
     AND f.source_type='fids' AND f.query_direction='Departure' AND f.population_role='requested_airport_primary'
     AND f.provider_content_expired_at_utc IS NULL AND f.available_at<=x.observation_utc
   )
 ) THEN RETURN;END IF;
 IF (SELECT count(DISTINCT j->>'flight_instance_id') FROM jsonb_array_elements(p_rows) AS j)<>v_count THEN RETURN;END IF;
 v_receipt:=encode(sha256(convert_to(gen_random_uuid()::text||':'||p_request,'UTF8')),'hex');
 INSERT INTO phase6_private.adsb_candidate_batch_v39 VALUES(p_request,v_receipt,v_count,v_now);
 INSERT INTO phase6_private.adsb_conditional_candidate_v39
 SELECT p_request,x.flight_instance_id,x.population_query_id,x.original_response_sha256,x.assignment_evidence_sha256,
  x.observation_utc,x.available_at_utc,x.expires_at_utc,x.latitude,x.longitude,x.altitude_baro_ft,x.groundspeed_kt,x.ground_state
 FROM jsonb_to_recordset(p_rows) AS x(
  flight_instance_id text,population_query_id uuid,original_response_sha256 text,assignment_evidence_sha256 text,
  observation_utc timestamptz,available_at_utc timestamptz,expires_at_utc timestamptz,
  latitude double precision,longitude double precision,altitude_baro_ft double precision,groundspeed_kt double precision,ground_state text);
 RETURN QUERY SELECT v_receipt,v_count;
END $fn$;
CREATE FUNCTION phase6_private.adsb_candidate_verify_v39(
 p_manifest text,p_review text,p_area text,p_slot timestamptz,p_day date,p_max integer,
 p_receipt text,p_count integer
) RETURNS boolean LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path=pg_catalog,pg_temp
AS $fn$
 SELECT EXISTS(
  SELECT 1 FROM phase6_private.adsb_candidate_batch_v39 b
  JOIN phase6_private.adsb_study_request_v39 r ON r.receipt_sha256=b.request_receipt_sha256
  WHERE r.manifest_sha256=p_manifest AND r.review_sha256=p_review AND r.area_id=p_area
   AND r.slot_start_utc=p_slot AND r.charge_day_utc=p_day AND r.daily_max=p_max
   AND b.receipt_sha256=p_receipt AND b.candidate_count=p_count
   AND (SELECT count(*) FROM phase6_private.adsb_conditional_candidate_v39 x
    WHERE x.request_receipt_sha256=b.request_receipt_sha256 AND x.expires_at_utc>clock_timestamp())=p_count
 )
$fn$;
-- Existing retention must commission this due-only operation and independent
-- census before live use. Keep metadata-only batch receipts; delete all expired
-- flight linkage and positions, never extend source expiry or revive a batch.
CREATE FUNCTION phase6_private.adsb_candidate_expire_due_v39()
 RETURNS bigint LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp SET lock_timeout='2s'
AS $fn$
DECLARE v_count bigint;
BEGIN
 PERFORM pg_catalog.pg_advisory_xact_lock(613926,1);
 DELETE FROM phase6_private.adsb_conditional_candidate_v39 x WHERE x.expires_at_utc<=clock_timestamp();
 GET DIAGNOSTICS v_count=ROW_COUNT; RETURN v_count;
END $fn$;
REVOKE ALL ON phase6_private.adsb_candidate_batch_v39,phase6_private.adsb_conditional_candidate_v39 FROM PUBLIC;
REVOKE ALL ON FUNCTION phase6_private.adsb_candidate_commit_v39(text,text,text,timestamptz,date,integer,text,text,jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION phase6_private.adsb_candidate_verify_v39(text,text,text,timestamptz,date,integer,text,integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION phase6_private.adsb_candidate_expire_due_v39() FROM PUBLIC;
COMMIT;
