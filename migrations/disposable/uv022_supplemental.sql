-- UV022 supplemental PG16 DISPOSABLE fixture. NOT production SQL.
DO $$ BEGIN
 IF current_database()<>'uv022_offline' OR current_setting('server_version_num')::int NOT BETWEEN 160000 AND 169999 THEN RAISE EXCEPTION 'UV022_OFFLINE_ONLY'; END IF;
END $$;
CREATE TABLE uv022_test.supplemental_plan (
 study_id text NOT NULL REFERENCES uv022_test.study(id),
 request_sha256 text PRIMARY KEY CHECK(request_sha256~'^[a-f0-9]{64}$'),
 source_kind text NOT NULL CHECK(source_kind IN ('NOAA_METAR','NOAA_TAF','ADSB_LOL')),
 source_ref text NOT NULL CHECK(source_ref~'^([A-Z]{4}|[a-f0-9]{6})$'),
 manifest_sha256 text NOT NULL CHECK(manifest_sha256~'^[a-f0-9]{64}$'),
 rights_sha256 text NOT NULL CHECK(rights_sha256~'^[a-f0-9]{64}$'),
 fixture_reviewed boolean NOT NULL DEFAULT false,
 starts_at timestamptz NOT NULL,
 ends_at timestamptz NOT NULL,
 earliest_delete_at timestamptz NOT NULL,
 hard_deadline_at timestamptz NOT NULL,
 claimed_at timestamptz,
 CHECK(starts_at<ends_at AND ends_at<=hard_deadline_at AND earliest_delete_at<=hard_deadline_at),
 CHECK((source_kind='ADSB_LOL' AND source_ref~'^[a-f0-9]{6}$') OR
       (source_kind<>'ADSB_LOL' AND source_ref~'^[A-Z]{4}$'))
);
-- Durable one-use hash without airport, tail, source bytes or rights
-- review details. This is not a provider-original retention extension.
CREATE TABLE uv022_test.supplemental_attempt (
 request_sha256 text PRIMARY KEY CHECK(request_sha256~'^[a-f0-9]{64}$'),
 claimed_at timestamptz NOT NULL
);
CREATE TABLE uv022_test.supplemental_original (
 study_id text NOT NULL,
 request_sha256 text PRIMARY KEY REFERENCES uv022_test.supplemental_plan(request_sha256) ON DELETE CASCADE,
 custody_lane text NOT NULL DEFAULT 'primary' CHECK(custody_lane='primary'),
 original_id text NOT NULL,
 response_bytes bytea NOT NULL CHECK(octet_length(response_bytes) BETWEEN 2 AND 1000000),
 response_sha256 bytea GENERATED ALWAYS AS (sha256(response_bytes)) STORED,
 fetched_at timestamptz NOT NULL,
 committed_at timestamptz NOT NULL,
 FOREIGN KEY(study_id,custody_lane,original_id)
 REFERENCES uv022_test.temporary_original(study_id,lane,id) ON DELETE CASCADE
);
-- Deadline-ordered, one-source-kind selector for the existing supervisor.
-- This is advisory only: the one-use claim rechecks every stop/clock/rights
-- bit while holding the exact request row lock.
CREATE FUNCTION uv022_test.read_due_supplemental_original(p_study text,p_kind text)
RETURNS TABLE(request_sha256 text,source_kind text,source_ref text,
 manifest_sha256 text,rights_sha256 text)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,uv022_test AS $$
 SELECT p.request_sha256,p.source_kind,p.source_ref,p.manifest_sha256,p.rights_sha256
 FROM uv022_test.supplemental_plan p
 JOIN uv022_test.study s ON s.id=p.study_id
 WHERE p.study_id=p_study AND p.source_kind=p_kind
  AND p_kind IN ('NOAA_METAR','NOAA_TAF','ADSB_LOL')
  AND p.fixture_reviewed AND NOT s.deletion_stop AND p.claimed_at IS NULL
  AND p.starts_at<=clock_timestamp() AND clock_timestamp()<p.ends_at
  AND clock_timestamp()<p.hard_deadline_at
 ORDER BY p.ends_at,p.request_sha256 LIMIT 1
$$;
-- One-use claim survives an uncertain HTTP call; never re-issue.
CREATE FUNCTION uv022_test.claim_supplemental_original(p_sha text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,uv022_test AS $$
DECLARE p uv022_test.supplemental_plan%ROWTYPE; stop boolean;
 at_clock timestamptz; scoped_study text;
BEGIN
 -- The existing primary retention function locks study FIRST. Resolve only
 -- the untrusted scope key without a row lock, then take compatible study
 -- share lock, then lock the exact plan. This avoids plan/study inversion
 -- with retirement and its plan-deletion trigger.
 SELECT study_id INTO scoped_study FROM uv022_test.supplemental_plan
  WHERE request_sha256=p_sha;
 IF NOT FOUND THEN
  IF EXISTS(SELECT 1 FROM uv022_test.supplemental_attempt WHERE request_sha256=p_sha)
  THEN RETURN jsonb_build_object('status','HOLD_NO_REPLAY'); END IF;
  RETURN jsonb_build_object('status','NO_DUE_WORK');
 END IF;
 SELECT deletion_stop INTO stop FROM uv022_test.study
  WHERE id=scoped_study FOR SHARE;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','HOLD_SCOPE_OR_STOP'); END IF;
 SELECT * INTO p FROM uv022_test.supplemental_plan
  WHERE request_sha256=p_sha AND study_id=scoped_study FOR UPDATE;
 IF NOT FOUND THEN
  IF EXISTS(SELECT 1 FROM uv022_test.supplemental_attempt WHERE request_sha256=p_sha)
  THEN RETURN jsonb_build_object('status','HOLD_NO_REPLAY'); END IF;
  RETURN jsonb_build_object('status','NO_DUE_WORK');
 END IF;
 IF EXISTS(SELECT 1 FROM uv022_test.supplemental_attempt WHERE request_sha256=p_sha)
 THEN RETURN jsonb_build_object('status','HOLD_NO_REPLAY'); END IF;
 at_clock:=clock_timestamp();
 IF p.claimed_at IS NOT NULL THEN RETURN jsonb_build_object('status','HOLD_NO_REPLAY'); END IF;
 IF stop OR NOT p.fixture_reviewed OR at_clock<p.starts_at OR at_clock>=p.ends_at
    OR at_clock>=p.hard_deadline_at THEN RETURN jsonb_build_object('status','HOLD_SCOPE_OR_STOP'); END IF;
 -- The irrevocable one-use tombstone and temporary expiry commit before
 -- the HTTP request. Known 204 and uncertain source outcomes still retire.
 INSERT INTO uv022_test.supplemental_attempt(request_sha256,claimed_at)
 VALUES(p_sha,at_clock);
 INSERT INTO uv022_test.temporary_original
 (study_id,lane,id,earliest_delete_at,hard_deadline_at,deletion_authorized,dependency_closure_verified,mutation_uncertain)
 VALUES(p.study_id,'primary','supp-'||p_sha,p.earliest_delete_at,p.hard_deadline_at,true,true,false);
 UPDATE uv022_test.supplemental_plan SET claimed_at=at_clock WHERE request_sha256=p_sha;
 RETURN jsonb_build_object('status','ADMITTED_ONE_GET','requestSha256',p.request_sha256,
    'manifestSha256',p.manifest_sha256,'rightsSha256',p.rights_sha256);
END $$;
-- One atomic temporary original plus existing primary-retention registration.
CREATE FUNCTION uv022_test.store_supplemental_original(
 p_sha text,p_body bytea,p_hash text,p_fetched timestamptz)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,uv022_test AS $$
DECLARE p uv022_test.supplemental_plan%ROWTYPE; stop boolean;
 at_clock timestamptz; scoped_study text;
BEGIN
 -- Same study -> plan -> temporary original lock order as retirement.
 -- A disappeared/reassigned plan is never rebuilt after an unknown GET.
 SELECT study_id INTO scoped_study FROM uv022_test.supplemental_plan
  WHERE request_sha256=p_sha;
 IF NOT FOUND THEN RETURN 'NO_CLAIM'; END IF;
 SELECT deletion_stop INTO stop FROM uv022_test.study
  WHERE id=scoped_study FOR SHARE;
 IF NOT FOUND THEN RETURN 'HOLD_CUSTODY'; END IF;
 SELECT * INTO p FROM uv022_test.supplemental_plan
  WHERE request_sha256=p_sha AND study_id=scoped_study FOR UPDATE;
 IF NOT FOUND OR p.claimed_at IS NULL THEN RETURN 'NO_CLAIM'; END IF;
 at_clock:=clock_timestamp();
 IF EXISTS(SELECT 1 FROM uv022_test.supplemental_original WHERE request_sha256=p_sha)
 THEN RETURN 'HOLD_NO_REPLAY'; END IF;
 IF stop OR NOT p.fixture_reviewed OR at_clock>=p.hard_deadline_at OR
    -- Source adapters serialize fetch time to milliseconds. Compare its
    -- lower bound at the same precision, retaining the exact DB claim,
    -- exact upper bound, and independently read durable availability.
    p_fetched IS NULL OR p_fetched<date_trunc('milliseconds',p.claimed_at)
    OR p_fetched>at_clock OR p_body IS NULL OR
    octet_length(p_body) NOT BETWEEN 2 AND 1000000 OR p_hash IS NULL OR
    p_hash !~ '^[a-f0-9]{64}$' OR encode(sha256(p_body),'hex')<>p_hash
 THEN RETURN 'HOLD_CUSTODY'; END IF;
 -- Reuse the one exact custody deadline created by the one-use claim.
 IF NOT EXISTS(SELECT 1 FROM uv022_test.temporary_original t
  WHERE t.study_id=p.study_id AND t.lane='primary' AND t.id='supp-'||p_sha
   AND t.hard_deadline_at=p.hard_deadline_at AND NOT t.mutation_uncertain)
 THEN RETURN 'HOLD_CUSTODY'; END IF;
 INSERT INTO uv022_test.supplemental_original
 (study_id,request_sha256,custody_lane,original_id,response_bytes,fetched_at,committed_at)
 VALUES(p.study_id,p_sha,'primary','supp-'||p_sha,p_body,p_fetched,clock_timestamp());
 RETURN 'COMMITTED';
END $$;
-- The independent reader's fresh DB clock, NOT the in-transaction writer
-- timestamp, is the earliest evidence of durable as-of availability.
-- Independent reader only before the actual custody expiry.
CREATE FUNCTION uv022_test.read_supplemental_original(p_sha text)
RETURNS TABLE(request_sha256 text,manifest_sha256 text,rights_sha256 text,
 response_sha256 text,bytes integer,fetched_at_utc timestamptz,
 durable_read_at_utc timestamptz,response_bytes bytea)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,uv022_test AS $$
 SELECT p.request_sha256,p.manifest_sha256,p.rights_sha256,
 encode(o.response_sha256,'hex'),octet_length(o.response_bytes),o.fetched_at,
 clock_timestamp(),o.response_bytes
 FROM uv022_test.supplemental_original o
 JOIN uv022_test.supplemental_plan p USING(request_sha256)
 JOIN uv022_test.temporary_original t
  ON (t.study_id,t.lane,t.id)=(o.study_id,o.custody_lane,o.original_id)
 WHERE o.request_sha256=p_sha AND t.hard_deadline_at>clock_timestamp()
   AND NOT t.mutation_uncertain
$$;
-- Existing independent primary-retention transaction purges source
-- identifiers and any raw bytes together; immutable attempt hash remains.
CREATE FUNCTION uv022_test.purge_supplemental_plan_after_expiry()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,uv022_test AS $$
BEGIN
 IF OLD.lane='primary' AND OLD.id~'^supp-[a-f0-9]{64}$' THEN
  DELETE FROM uv022_test.supplemental_plan
   WHERE study_id=OLD.study_id AND request_sha256=substring(OLD.id FROM 6);
 END IF;
 RETURN OLD;
END $$;
CREATE TRIGGER uv022_purge_supplemental_plan_on_retire
AFTER DELETE ON uv022_test.temporary_original
FOR EACH ROW EXECUTE FUNCTION uv022_test.purge_supplemental_plan_after_expiry();

-- Unclaimed source plans have no original and no one-use attempt.
-- Reuse the existing retention login, never SOURCE, and honor deletion STOP.
CREATE FUNCTION uv022_test.retire_unclaimed_supplemental_plans(p_study text,p_limit integer)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,uv022_test AS $$
DECLARE stopped boolean; removed integer;
BEGIN
 IF p_limit IS NULL OR p_limit<1 OR p_limit>64 THEN RETURN 0; END IF;
 SELECT s.deletion_stop INTO stopped FROM uv022_test.study s
 WHERE s.id=p_study FOR SHARE;
 IF NOT FOUND OR stopped THEN RETURN 0; END IF;
 WITH due AS (
  SELECT p.request_sha256 FROM uv022_test.supplemental_plan p
  WHERE p.study_id=p_study AND p.claimed_at IS NULL
   AND p.hard_deadline_at<=clock_timestamp()
   AND NOT EXISTS(SELECT 1 FROM uv022_test.supplemental_attempt a
     WHERE a.request_sha256=p.request_sha256)
  ORDER BY p.hard_deadline_at,p.request_sha256 LIMIT p_limit
  FOR UPDATE OF p SKIP LOCKED
 ), deleted AS (
  DELETE FROM uv022_test.supplemental_plan p USING due d
  WHERE p.request_sha256=d.request_sha256 RETURNING 1
 )
 SELECT count(*)::integer INTO removed FROM deleted;
 RETURN removed;
END $$;

-- Read-only, non-identifying due census used for independent disposal
-- reconciliation. A separate role reads only counts; no raw/plan access.
CREATE FUNCTION uv022_test.read_unclaimed_supplemental_expiry_status(p_study text)
RETURNS TABLE(due_count integer,deletion_stop boolean,observed_at timestamptz)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,uv022_test AS $$
 SELECT (
  SELECT count(*)::integer FROM uv022_test.supplemental_plan p
  WHERE p.study_id=s.id AND p.claimed_at IS NULL
   AND p.hard_deadline_at<=clock_timestamp()
   AND NOT EXISTS(SELECT 1 FROM uv022_test.supplemental_attempt a
     WHERE a.request_sha256=p.request_sha256)
 ),s.deletion_stop,clock_timestamp()
 FROM uv022_test.study s WHERE s.id=p_study
$$;

ALTER TABLE uv022_test.supplemental_plan OWNER TO uv022_fixture_owner;
ALTER TABLE uv022_test.supplemental_attempt OWNER TO uv022_fixture_owner;
ALTER TABLE uv022_test.supplemental_original OWNER TO uv022_fixture_owner;
ALTER FUNCTION uv022_test.read_unclaimed_supplemental_expiry_status(text) OWNER TO uv022_fixture_owner;
ALTER FUNCTION uv022_test.retire_unclaimed_supplemental_plans(text,integer) OWNER TO uv022_fixture_owner;
ALTER FUNCTION uv022_test.purge_supplemental_plan_after_expiry() OWNER TO uv022_fixture_owner;
ALTER FUNCTION uv022_test.read_due_supplemental_original(text,text) OWNER TO uv022_fixture_owner;
ALTER FUNCTION uv022_test.claim_supplemental_original(text) OWNER TO uv022_fixture_owner;
ALTER FUNCTION uv022_test.store_supplemental_original(text,bytea,text,timestamptz) OWNER TO uv022_fixture_owner;
ALTER FUNCTION uv022_test.read_supplemental_original(text) OWNER TO uv022_fixture_owner;
REVOKE ALL ON uv022_test.supplemental_plan,uv022_test.supplemental_attempt,uv022_test.supplemental_original FROM PUBLIC;
REVOKE ALL ON FUNCTION uv022_test.read_unclaimed_supplemental_expiry_status(text),
 uv022_test.retire_unclaimed_supplemental_plans(text,integer),
 uv022_test.purge_supplemental_plan_after_expiry() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION uv022_test.retire_unclaimed_supplemental_plans(text,integer) TO uv022_fixture_retention;
GRANT EXECUTE ON FUNCTION uv022_test.read_unclaimed_supplemental_expiry_status(text) TO uv022_fixture_reader;
REVOKE ALL ON FUNCTION uv022_test.read_due_supplemental_original(text,text),
 uv022_test.claim_supplemental_original(text),
 uv022_test.store_supplemental_original(text,bytea,text,timestamptz),
 uv022_test.read_supplemental_original(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION uv022_test.read_due_supplemental_original(text,text),
 uv022_test.claim_supplemental_original(text),
 uv022_test.store_supplemental_original(text,bytea,text,timestamptz) TO uv022_fixture_source;
GRANT EXECUTE ON FUNCTION uv022_test.read_supplemental_original(text) TO uv022_fixture_reader;
