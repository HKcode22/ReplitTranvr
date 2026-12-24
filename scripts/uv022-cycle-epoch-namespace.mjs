// G11 PRIVATE EPOCH sub-contract only; NEVER a production installer.
// Compile candidate DDL without connecting to a database. The caller
// must separately prove immutable C1 identity and authentic C2 authority.
// Old readers, calendar/draw, authorization and retention must be migrated
// and commissioned before any production use. Keep permanent claims
// content-free: only an ordinal namespace, parent-day index and clock.
const SHA=/^[0-9a-f]{64}$/;
export function buildCycleEpochNamespaceCandidate(c1,c2){
 if(typeof c1!=="string"||typeof c2!=="string"||!SHA.test(c1)||!SHA.test(c2)||c1===c2)
  throw Error("UV022_CYCLE_NAMESPACE_DISTINCT_REVIEWED_MANIFESTS_REQUIRED");
 return [
 "LOCK TABLE phase6_private.signed_run_day_index_revision_v39, phase6_private.signed_run_day_epoch_claim_v39 IN ACCESS EXCLUSIVE MODE NOWAIT",
 "ALTER TABLE phase6_private.signed_run_day_epoch_claim_v39 ADD COLUMN cycle_namespace smallint NOT NULL DEFAULT 1 CHECK (cycle_namespace IN (1,2))",
 "ALTER TABLE phase6_private.signed_run_day_index_revision_v39 ADD COLUMN cycle_namespace smallint NOT NULL DEFAULT 1 CHECK (cycle_namespace IN (1,2))",
 "ALTER TABLE phase6_private.signed_run_day_index_revision_v39 ADD CONSTRAINT uv022_epoch_manifest_namespace_guard CHECK ((cycle_namespace=1 AND manifest_sha256='"+c1+"') OR (cycle_namespace=2 AND manifest_sha256='"+c2+"'))",
 "ALTER TABLE phase6_private.signed_run_day_epoch_claim_v39 DROP CONSTRAINT signed_run_day_epoch_claim_v39_pkey, ADD PRIMARY KEY (cycle_namespace,run_day_index)",
 "ALTER TABLE phase6_private.signed_run_day_index_revision_v39 DROP CONSTRAINT p6_epoch_day_revision_pk, ADD CONSTRAINT p6_epoch_day_revision_pk PRIMARY KEY (cycle_namespace,run_day_index,revision)",
 `CREATE OR REPLACE FUNCTION phase6_private.guard_run_day_epoch_index_insert_v39()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp AS $chain$
 DECLARE p RECORD;
 DECLARE now_utc timestamptz;
 BEGIN
  now_utc:=clock_timestamp();
  IF NEW.externally_reviewed_at_utc>now_utc OR NEW.retention_not_after_utc<=now_utc THEN
   RAISE EXCEPTION 'P6_DAY_EPOCH_FUTURE_REVIEW_OR_EXPIRED_INDEX';
  END IF;
  IF NEW.revision=1 THEN
   INSERT INTO phase6_private.signed_run_day_epoch_claim_v39(cycle_namespace,run_day_index)
   VALUES (NEW.cycle_namespace,NEW.run_day_index);
  ELSE
   SELECT content_sha256,reviewed_code_sha,manifest_sha256,calendar_sha256,
       release_sha256,rights_sha256,externally_reviewed_at_utc,
       retention_not_after_utc INTO p
    FROM phase6_private.signed_run_day_index_revision_v39
    WHERE cycle_namespace=NEW.cycle_namespace AND run_day_index=NEW.run_day_index AND revision=NEW.revision-1;
   IF NOT FOUND OR p.content_sha256 IS DISTINCT FROM NEW.previous_index_sha256
      OR p.reviewed_code_sha<>NEW.reviewed_code_sha
      OR p.manifest_sha256<>NEW.manifest_sha256
      OR p.calendar_sha256<>NEW.calendar_sha256
      OR p.release_sha256<>NEW.release_sha256
      OR p.rights_sha256<>NEW.rights_sha256
      OR p.externally_reviewed_at_utc>NEW.externally_reviewed_at_utc
      OR p.retention_not_after_utc<=now_utc THEN
    RAISE EXCEPTION 'P6_DAY_EPOCH_NO_LIVE_SAME_DAY_SHA_PREDECESSOR';
   END IF;
  END IF;
  RETURN NEW;
 END $chain$`,
 // Backfill defaults are temporary; future writers must bind cycle explicitly.
 "ALTER TABLE phase6_private.signed_run_day_epoch_claim_v39 ALTER COLUMN cycle_namespace DROP DEFAULT",
 "ALTER TABLE phase6_private.signed_run_day_index_revision_v39 ALTER COLUMN cycle_namespace DROP DEFAULT"
 ];
}
