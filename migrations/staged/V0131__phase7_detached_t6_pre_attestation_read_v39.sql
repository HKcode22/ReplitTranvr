-- V0131: staged only. Reuse the existing conditional scoped reader owner.
-- One exact independently verified T6 task/fragment before its actual
-- cutoff and live source/link expiry; no requirement to retain PRE to W.
-- No new tables, roles, grants, raw payload export, paid scope or DML.
BEGIN;
SET LOCAL statement_timeout='30000ms';
SET LOCAL lock_timeout='2000ms';
DO $owner$
BEGIN
 IF current_database()<>'neondb' OR current_user<>session_user OR
    current_setting('server_version_num')::integer NOT BETWEEN 160000 AND 169999 OR pg_is_in_recovery() OR
    NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname=current_user AND NOT rolsuper) OR
    NOT EXISTS(SELECT 1 FROM pg_proc p WHERE p.oid=to_regprocedure('phase7_private.read_bound_conditional_t6_group_v39(text,bigint,text,text,integer,text,text,text,text)')
     AND pg_get_userbyid(p.proowner)=current_user AND p.prosecdef AND p.provolatile='v'
     AND p.proconfig @> ARRAY['search_path=pg_catalog, pg_temp']) THEN
  RAISE EXCEPTION 'V0131_EXACT_EXISTING_SCOPED_OWNER_REQUIRED';
 END IF;
END $owner$;
CREATE FUNCTION phase7_private.read_detached_t6_pre_commit_v39(
 p_manifest text,p_rights text,p_query text,p_task text,p_day integer,
 p_airport text,p_frame text,p_protocol text,p_flight text)
 RETURNS TABLE(group_id uuid,row_id uuid,contract_sha256 text,profile_sha256 text,packet_sha256 text,packet_bytes bytea,
 task_receipt_sha256 text,verified_at_utc timestamptz,source_available_at_utc timestamptz,source_expires_at_utc timestamptz,
 source_body_sha256 text,source_population_query_id text,source_response_sha256 text,selected_native_t_utc timestamptz,
 config_sha256 text,selected_t_version text,origin_icao text,destination_icao text,operator_number text,evidence_not_after_utc timestamptz)
 LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $read$
 DECLARE v_at timestamptz;
 BEGIN
 IF current_setting('transaction_read_only')<>'on' OR current_setting('transaction_isolation') NOT IN ('repeatable read','serializable') THEN
  RAISE EXCEPTION 'P7_DETACHED_PRE_REQUIRES_STABLE_READONLY'; END IF;
 IF p_protocol IS NULL OR p_protocol !~ '^[a-f0-9]{64}$' OR p_task IS NULL OR p_task !~ '^[a-f0-9]{64}$'
    OR p_flight IS NULL OR p_flight !~ '^leg:g5a:[a-f0-9]{64}$' THEN
  RAISE EXCEPTION 'P7_DETACHED_PRE_EXACT_SCOPE'; END IF;
 v_at:=clock_timestamp();
 RETURN QUERY SELECT f.group_id,f.row_id,f.contract_sha256,f.profile_sha256,f.packet_sha256,f.packet_bytes,
 t.verified_receipt_sha256,t.verified_at_utc,r.available_at,b.source_expires_at_utc,
 b.decoded_original_body_sha256,b.population_query_id::text,b.response_hash,s.selected_t_milestone_utc,
 s.config_hash::text,s.selected_t_version::text,fp.dep_airport_icao::text,fp.arr_airport_icao::text,fp.flight_number::text,
 least(s.prediction_cutoff_utc,b.source_expires_at_utc,l.expires_at_utc,pol.valid_until_utc,f.research_expiry_utc)
 FROM phase7_private.pre_source_link_v39 l
 JOIN phase7_private.pre_fragment_v39 f ON f.row_id=l.row_id
 JOIN clean.flight_snapshots s ON s.id=l.snapshot_id
 -- Reuse the existing verified task for this exact live T6 snapshot.
 JOIN clean.phase5_cd_pre_task_v39 t ON t.verified_snapshot_id=s.id
  AND t.manifest_sha256=p_manifest AND t.flight_instance_id=s.flight_instance_id
  AND t.horizon='T-6h' AND t.state='VERIFIED_ON_TIME'
  AND t.selected_native_t_utc=s.selected_t_milestone_utc
  AND t.prediction_cutoff_utc=s.prediction_cutoff_utc
  AND t.source_population_query_id=s.population_query_id::text
  AND t.source_response_sha256=s.fids_response_hash
  AND t.reviewed_source_rights_sha256=p_rights
  AND t.verified_at_utc>=s.created_at AND t.verified_at_utc<=v_at
 JOIN clean.phase5_fids_original_binding_v39 b ON b.population_query_id::text=s.population_query_id AND b.response_hash=s.fids_response_hash
 JOIN phase7_private.pre_preservation_policy_v39 pol ON pol.manifest_sha256=b.manifest_sha256 AND pol.contract_sha256=f.contract_sha256 AND pol.profile_sha256=f.profile_sha256
 JOIN clean.phase5_fids_allowed_query_v39 q ON q.query_digest=b.query_digest AND q.manifest_sha256=b.manifest_sha256
 JOIN clean.fids_query_response r ON r.population_query_id=b.population_query_id AND r.response_hash=b.response_hash
 JOIN clean.flight_population fp ON fp.population_query_id=b.population_query_id AND fp.population_member_id=s.population_member_id AND fp.canonical_flight_instance_id=s.flight_instance_id
 WHERE q.query_digest=p_query AND q.run_day_index=p_day AND q.airport_icao=p_airport AND q.state='ACTIVE' AND q.rights_review_sha256=p_rights
 AND s.frame_hash=p_frame AND q.horizon='T-6h' AND s.horizon='T-6h' AND f.horizon='T-6h'
 AND s.flight_instance_id ~ '^leg:g5a:[a-f0-9]{64}$'
 AND fp.source_airport_icao=q.airport_icao AND fp.dep_airport_icao=q.airport_icao
 AND fp.population_role='requested_airport_primary' AND fp.source_type='fids' AND fp.query_direction='Departure'
 AND fp.scope_classification='unknown' AND fp.codeshare_resolution_status='g5a_conditional_operator_composite_no_native_id'
 AND fp.arr_airport_icao ~ '^[A-Z]{4}$' AND fp.arr_airport_icao<>q.airport_icao
 AND fp.flight_number ~ '^[A-Z0-9]{2}[0-9]{1,4}$'
 AND r.source_airport_icao=q.airport_icao AND r.query_direction='Departure'
 AND r.raw_payload->>'phase5PopulationIdentityVersion'='P5_CANONICAL_SHA256_V1'
 AND (r.raw_payload->'fidsRequestContract') @> '{"schema":"v39.fids-request-frame.application-intent.v1","endpointKind":"airport_local_fids","direction":"Departure","withLeg":true,"withCargo":false,"withPrivate":false,"withCancelled":true,"withCodeshared":true,"withLocation":false}'::jsonb
 AND r.raw_payload#>>'{fidsRequestContract,airportIcao}'=q.airport_icao
 AND r.raw_payload#>>'{fidsRequestContract,openapiSha256}'=q.provider_contract_sha256
 AND r.raw_payload#>>'{fidsRequestContract,phase5ConditionalService,protocolSha256}'=p_protocol
 AND fp.response_hash=b.response_hash
 AND s.selected_t_milestone_utc>=q.service_window_start_utc AND s.selected_t_milestone_utc<q.service_window_end_utc
 AND fp.dep_scheduled_utc>=q.service_window_start_utc AND fp.dep_scheduled_utc<q.service_window_end_utc
 AND s.prediction_cutoff_utc=s.selected_t_milestone_utc-interval '6 hours'
 AND r.available_at<=fp.available_at AND fp.available_at<=s.created_at AND s.created_at<s.prediction_cutoff_utc
 AND s.created_at<=v_at AND t.verified_at_utc<s.prediction_cutoff_utc AND v_at<s.prediction_cutoff_utc
 AND fp.provider_content_expired_at_utc IS NULL AND r.raw_expired_at_utc IS NULL AND r.raw_payload IS NOT NULL
 AND t.packet_sha256=p_task AND s.flight_instance_id=p_flight AND s.prediction_state='PRE_DEPARTURE' AND b.manifest_sha256=p_manifest AND b.rights_review_sha256=p_rights AND pol.rights_sha256=p_rights
 AND l.expires_at_utc>v_at AND b.source_expires_at_utc>v_at
 AND t.source_expires_at_utc=b.source_expires_at_utc
 AND t.packet_sha256 ~ '^[a-f0-9]{64}$' AND t.verified_receipt_sha256 ~ '^[a-f0-9]{64}$'
 AND f.research_expiry_utc>v_at AND pol.valid_from_utc<=v_at AND pol.valid_until_utc>v_at
 AND fp.dep_scheduled_utc=s.selected_t_milestone_utc
 AND b.decoded_original_body_sha256=r.raw_payload#>>'{originalDecodedEntityBodyEvidence,bodySha256}'
 AND b.decoded_original_body_sha256 ~ '^[a-f0-9]{64}$'
 AND NOT EXISTS(SELECT 1 FROM clean.flight_snapshots z WHERE z.flight_instance_id=s.flight_instance_id AND z.horizon='T-24h')
 AND NOT EXISTS(SELECT 1 FROM clean.phase5_t24_postcommit_witness_v39 z WHERE z.flight_instance_id=s.flight_instance_id)
 AND NOT EXISTS(SELECT 1 FROM phase7_private.pre_fragment_v39 z WHERE z.group_id=f.group_id AND z.horizon='T-24h')
 AND clock_timestamp()<least(s.prediction_cutoff_utc,b.source_expires_at_utc,l.expires_at_utc,pol.valid_until_utc,f.research_expiry_utc)
 LIMIT 2;

 END $read$;
REVOKE ALL ON FUNCTION phase7_private.read_detached_t6_pre_commit_v39(text,text,text,text,integer,text,text,text,text) FROM PUBLIC;
COMMIT;
