BEGIN;
INSERT INTO clean.phase5_cd_pre_timing_profile_v39(
 manifest_sha256,protocol_sha256,policy_sha256,
 review_sha256,reviewer_fingerprint_sha256,
 t24_early_window_seconds,t6_early_window_seconds,t90_early_window_seconds,
 commit_margin_ms)
VALUES(repeat('a',64),repeat('b',64),repeat('c',64),repeat('d',64),repeat('e',64),900,900,300,2000);

DO $checks$
DECLARE r record;
DECLARE base_native timestamptz:='2035-11-25 12:00:00+00';
DECLARE t6_cutoff timestamptz:='2035-11-25 06:00:00+00';
BEGIN
 BEGIN
  INSERT INTO clean.phase5_cd_pre_timing_profile_v39(
   manifest_sha256,protocol_sha256,policy_sha256,
   review_sha256,reviewer_fingerprint_sha256,
   t24_early_window_seconds,t6_early_window_seconds,t90_early_window_seconds,
   commit_margin_ms)
  VALUES(repeat('f',64),repeat('b',64),repeat('c',64),
   'not-a-review-digest',repeat('e',64),900,900,300,2000);
  RAISE EXCEPTION 'P5_CD_V0123_ACCEPTED_INVALID_REVIEW_DIGEST';
 EXCEPTION WHEN check_violation THEN NULL;
 END;

 BEGIN
  INSERT INTO clean.phase5_cd_pre_timing_profile_v39(
   manifest_sha256,protocol_sha256,policy_sha256,
   review_sha256,reviewer_fingerprint_sha256,
   t24_early_window_seconds,t6_early_window_seconds,t90_early_window_seconds,
   commit_margin_ms)
  VALUES(repeat('f',64),repeat('b',64),repeat('c',64),
   repeat('d',64),'not-a-reviewer-fingerprint',900,900,300,2000);
  RAISE EXCEPTION 'P5_CD_V0123_ACCEPTED_INVALID_REVIEWER_FINGERPRINT';
 EXCEPTION WHEN check_violation THEN NULL;
 END;

 SELECT * INTO r FROM clean.phase5_cd_preview_prospective_pre_timing_v39(
  repeat('a',64),repeat('b',64),repeat('c',64),'T-6h',base_native,
  t6_cutoff-INTERVAL '15 minutes 1 millisecond');
 IF r.status<>'EARLY' OR r.nominal_cutoff_utc<>t6_cutoff
    OR r.window_open_utc<>t6_cutoff-INTERVAL '15 minutes'
    OR r.commit_margin_boundary_utc<>t6_cutoff-INTERVAL '2 seconds'
    OR r.observed_lead_ms<>22500001 OR r.admission_authorized IS DISTINCT FROM false
    OR r.review_sha256<>repeat('d',64)
    OR r.reviewer_fingerprint_sha256<>repeat('e',64)
 THEN RAISE EXCEPTION 'P5_CD_V0123_T6_PRE_WINDOW_OPEN_BOUNDARY_FAILED'; END IF;

 SELECT * INTO r FROM clean.phase5_cd_preview_prospective_pre_timing_v39(
  repeat('a',64),repeat('b',64),repeat('c',64),'T-24h',base_native,
  base_native-INTERVAL '24 hours 15 minutes');
 IF r.status<>'DUE' OR r.nominal_cutoff_utc<>base_native-INTERVAL '24 hours'
 THEN RAISE EXCEPTION 'P5_CD_V0123_T24_WINDOW_BOUNDARY_FAILED'; END IF;

 SELECT * INTO r FROM clean.phase5_cd_preview_prospective_pre_timing_v39(
  repeat('a',64),repeat('b',64),repeat('c',64),'T-90m',base_native,
  base_native-INTERVAL '95 minutes');
 IF r.status<>'DUE' OR r.window_open_utc<>base_native-INTERVAL '95 minutes'
 THEN RAISE EXCEPTION 'P5_CD_V0123_T90_WINDOW_BOUNDARY_FAILED'; END IF;

 SELECT * INTO r FROM clean.phase5_cd_preview_prospective_pre_timing_v39(
  repeat('a',64),repeat('b',64),repeat('c',64),'T-6h',base_native,
  t6_cutoff-INTERVAL '2 seconds');
 IF r.status<>'MISSED' THEN
  RAISE EXCEPTION 'P5_CD_V0123_COMMIT_MARGIN_BOUNDARY_FAILED'; END IF;

 BEGIN
  PERFORM * FROM clean.phase5_cd_preview_prospective_pre_timing_v39(
   repeat('a',64),repeat('b',64),repeat('d',64),'T-6h',base_native,t6_cutoff);
  RAISE EXCEPTION 'P5_CD_V0123_ACCEPTED_WRONG_PROFILE_HASH';
 EXCEPTION WHEN raise_exception THEN
  IF SQLERRM='P5_CD_V0123_ACCEPTED_WRONG_PROFILE_HASH' THEN RAISE; END IF;
  IF SQLERRM<>'P5_CD_V0123_TIMING_PROFILE_BINDING_MISMATCH' THEN RAISE; END IF;
 END;

 BEGIN
  UPDATE clean.phase5_cd_pre_timing_profile_v39 SET t6_early_window_seconds=901
   WHERE manifest_sha256=repeat('a',64);
  RAISE EXCEPTION 'P5_CD_V0123_MUTABLE_PROFILE_ACCEPTED';
 EXCEPTION WHEN raise_exception THEN
  IF SQLERRM='P5_CD_V0123_MUTABLE_PROFILE_ACCEPTED' THEN RAISE; END IF;
  IF SQLERRM<>'P5_CD_V0123_TIMING_PROFILE_IMMUTABLE' THEN RAISE; END IF;
 END;

 IF pg_catalog.has_table_privilege(
      'phase5_fids_pre_writer_prod_20261107',
      'clean.phase5_cd_pre_timing_profile_v39','SELECT')
    OR pg_catalog.has_table_privilege(
      'phase5_fids_pre_writer_prod_20261107',
      'clean.phase5_cd_pre_timing_profile_v39','INSERT')
    OR pg_catalog.has_function_privilege(
      'phase5_fids_pre_writer_prod_20261107',
      'clean.phase5_cd_preview_prospective_pre_timing_v39(text,text,text,text,timestamptz,timestamptz)',
      'EXECUTE')
 THEN RAISE EXCEPTION 'P5_CD_V0123_RUNTIME_PROFILE_ACCESS_GRANTED'; END IF;
END $checks$;
ROLLBACK;
