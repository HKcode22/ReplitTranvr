BEGIN;
DO $checks$
DECLARE allowed boolean;
BEGIN
 IF (SELECT count(*) FROM clean.phase5_cd_pre_timing_profile_v39)<>0 THEN
  RAISE EXCEPTION 'P5_CD_V0124_PROFILE_MUST_START_EMPTY';
 END IF;
 IF clean.phase5_cd_pre_timing_profile_matches_v39(
   repeat('f',64),repeat('b',64),repeat('c',64),repeat('d',64),repeat('e',64))
 THEN RAISE EXCEPTION 'P5_CD_V0124_UNSEEDED_PROFILE_MATCHED'; END IF;
 IF pg_catalog.has_table_privilege('phase5_fids_pre_writer_prod_20261107',
   'clean.phase5_cd_pre_timing_profile_v39','SELECT')
 THEN RAISE EXCEPTION 'P5_CD_V0124_PRE_ROLE_READS_PROFILE_TABLE'; END IF;
END $checks$;

-- Synthetic disposable-only record. Production insertion is owner-only and
-- must follow verification of the external signature by the protected tool.
INSERT INTO clean.phase5_cd_pre_timing_profile_v39(
 manifest_sha256,protocol_sha256,policy_sha256,review_sha256,
 reviewer_fingerprint_sha256,t24_early_window_seconds,
 t6_early_window_seconds,t90_early_window_seconds,commit_margin_ms)
VALUES(repeat('f',64),repeat('b',64),repeat('c',64),repeat('d',64),
 repeat('e',64),900,900,300,2000);

DO $tasks$
DECLARE cutoff timestamptz:=clock_timestamp()+interval '10 minutes';
BEGIN
 INSERT INTO clean.phase5_cd_pre_task_v39(
  manifest_sha256,flight_instance_id,horizon,selected_native_t_utc,
  prediction_cutoff_utc,packet_sha256,source_population_query_id,
  source_response_sha256,reviewed_source_rights_sha256,source_expires_at_utc)
 VALUES
  (repeat('f',64),'leg:ci:prospective:t24:01','T-24h',cutoff+interval '24 hours',
   cutoff,repeat('1',64),'c23e4567-e89b-42d3-a456-426614174014',
   repeat('d',64),repeat('e',64),clock_timestamp()+interval '12 hours'),
  (repeat('f',64),'leg:ci:prospective:t6:01','T-6h',cutoff+interval '6 hours',
   cutoff,repeat('2',64),'c23e4567-e89b-42d3-a456-426614174015',
   repeat('d',64),repeat('e',64),clock_timestamp()+interval '12 hours'),
  (repeat('f',64),'leg:ci:prospective:t90:01','T-90m',cutoff+interval '90 minutes',
   cutoff,repeat('3',64),'c23e4567-e89b-42d3-a456-426614174016',
   repeat('d',64),repeat('e',64),clock_timestamp()+interval '12 hours');
END $tasks$;
COMMIT;
