-- Prospective single-owner admission amendment ONLY for the unused original Day8 pilot.
-- The existing worker SQL signatures/bodies and restricted grants remain byte-identical.
-- No independent human review is asserted. The old name is a generated compatibility
-- binding, not a review certificate. No provider, data deletion, new grant or paid arm.
BEGIN;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='30s';
DO $authority_preflight$
BEGIN
 IF current_database()<>'neondb' OR current_user<>'neondb_owner' OR session_user<>current_user
 OR current_setting('server_version_num')::int NOT BETWEEN 160000 AND 169999 OR pg_is_in_recovery()
 OR (SELECT rolsuper FROM pg_roles WHERE rolname=current_user)
 OR NOT EXISTS(SELECT 1 FROM pg_namespace WHERE nspname='phase6_private' AND pg_get_userbyid(nspowner)=current_user)
 OR EXISTS(SELECT 1 FROM phase6_private.day8_operation_policy_v39)
 OR EXISTS(SELECT 1 FROM phase6_private.day8_operation_custody_v39)
 OR EXISTS(SELECT 1 FROM phase6_private.day8_post_settlement_v39)
 OR EXISTS(SELECT 1 FROM clean.adb_incident_stop WHERE NOT resolved)
 OR (SELECT count(*) FROM clean.adb_phase6_authorization WHERE enabled AND revoked_at_utc IS NULL)<>1
 OR NOT EXISTS(SELECT 1 FROM clean.adb_phase6_authorization WHERE enabled AND revoked_at_utc IS NULL AND manifest_sha256='a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e' AND calendar_hash='55ea0dd4b50d43af11af65a1e2910928e98a731ffa5efdeda7eee98ac451077b')
 THEN RAISE EXCEPTION 'P6_V0121_UNUSED_ORIGINAL_OWNER_SCOPE'; END IF;
END $authority_preflight$;
ALTER TABLE phase6_private.day8_operation_policy_v39 RENAME COLUMN independent_review_sha256 TO release_authority_sha256;
ALTER TABLE phase6_private.day8_operation_policy_v39
 ADD COLUMN release_authority_kind text NOT NULL CHECK(release_authority_kind='OWNER_APPROVED_BOUNDED_PAID'),
 ADD COLUMN release_authority_receipt text NOT NULL,
 ADD COLUMN independent_review_sha256 text GENERATED ALWAYS AS (release_authority_sha256) STORED,
 ADD CONSTRAINT day8_owner_authority_receipt_v39 CHECK((
  length(release_authority_receipt) BETWEEN 200 AND 4096
  AND release_authority_sha256=encode(sha256(convert_to(release_authority_receipt,'UTF8')),'hex')
  AND release_authority_receipt::jsonb->>'schema'='v39.phase5b.day8-owner-admission-authority.v1'
  AND release_authority_receipt::jsonb->>'authority' = release_authority_kind
  AND release_authority_receipt::jsonb->>'actor'='HKcode22'
  AND release_authority_receipt::jsonb->'independentHumanReview'='false'::jsonb
  AND release_authority_receipt::jsonb->>'main' = reviewed_main_sha
  AND reviewed_main_sha='3984639013b4672e0fa4690c8e5b0eb78f91a453'
  AND release_authority_receipt::jsonb->>'originalReleaseHead'='5cb08049526732c3ba93f2ab9a2db347858cbfa9'
  AND release_authority_receipt::jsonb->>'amendmentHead' ~ '^[a-f0-9]{40}$'
  AND release_authority_receipt::jsonb->>'manifestSha256'='a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e'
  AND release_authority_receipt::jsonb->>'calendarSha256'='55ea0dd4b50d43af11af65a1e2910928e98a731ffa5efdeda7eee98ac451077b'
  AND release_authority_receipt::jsonb->>'planSha256'='5827f74d34db031728ad29b2ea1a98dd548affc82aeb234a4b2993ace5a16dfb'
  AND release_authority_receipt::jsonb->'maximumSourceGets'='12'::jsonb
  AND release_authority_receipt::jsonb->'maximumPostGets'='4'::jsonb
  AND release_authority_receipt::jsonb->'maximumApiUnits'='32'::jsonb
  AND release_authority_receipt::jsonb->>'prewindowClosesUtc'='2026-12-01T15:50:00.000Z'
  AND release_authority_receipt::jsonb->'ordinaryPhase6Paused'='true'::jsonb
  AND release_authority_receipt::jsonb->'automaticReplay'='false'::jsonb
 ) IS TRUE);
COMMENT ON COLUMN phase6_private.day8_operation_policy_v39.independent_review_sha256 IS
 'DEPRECATED compatibility binding for the already deployed exact worker SQL. Generated from typed release_authority_sha256; NEVER evidence of independent human review in this owner-authorized policy version.';
COMMENT ON COLUMN phase6_private.day8_operation_policy_v39.release_authority_receipt IS
 'Canonical actual owner admission authorization. This is not independent scientific SOURCE, review, witness, Packet B or settlement evidence.';
COMMIT;
