-- V0123: prospective, protocol-bound PRE timing profile preview only.
--
-- This does not change V0087/V0092 claim windows, V0088 admission, Stage14,
-- signed manifests, or any existing queue row. It stores no profile during
-- install and grants no profile or preview access to PRE runtime roles.
-- A future reviewed migration must connect this profile to claim/runtime/
-- admission before the prospective values can affect execution.
BEGIN;
SET LOCAL lock_timeout='3000ms';
SET LOCAL statement_timeout='15000ms';

DO $preflight$
BEGIN
 IF pg_catalog.to_regclass('clean.phase5_cd_pre_task_v39') IS NULL
    OR pg_catalog.to_regprocedure(
      'clean.phase5_cd_claim_signed_roster_v39(text[],text[],text,integer,integer)'
    ) IS NULL
    OR NOT EXISTS(SELECT 1 FROM pg_catalog.pg_roles
      WHERE rolname='phase5_fids_pre_writer_prod_20261107'
        AND NOT rolcanlogin)
    OR pg_catalog.to_regclass('clean.phase5_cd_pre_timing_profile_v39') IS NOT NULL
 THEN
  RAISE EXCEPTION 'P5_CD_V0123_EXPECTS_EXISTING_V0092_AND_NO_REPEAT';
 END IF;
END $preflight$;

CREATE TABLE clean.phase5_cd_pre_timing_profile_v39 (
 manifest_sha256 text PRIMARY KEY
   CHECK(manifest_sha256 ~ '^[0-9a-f]{64}$'),
 protocol_sha256 text NOT NULL
   CHECK(protocol_sha256 ~ '^[0-9a-f]{64}$'),
 policy_sha256 text NOT NULL
   CHECK(policy_sha256 ~ '^[0-9a-f]{64}$'),
 review_sha256 text NOT NULL
   CHECK(review_sha256 ~ '^[0-9a-f]{64}$'),
 reviewer_fingerprint_sha256 text NOT NULL
   CHECK(reviewer_fingerprint_sha256 ~ '^[0-9a-f]{64}$'),
 t24_early_window_seconds integer NOT NULL CHECK(t24_early_window_seconds=900),
 t6_early_window_seconds integer NOT NULL CHECK(t6_early_window_seconds=900),
 t90_early_window_seconds integer NOT NULL CHECK(t90_early_window_seconds=300),
 commit_margin_ms integer NOT NULL CHECK(commit_margin_ms=2000),
 created_at_utc timestamptz NOT NULL DEFAULT clock_timestamp()
);
COMMENT ON TABLE clean.phase5_cd_pre_timing_profile_v39 IS
 'Prospective S024 profile and verified review identity only. Review digest and reviewer fingerprint are trace metadata; they do not verify a signature inside PostgreSQL. No rows are seeded by V0123; execution remains on legacy windows until a separately reviewed SQL/runtime/admission successor.';
REVOKE ALL ON TABLE clean.phase5_cd_pre_timing_profile_v39 FROM PUBLIC;
REVOKE ALL ON TABLE clean.phase5_cd_pre_timing_profile_v39
 FROM phase5_fids_pre_writer_prod_20261107;

CREATE FUNCTION clean.phase5_cd_pre_timing_profile_immutable_v39()
RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp
AS $immutable$
BEGIN
 RAISE EXCEPTION 'P5_CD_V0123_TIMING_PROFILE_IMMUTABLE';
END $immutable$;
CREATE TRIGGER phase5_cd_pre_timing_profile_immutable_v39
 BEFORE UPDATE OR DELETE ON clean.phase5_cd_pre_timing_profile_v39
 FOR EACH ROW EXECUTE FUNCTION clean.phase5_cd_pre_timing_profile_immutable_v39();
REVOKE ALL ON FUNCTION clean.phase5_cd_pre_timing_profile_immutable_v39()
 FROM PUBLIC;

CREATE FUNCTION clean.phase5_cd_preview_prospective_pre_timing_v39(
 p_manifest_sha256 text,p_protocol_sha256 text,p_policy_sha256 text,
 p_horizon text,p_selected_native_t_utc timestamptz,p_observed_at_utc timestamptz
) RETURNS TABLE(
 nominal_cutoff_utc timestamptz,window_open_utc timestamptz,
 commit_margin_boundary_utc timestamptz,observed_lead_ms bigint,
 status text,admission_authorized boolean,
 review_sha256 text,reviewer_fingerprint_sha256 text
)
LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp
AS $preview$
DECLARE profile clean.phase5_cd_pre_timing_profile_v39%ROWTYPE;
DECLARE horizon_offset interval;
DECLARE early_seconds integer;
DECLARE cutoff timestamptz;
DECLARE left_ms numeric;
BEGIN
 IF p_manifest_sha256 IS NULL OR p_manifest_sha256 !~ '^[0-9a-f]{64}$'
    OR p_protocol_sha256 IS NULL OR p_protocol_sha256 !~ '^[0-9a-f]{64}$'
    OR p_policy_sha256 IS NULL OR p_policy_sha256 !~ '^[0-9a-f]{64}$'
    OR p_horizon IS NULL OR p_horizon NOT IN ('T-24h','T-6h','T-90m')
    OR p_selected_native_t_utc IS NULL OR p_observed_at_utc IS NULL
 THEN
  RAISE EXCEPTION 'P5_CD_V0123_INVALID_PROSPECTIVE_TIMING_INPUT';
 END IF;
 SELECT * INTO profile FROM clean.phase5_cd_pre_timing_profile_v39 p
  WHERE p.manifest_sha256=p_manifest_sha256
    AND p.protocol_sha256=p_protocol_sha256
    AND p.policy_sha256=p_policy_sha256;
 IF NOT FOUND THEN
  RAISE EXCEPTION 'P5_CD_V0123_TIMING_PROFILE_BINDING_MISMATCH';
 END IF;
 horizon_offset:=CASE p_horizon
  WHEN 'T-24h' THEN INTERVAL '24 hours'
  WHEN 'T-6h' THEN INTERVAL '6 hours'
  ELSE INTERVAL '90 minutes' END;
 early_seconds:=CASE p_horizon
  WHEN 'T-24h' THEN profile.t24_early_window_seconds
  WHEN 'T-6h' THEN profile.t6_early_window_seconds
  ELSE profile.t90_early_window_seconds END;
 cutoff:=p_selected_native_t_utc-horizon_offset;
 left_ms:=extract(epoch FROM (cutoff-p_observed_at_utc))*1000;
 RETURN QUERY SELECT cutoff,
   cutoff-make_interval(secs=>early_seconds),
   cutoff-INTERVAL '2 seconds',
   round(extract(epoch FROM (p_selected_native_t_utc-p_observed_at_utc))*1000)::bigint,
   CASE WHEN left_ms<=2000 THEN 'MISSED'
        WHEN left_ms>early_seconds*1000 THEN 'EARLY'
        ELSE 'DUE' END,
   false,profile.review_sha256,profile.reviewer_fingerprint_sha256;
END $preview$;
REVOKE ALL ON FUNCTION clean.phase5_cd_preview_prospective_pre_timing_v39(
 text,text,text,text,timestamptz,timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION clean.phase5_cd_preview_prospective_pre_timing_v39(
 text,text,text,text,timestamptz,timestamptz)
 FROM phase5_fids_pre_writer_prod_20261107;
COMMIT;
