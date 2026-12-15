-- UV022 disposable PG16 prototype only. Not a production migration.
-- Production adapters must bind the actual existing ledger, rights and roles.
DO $$ BEGIN
 IF current_database() <> 'uv022_offline' OR current_setting('server_version_num')::int NOT BETWEEN 160000 AND 169999
 THEN RAISE EXCEPTION 'DISPOSABLE_PG16_ONLY'; END IF;
END $$;
CREATE SCHEMA uv022_test;
CREATE TABLE uv022_test.study (
 id text PRIMARY KEY,
 paid_stop boolean NOT NULL,
 deletion_stop boolean NOT NULL,
 remaining_units integer NOT NULL CHECK (remaining_units >= 0),
 protected_floor integer NOT NULL CHECK (protected_floor >= 0 AND remaining_units >= protected_floor),
 retention_batch_limit integer NOT NULL CHECK(retention_batch_limit>0)
);
CREATE TABLE uv022_test.opportunity (
 study_id text NOT NULL REFERENCES uv022_test.study(id),
 id text NOT NULL,
 starts_at timestamptz NOT NULL,
 ends_at timestamptz NOT NULL,
 units integer NOT NULL CHECK (units > 0),
 fixture_scope_verified boolean NOT NULL,
 fixture_rights_reviewed boolean NOT NULL,
 retention_eligible_seconds integer NOT NULL CHECK(retention_eligible_seconds>=0),
 retention_max_seconds integer NOT NULL CHECK(retention_max_seconds>retention_eligible_seconds),
 route_kind text NOT NULL DEFAULT 'SOURCE' CHECK(route_kind IN ('SOURCE','POST')),
 request_sha256 text CHECK(request_sha256~'^[a-f0-9]{64}$'),
 PRIMARY KEY (study_id,id),
 CHECK (starts_at < ends_at)
);
CREATE TABLE uv022_test.reservation (
 study_id text NOT NULL,
 opportunity_id text NOT NULL,
 units integer NOT NULL CHECK (units > 0),
 reserved_at timestamptz NOT NULL,
 dispatched_at timestamptz,
 request_sha256 text CHECK(request_sha256~'^[a-f0-9]{64}$'),
 PRIMARY KEY (study_id,opportunity_id),
 FOREIGN KEY (study_id,opportunity_id) REFERENCES uv022_test.opportunity(study_id,id)
);
CREATE TABLE uv022_test.temporary_original (
 study_id text NOT NULL REFERENCES uv022_test.study(id),
 lane text NOT NULL CHECK(lane IN ('primary','private','research')),
 id text NOT NULL,
 earliest_delete_at timestamptz NOT NULL,
 hard_deadline_at timestamptz NOT NULL,
 deletion_authorized boolean NOT NULL,
 dependency_closure_verified boolean NOT NULL,
 mutation_uncertain boolean NOT NULL DEFAULT false,
 PRIMARY KEY (study_id,lane,id),
 CHECK (earliest_delete_at <= hard_deadline_at)
);
CREATE INDEX ON uv022_test.temporary_original(study_id,hard_deadline_at);
CREATE INDEX ON uv022_test.temporary_original(study_id,lane,earliest_delete_at,hard_deadline_at);
CREATE TABLE uv022_test.retirement_receipt (
 receipt_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 study_id text NOT NULL REFERENCES uv022_test.study(id),
 lane text NOT NULL CHECK(lane IN ('primary','private','research')),
 committed_count integer NOT NULL CHECK(committed_count > 0),
 hard_overdue_before integer NOT NULL CHECK(hard_overdue_before>=0),
 recorded_at timestamptz NOT NULL
);
-- The study row provides one atomic reservation/retirement fence for this
-- prototype. Every production inventory mutation must use a compatible fence.
-- A prepared fixture is not real authenticated signed study authorization.
CREATE FUNCTION uv022_test.reserve_source(p_study text,p_id text,p_request_sha256 text DEFAULT NULL) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE s uv022_test.study%ROWTYPE; q uv022_test.opportunity%ROWTYPE; at_clock timestamptz;
BEGIN
 SELECT * INTO STRICT s FROM uv022_test.study WHERE id=p_study FOR UPDATE;
 SELECT * INTO STRICT q FROM uv022_test.opportunity WHERE study_id=p_study AND id=p_id;
 at_clock:=clock_timestamp();
 IF s.paid_stop OR NOT q.fixture_scope_verified OR NOT q.fixture_rights_reviewed THEN RETURN 'HOLD_SCOPE_OR_STOP'; END IF;
 IF q.request_sha256 IS DISTINCT FROM p_request_sha256 THEN RETURN 'HOLD_SCOPE_OR_STOP'; END IF;
 IF EXISTS (SELECT 1 FROM uv022_test.temporary_original WHERE study_id=p_study AND hard_deadline_at<=at_clock) THEN RETURN 'HOLD_OVERDUE_RETENTION'; END IF;
 IF EXISTS (SELECT 1 FROM uv022_test.reservation WHERE study_id=p_study AND opportunity_id=p_id) THEN RETURN 'HOLD_NO_REPLAY'; END IF;
 IF at_clock<q.starts_at OR at_clock>=q.ends_at THEN RETURN 'OUTSIDE_ORIGINAL_WINDOW'; END IF;
 IF q.route_kind='POST' AND NOT uv022_test.live_post_scope(p_study,p_id,at_clock) THEN RETURN 'HOLD_POST_SCOPE'; END IF;
 IF s.remaining_units-q.units<s.protected_floor THEN RETURN 'HOLD_BUDGET'; END IF;
 INSERT INTO uv022_test.reservation(study_id,opportunity_id,units,reserved_at,request_sha256) VALUES (p_study,p_id,q.units,at_clock,q.request_sha256);
 UPDATE uv022_test.study SET remaining_units=remaining_units-q.units WHERE id=p_study;
 RETURN 'RESERVED_TEST_ONLY';
END $$;
-- Independent fresh due-only deletion. No requirement for prior successful
-- receipts, paid arm, sibling success, PRE/POST completion or research status.
-- A real deletion STOP or unverified dependency closure is not bypassed.
CREATE FUNCTION uv022_test.retire_due(p_study text,p_lane text,p_limit integer)
RETURNS TABLE(receipt_id bigint,removed integer,hard_overdue_before integer) LANGUAGE plpgsql AS $$
DECLARE s uv022_test.study%ROWTYPE; n integer; overdue integer; rid bigint; at_clock timestamptz;
BEGIN
 IF p_lane IS NULL OR p_lane NOT IN ('primary','private','research') OR p_limit IS NULL OR p_limit<1 THEN RAISE EXCEPTION 'INVALID_RETENTION_SCOPE'; END IF;
 SELECT * INTO STRICT s FROM uv022_test.study WHERE id=p_study FOR UPDATE;
 IF s.deletion_stop THEN RAISE EXCEPTION 'DELETION_STOP'; END IF;
 IF p_limit>s.retention_batch_limit THEN RAISE EXCEPTION 'INVALID_RETENTION_SCOPE'; END IF;
 at_clock:=clock_timestamp();
 SELECT count(*)::int INTO overdue FROM uv022_test.temporary_original WHERE study_id=p_study AND lane=p_lane AND hard_deadline_at<=at_clock;
 WITH picked AS (
  SELECT t.id FROM uv022_test.temporary_original t
  WHERE t.study_id=p_study AND t.lane=p_lane AND t.earliest_delete_at<=at_clock
    AND t.deletion_authorized AND t.dependency_closure_verified AND NOT t.mutation_uncertain
  ORDER BY t.hard_deadline_at,t.id LIMIT p_limit FOR UPDATE
 ), deleted AS (
  DELETE FROM uv022_test.temporary_original t USING picked
  WHERE t.study_id=p_study AND t.lane=p_lane AND t.id=picked.id RETURNING t.id
 )
 SELECT count(*)::int INTO n FROM deleted;
 IF n=0 THEN RETURN QUERY SELECT NULL::bigint,0,overdue; RETURN; END IF;
 INSERT INTO uv022_test.retirement_receipt(study_id,lane,committed_count,hard_overdue_before,recorded_at)
 VALUES(p_study,p_lane,n,overdue,at_clock) RETURNING uv022_test.retirement_receipt.receipt_id INTO rid;
 RETURN QUERY SELECT rid,n,overdue;
END $$;

-- Fresh final dispatch fence. A reservation is not an HTTP request.
CREATE FUNCTION uv022_test.claim_dispatch(p_study text,p_id text,p_request_sha256 text DEFAULT NULL) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE s uv022_test.study%ROWTYPE; q uv022_test.opportunity%ROWTYPE; a uv022_test.reservation%ROWTYPE; at_clock timestamptz;
BEGIN
 SELECT * INTO STRICT s FROM uv022_test.study WHERE id=p_study FOR UPDATE;
 SELECT * INTO STRICT q FROM uv022_test.opportunity WHERE study_id=p_study AND id=p_id;
 SELECT * INTO a FROM uv022_test.reservation WHERE study_id=p_study AND opportunity_id=p_id FOR UPDATE;
 IF NOT FOUND THEN RETURN 'NO_COMMITTED_RESERVATION'; END IF;
 at_clock:=clock_timestamp();
 IF s.paid_stop OR NOT q.fixture_scope_verified OR NOT q.fixture_rights_reviewed THEN RETURN 'HOLD_SCOPE_OR_STOP'; END IF;
 IF q.request_sha256 IS DISTINCT FROM p_request_sha256 THEN RETURN 'HOLD_SCOPE_OR_STOP'; END IF;
 IF a.request_sha256 IS DISTINCT FROM q.request_sha256 THEN RETURN 'HOLD_SCOPE_OR_STOP'; END IF;
 IF a.dispatched_at IS NOT NULL THEN RETURN 'HOLD_NO_REPLAY'; END IF;
 IF EXISTS (SELECT 1 FROM uv022_test.temporary_original WHERE study_id=p_study AND hard_deadline_at<=at_clock) THEN RETURN 'HOLD_OVERDUE_RETENTION'; END IF;
 IF at_clock<q.starts_at OR at_clock>=q.ends_at THEN RETURN 'OUTSIDE_ORIGINAL_WINDOW'; END IF;
 IF q.route_kind='POST' AND NOT uv022_test.live_post_scope(p_study,p_id,at_clock) THEN RETURN 'HOLD_POST_SCOPE'; END IF;
 UPDATE uv022_test.reservation SET dispatched_at=at_clock WHERE study_id=p_study AND opportunity_id=p_id;
 RETURN 'DISPATCH_CLAIMED_TEST_ONLY';
END $$;
-- Exact bytes and temporary candidate work live in the same deletion boundary.
-- The raw-body clock begins at the earlier dispatch, never at delayed storage.
-- The fixture is deliberately not a real provider-rights or identity compiler.
CREATE TABLE uv022_test.source_binding (
 study_id text NOT NULL,
 opportunity_id text NOT NULL,
 original_id text NOT NULL,
 custody_lane text NOT NULL DEFAULT 'primary' CHECK(custody_lane='primary'),
 body bytea NOT NULL CHECK(octet_length(body)>0),
 body_sha256 bytea GENERATED ALWAYS AS (sha256(body)) STORED,
 bound_at timestamptz NOT NULL,
 member_count integer NOT NULL CHECK(member_count>=0),
 eligible_count integer NOT NULL CHECK(eligible_count>=0 AND eligible_count<=member_count),
 PRIMARY KEY(study_id,opportunity_id),
 UNIQUE(study_id,original_id),
 FOREIGN KEY(study_id,opportunity_id) REFERENCES uv022_test.reservation(study_id,opportunity_id),
 FOREIGN KEY(study_id,custody_lane,original_id) REFERENCES uv022_test.temporary_original(study_id,lane,id) ON DELETE CASCADE
);
CREATE TABLE uv022_test.pre_candidate (
 study_id text NOT NULL,
 opportunity_id text NOT NULL,
 member_key text NOT NULL,
 PRIMARY KEY(study_id,opportunity_id,member_key),
 FOREIGN KEY(study_id,opportunity_id) REFERENCES uv022_test.source_binding(study_id,opportunity_id) ON DELETE CASCADE
);
-- Non-content attempt outcome survives the temporary raw lifetime. The
-- irreversible reservation also prevents replay after raw data expires.
CREATE TABLE uv022_test.source_outcome (
 study_id text NOT NULL,
 opportunity_id text NOT NULL,
 http_status integer NOT NULL CHECK(http_status BETWEEN 100 AND 599),
 recorded_at timestamptz NOT NULL,
 PRIMARY KEY(study_id,opportunity_id),
 FOREIGN KEY(study_id,opportunity_id) REFERENCES uv022_test.reservation(study_id,opportunity_id)
);
CREATE FUNCTION uv022_test.record_source_outcome(p_study text,p_id text,p_http integer) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE a uv022_test.reservation%ROWTYPE;
BEGIN
 SELECT * INTO a FROM uv022_test.reservation WHERE study_id=p_study AND opportunity_id=p_id FOR UPDATE;
 IF NOT FOUND OR a.dispatched_at IS NULL THEN RETURN 'NO_DISPATCH_CLAIM'; END IF;
 IF p_http IS NULL OR p_http=200 OR p_http NOT BETWEEN 100 AND 599 THEN RAISE EXCEPTION 'INVALID_OUTCOME'; END IF;
 IF EXISTS(SELECT 1 FROM uv022_test.source_outcome WHERE study_id=p_study AND opportunity_id=p_id) THEN RETURN 'HOLD_NO_REPLAY'; END IF;
 INSERT INTO uv022_test.source_outcome VALUES(p_study,p_id,p_http,clock_timestamp());
 RETURN 'OUTCOME_COMMITTED_TEST_ONLY';
END $$;
CREATE FUNCTION uv022_test.bind_and_enqueue(p_study text,p_opportunity text,p_original text,p_body bytea,p_members integer,p_eligible text[]) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE a uv022_test.reservation%ROWTYPE; q uv022_test.opportunity%ROWTYPE; n integer; at_clock timestamptz; hard_at timestamptz;
BEGIN
 -- Same lock order as reservation/retirement: study then reservation.
 PERFORM 1 FROM uv022_test.study WHERE id=p_study FOR UPDATE;
 SELECT * INTO a FROM uv022_test.reservation WHERE study_id=p_study AND opportunity_id=p_opportunity FOR UPDATE;
 IF NOT FOUND THEN RETURN 'NO_COMMITTED_RESERVATION'; END IF;
 IF a.dispatched_at IS NULL THEN RETURN 'NO_DISPATCH_CLAIM'; END IF;
 IF EXISTS(SELECT 1 FROM uv022_test.source_outcome WHERE study_id=p_study AND opportunity_id=p_opportunity) THEN RETURN 'HOLD_NO_REPLAY'; END IF;
 SELECT * INTO STRICT q FROM uv022_test.opportunity WHERE study_id=p_study AND id=p_opportunity;
 at_clock:=clock_timestamp();
 IF a.request_sha256 IS DISTINCT FROM q.request_sha256 THEN RETURN 'HOLD_SCOPE_OR_STOP'; END IF;
 hard_at:=a.dispatched_at+make_interval(secs=>q.retention_max_seconds);
 IF NOT q.fixture_rights_reviewed OR NOT q.fixture_scope_verified OR at_clock>=hard_at THEN RETURN 'HOLD_SOURCE_CUSTODY'; END IF;
 IF p_body IS NULL OR octet_length(p_body)=0 OR p_members IS NULL OR p_members<0 OR p_eligible IS NULL OR p_original IS NULL OR p_original='' THEN RAISE EXCEPTION 'INVALID_FIXTURE_MEMBERS'; END IF;
 n:=cardinality(p_eligible);
 IF q.route_kind='POST' AND (n<>0 OR NOT uv022_test.live_post_scope(p_study,p_opportunity,at_clock)) THEN RETURN 'HOLD_POST_SCOPE'; END IF;
 IF n>p_members OR EXISTS(SELECT 1 FROM unnest(p_eligible) AS m(k) WHERE k IS NULL OR k='') OR (SELECT count(DISTINCT k) FROM unnest(p_eligible) AS m(k))<>n THEN RAISE EXCEPTION 'INVALID_FIXTURE_MEMBERS'; END IF;
 -- All raw dependents in this prototype are in the same cascading boundary.
 -- No PRE-completion prerequisite; no lawful durable Packet B is stored here.
 INSERT INTO uv022_test.temporary_original VALUES(p_study,'primary',p_original,a.dispatched_at+make_interval(secs=>q.retention_eligible_seconds),hard_at,true,true,false);
 INSERT INTO uv022_test.source_binding(study_id,opportunity_id,original_id,body,bound_at,member_count,eligible_count) VALUES(p_study,p_opportunity,p_original,p_body,at_clock,p_members,n);
 INSERT INTO uv022_test.pre_candidate SELECT p_study,p_opportunity,k FROM unnest(p_eligible) AS m(k);
 INSERT INTO uv022_test.source_outcome VALUES(p_study,p_opportunity,200,at_clock);
 RETURN 'BOUND_AND_ENQUEUED_TEST_ONLY';
END $$;
CREATE FUNCTION uv022_test.read_source_evidence(p_study text,p_id text)
RETURNS TABLE(original_id text,body_sha256 text,member_count integer,eligible_count integer,enqueued_count integer,request_sha256 text)
LANGUAGE sql STABLE AS $$
 SELECT b.original_id,encode(sha256(b.body),'hex'),b.member_count,b.eligible_count,
   (SELECT count(*)::int FROM uv022_test.pre_candidate c WHERE c.study_id=b.study_id AND c.opportunity_id=b.opportunity_id),a.request_sha256
 FROM uv022_test.source_binding b JOIN uv022_test.reservation a USING(study_id,opportunity_id) WHERE b.study_id=p_study AND b.opportunity_id=p_id
$$;
CREATE FUNCTION uv022_test.read_source_outcome(p_study text,p_id text) RETURNS integer LANGUAGE sql STABLE AS $$
 SELECT http_status FROM uv022_test.source_outcome WHERE study_id=p_study AND opportunity_id=p_id
$$;
CREATE FUNCTION uv022_test.read_retirement_receipt(p_study text,p_lane text,p_receipt bigint) RETURNS TABLE(committed_count integer,hard_overdue_before integer) LANGUAGE sql STABLE AS $$
 SELECT r.committed_count,r.hard_overdue_before FROM uv022_test.retirement_receipt r WHERE study_id=p_study AND lane=p_lane AND receipt_id=p_receipt
$$;
CREATE FUNCTION uv022_test.read_retention_status(p_study text,p_lane text)
RETURNS TABLE(due_count integer,hard_overdue integer) LANGUAGE sql STABLE AS $$
 SELECT count(*) FILTER(WHERE earliest_delete_at<=statement_timestamp())::int,
        count(*) FILTER(WHERE hard_deadline_at<=statement_timestamp())::int
 FROM uv022_test.temporary_original WHERE study_id=p_study AND lane=p_lane
$$;

-- F026: independent review and atomic durable PRE fragment. Fixture only.
-- Scope rows and reviewed source-to-packet link expire with the raw candidate.
-- Durable packet has no provider IDs, source hashes or exact source timestamps.
CREATE TABLE uv022_test.cohort_split (
 study_id text NOT NULL REFERENCES uv022_test.study(id),
 cohort_bucket bigint NOT NULL CHECK(cohort_bucket>=0),
 split text NOT NULL CHECK(split IN ('train','validation','test')),
 PRIMARY KEY(study_id,cohort_bucket),
 UNIQUE(study_id,cohort_bucket,split)
);
CREATE TABLE uv022_test.pre_scope (
 study_id text NOT NULL, opportunity_id text NOT NULL, member_key text NOT NULL,
 cutoff_at timestamptz NOT NULL, review_lead_seconds integer NOT NULL CHECK(review_lead_seconds>=0),
 horizon text NOT NULL CHECK(horizon IN ('T-24h','T-6h','T-90m')),
 cohort_bucket bigint NOT NULL, split text NOT NULL,
 dictionary_sha256 text NOT NULL CHECK(dictionary_sha256~'^[a-f0-9]{64}$'),
 terms_sha256 text NOT NULL CHECK(terms_sha256~'^[a-f0-9]{64}$'),
 derived_review_sha256 text NOT NULL CHECK(derived_review_sha256~'^[a-f0-9]{64}$'),
 field_rules jsonb NOT NULL CHECK(jsonb_typeof(field_rules)='object'),
 fixture_post_plan jsonb,
 PRIMARY KEY(study_id,opportunity_id,member_key),
 FOREIGN KEY(study_id,opportunity_id,member_key) REFERENCES uv022_test.pre_candidate ON DELETE CASCADE,
 FOREIGN KEY(study_id,cohort_bucket,split) REFERENCES uv022_test.cohort_split(study_id,cohort_bucket,split)
);
CREATE TABLE uv022_test.packet_b (
 packet_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 study_id text NOT NULL, cohort_bucket bigint NOT NULL, split text NOT NULL,
 packet jsonb NOT NULL,
 independently_verified boolean NOT NULL DEFAULT false,
 FOREIGN KEY(study_id,cohort_bucket,split) REFERENCES uv022_test.cohort_split(study_id,cohort_bucket,split)
);
CREATE TABLE uv022_test.pre_review (
 study_id text NOT NULL, opportunity_id text NOT NULL, member_key text NOT NULL,
 reviewed_at timestamptz NOT NULL, packet jsonb NOT NULL,
 verified_at timestamptz,
 packet_id uuid UNIQUE REFERENCES uv022_test.packet_b(packet_id),
 PRIMARY KEY(study_id,opportunity_id,member_key),
 FOREIGN KEY(study_id,opportunity_id,member_key) REFERENCES uv022_test.pre_scope ON DELETE CASCADE
);
CREATE FUNCTION uv022_test.valid_pre_packet(p jsonb,s uv022_test.pre_scope) RETURNS boolean
LANGUAGE plpgsql AS $$
DECLARE keys text[]:=ARRAY['horizon','cohortBucket','split','dictionarySha256','termsSha256','derivedReviewSha256','qualityMask','featureValues','fieldDispositions','missingness','labelState']; names text[]; f record; d text; v jsonb;
BEGIN
 IF p IS NULL OR jsonb_typeof(p)<>'object' OR NOT (p ?& keys) OR p-keys<>'{}'::jsonb THEN RETURN false; END IF;
 IF p->>'horizon' IS DISTINCT FROM s.horizon OR p->'cohortBucket' IS DISTINCT FROM to_jsonb(s.cohort_bucket) OR p->>'split' IS DISTINCT FROM s.split
 OR p->>'dictionarySha256' IS DISTINCT FROM s.dictionary_sha256 OR p->>'termsSha256' IS DISTINCT FROM s.terms_sha256 OR p->>'derivedReviewSha256' IS DISTINCT FROM s.derived_review_sha256
 OR p->>'labelState' IS DISTINCT FROM 'not_due' OR jsonb_typeof(p->'qualityMask')<>'number' OR (p->>'qualityMask') !~ '^[0-9]+$'
 OR jsonb_typeof(p->'featureValues')<>'object' OR jsonb_typeof(p->'fieldDispositions')<>'object' OR jsonb_typeof(p->'missingness')<>'object' THEN RETURN false; END IF;
 SELECT array_agg(k) INTO names FROM jsonb_object_keys(s.field_rules) AS a(k);
 IF cardinality(names) IS DISTINCT FROM 16 OR NOT ((p->'fieldDispositions') ?& names) OR NOT ((p->'missingness') ?& names)
 OR (p->'fieldDispositions')-names<>'{}'::jsonb OR (p->'missingness')-names<>'{}'::jsonb OR (p->'featureValues')-names<>'{}'::jsonb THEN RETURN false; END IF;
 FOR f IN SELECT key,value FROM jsonb_each(s.field_rules) LOOP
  d:=p->'fieldDispositions'->>f.key; v:=p->'featureValues'->f.key;
  IF d IS NULL OR (p->'missingness'->f.key) IS DISTINCT FROM to_jsonb(d<>'observed') THEN RETURN false; END IF;
  IF f.value->>'mode'='not_released' THEN
   IF d<>'LONG_TERM_RIGHTS_REQUIRED' OR v IS NOT NULL THEN RETURN false; END IF;
  ELSIF f.value->>'mode'='integer' THEN
   IF d='observed' THEN
    IF v IS NULL OR jsonb_typeof(v)<>'number' OR (v#>>'{}') !~ '^-?[0-9]+$' THEN RETURN false; END IF;
    IF (v#>>'{}')::numeric<(f.value->>'min')::numeric OR (v#>>'{}')::numeric>(f.value->>'max')::numeric THEN RETURN false; END IF;
   ELSIF d NOT IN ('missing','censored','not_due') OR v IS NOT NULL THEN RETURN false;
   END IF;
  ELSE RETURN false;
  END IF;
 END LOOP;
 RETURN true;
END $$;
CREATE FUNCTION uv022_test.issue_pre_review(p_study text,p_id text,p_member text,p_digest text,p_packet jsonb) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE s uv022_test.pre_scope%ROWTYPE; b uv022_test.source_binding%ROWTYPE; expiry timestamptz; at_clock timestamptz;
BEGIN
 PERFORM 1 FROM uv022_test.study WHERE id=p_study FOR UPDATE;
 SELECT * INTO s FROM uv022_test.pre_scope WHERE study_id=p_study AND opportunity_id=p_id AND member_key=p_member;
 IF NOT FOUND THEN RETURN 'HOLD_REVIEW_SCOPE'; END IF;
 SELECT * INTO STRICT b FROM uv022_test.source_binding WHERE study_id=p_study AND opportunity_id=p_id;
 SELECT hard_deadline_at INTO STRICT expiry FROM uv022_test.temporary_original WHERE study_id=p_study AND lane=b.custody_lane AND id=b.original_id;
 at_clock:=clock_timestamp();
 IF b.bound_at>at_clock OR at_clock>=least(s.cutoff_at,expiry) OR at_clock+make_interval(secs=>s.review_lead_seconds)>=least(s.cutoff_at,expiry) THEN RETURN 'HOLD_CUTOFF_OR_CUSTODY'; END IF;
 IF p_digest IS DISTINCT FROM encode(sha256(b.body),'hex') OR NOT uv022_test.valid_pre_packet(p_packet,s) THEN RETURN 'HOLD_REVIEW_SCOPE'; END IF;
 IF EXISTS(SELECT 1 FROM uv022_test.pre_review WHERE study_id=p_study AND opportunity_id=p_id AND member_key=p_member) THEN RETURN 'HOLD_NO_REPLAY'; END IF;
 INSERT INTO uv022_test.pre_review(study_id,opportunity_id,member_key,reviewed_at,packet) VALUES(p_study,p_id,p_member,at_clock,p_packet);
 RETURN 'REVIEWED_TEST_ONLY';
END $$;
CREATE FUNCTION uv022_test.read_reviewed_pre(p_study text,p_id text,p_member text) RETURNS jsonb LANGUAGE sql STABLE AS $$
 SELECT r.packet FROM uv022_test.pre_review r WHERE r.study_id=p_study AND r.opportunity_id=p_id AND r.member_key=p_member
$$;
CREATE FUNCTION uv022_test.commit_reviewed_pre(p_study text,p_id text,p_member text)
RETURNS TABLE(status text,result_packet_id uuid) LANGUAGE plpgsql AS $$
DECLARE s uv022_test.pre_scope%ROWTYPE; b uv022_test.source_binding%ROWTYPE; v uv022_test.pre_review%ROWTYPE; expiry timestamptz; rid uuid; at_clock timestamptz;
BEGIN
 PERFORM 1 FROM uv022_test.study WHERE id=p_study FOR UPDATE;
 SELECT * INTO v FROM uv022_test.pre_review WHERE study_id=p_study AND opportunity_id=p_id AND member_key=p_member FOR UPDATE;
 IF NOT FOUND THEN RETURN QUERY SELECT 'NO_REVIEW'::text,NULL::uuid; RETURN; END IF;
 IF v.packet_id IS NOT NULL THEN RETURN QUERY SELECT 'HOLD_NO_REPLAY'::text,NULL::uuid; RETURN; END IF;
 SELECT * INTO STRICT s FROM uv022_test.pre_scope WHERE study_id=p_study AND opportunity_id=p_id AND member_key=p_member;
 SELECT * INTO STRICT b FROM uv022_test.source_binding WHERE study_id=p_study AND opportunity_id=p_id;
 SELECT hard_deadline_at INTO STRICT expiry FROM uv022_test.temporary_original WHERE study_id=p_study AND lane=b.custody_lane AND id=b.original_id;
 at_clock:=clock_timestamp();
 IF v.reviewed_at>at_clock OR at_clock>=least(s.cutoff_at,expiry) THEN RETURN QUERY SELECT 'HOLD_CUTOFF_OR_CUSTODY'::text,NULL::uuid; RETURN; END IF;
 IF NOT uv022_test.valid_pre_packet(v.packet,s) THEN RETURN QUERY SELECT 'HOLD_REVIEW_SCOPE'::text,NULL::uuid; RETURN; END IF;
 INSERT INTO uv022_test.packet_b(study_id,cohort_bucket,split,packet) VALUES(p_study,s.cohort_bucket,s.split,v.packet) RETURNING packet_id INTO rid;
 UPDATE uv022_test.pre_review SET packet_id=rid WHERE study_id=p_study AND opportunity_id=p_id AND member_key=p_member;
 -- Recheck after write work, before transaction success. A late operation
 -- rolls back rather than certifying a late fragment.
 IF clock_timestamp()>=least(s.cutoff_at,expiry) THEN RAISE EXCEPTION 'PRE_CUTOFF_OR_CUSTODY_ELAPSED'; END IF;
 RETURN QUERY SELECT 'COMMITTED'::text,rid;
END $$;
-- A fresh independent observation of the already committed row establishes
-- that the writer committed before both original boundaries. An unverified
-- pending fragment is not a durable eligible record.
CREATE FUNCTION uv022_test.read_independent_pre(p_study text,p_id text,p_member text,p_packet uuid) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE v uv022_test.pre_review%ROWTYPE; s uv022_test.pre_scope%ROWTYPE; b uv022_test.source_binding%ROWTYPE; expiry timestamptz; observed_at timestamptz; result jsonb;
BEGIN
 PERFORM 1 FROM uv022_test.study WHERE id=p_study FOR UPDATE;
 SELECT * INTO v FROM uv022_test.pre_review WHERE study_id=p_study AND opportunity_id=p_id AND member_key=p_member AND packet_id=p_packet FOR UPDATE;
 IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT * INTO STRICT s FROM uv022_test.pre_scope WHERE study_id=p_study AND opportunity_id=p_id AND member_key=p_member;
 SELECT * INTO STRICT b FROM uv022_test.source_binding WHERE study_id=p_study AND opportunity_id=p_id;
 SELECT hard_deadline_at INTO STRICT expiry FROM uv022_test.temporary_original WHERE study_id=p_study AND lane=b.custody_lane AND id=b.original_id;
 SELECT p.packet INTO result FROM uv022_test.packet_b p WHERE p.study_id=p_study AND p.packet_id=p_packet;
 observed_at:=clock_timestamp();
 IF result IS NULL OR result IS DISTINCT FROM v.packet OR NOT uv022_test.valid_pre_packet(result,s) OR observed_at>=least(s.cutoff_at,expiry) OR observed_at<v.reviewed_at THEN RETURN NULL; END IF;
 -- No new provider call or review. This restricted independent verifier can
 -- only mark the exact matching committed row; it has no general table writes.
 UPDATE uv022_test.packet_b SET independently_verified=true WHERE study_id=p_study AND packet_id=p_packet;
 UPDATE uv022_test.pre_review SET verified_at=coalesce(verified_at,observed_at) WHERE study_id=p_study AND opportunity_id=p_id AND member_key=p_member;
 RETURN result;
END $$;
CREATE FUNCTION uv022_test.read_durable_packet(p_study text,p_packet uuid) RETURNS jsonb LANGUAGE sql STABLE AS $$
 SELECT b.packet FROM uv022_test.packet_b b WHERE b.study_id=p_study AND b.packet_id=p_packet AND b.independently_verified
$$;
-- The temporary mapping is deleted with the original. Pending/unverified
-- fragments cannot silently survive as durable research inventory.
CREATE FUNCTION uv022_test.discard_unverified_pre() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD.packet_id IS NOT NULL THEN
  DELETE FROM uv022_test.packet_b WHERE packet_id=OLD.packet_id AND NOT independently_verified;
 END IF;
 RETURN OLD;
END $$;
CREATE TRIGGER discard_unverified_pre AFTER DELETE ON uv022_test.pre_review FOR EACH ROW EXECUTE FUNCTION uv022_test.discard_unverified_pre();

-- Detached POST fixture: the reviewed geometry is separately rights-scoped
-- temporary custody, NOT an indefinitely retained identity map or a new paid
-- opportunity. The production signer, real source rights and geometry remain
-- unresolved. PRE and POST use the same reservation/dispatch/budget ledger.
CREATE TABLE uv022_test.post_scope (
 study_id text NOT NULL, opportunity_id text NOT NULL,
 packet_id uuid NOT NULL UNIQUE REFERENCES uv022_test.packet_b(packet_id),
 custody_lane text NOT NULL DEFAULT 'private' CHECK(custody_lane='private'),
 custody_id text NOT NULL,
 leg_key text NOT NULL, baseline_ms bigint NOT NULL,
 rights_review_sha256 text NOT NULL CHECK(rights_review_sha256~'^[a-f0-9]{64}$'),
 min_minutes numeric NOT NULL, max_minutes numeric NOT NULL CHECK(max_minutes>=min_minutes),
 reviewed_delta_ms bigint,
 PRIMARY KEY(study_id,opportunity_id,packet_id),
 UNIQUE(study_id,opportunity_id,leg_key),
 FOREIGN KEY(study_id,opportunity_id) REFERENCES uv022_test.opportunity,
 FOREIGN KEY(study_id,custody_lane,custody_id) REFERENCES uv022_test.temporary_original(study_id,lane,id) ON DELETE CASCADE
);
CREATE TABLE uv022_test.packet_outcome (
 packet_id uuid PRIMARY KEY REFERENCES uv022_test.packet_b(packet_id),
 revision_event smallint NOT NULL CHECK(revision_event IN (0,1)),
 independently_verified boolean NOT NULL DEFAULT false
);
CREATE FUNCTION uv022_test.live_post_scope(p_study text,p_id text,p_clock timestamptz) RETURNS boolean LANGUAGE sql STABLE AS $$
 SELECT EXISTS(SELECT 1 FROM uv022_test.post_scope d
 JOIN uv022_test.temporary_original t ON (t.study_id,t.lane,t.id)=(d.study_id,d.custody_lane,d.custody_id)
 WHERE d.study_id=p_study AND d.opportunity_id=p_id AND p_clock<t.hard_deadline_at AND NOT t.mutation_uncertain)
$$;
-- A live peer cannot authorize settlement for an expired member.
CREATE FUNCTION uv022_test.live_post_member(p_study text,p_id text,p_packet uuid,p_clock timestamptz) RETURNS boolean LANGUAGE sql STABLE AS $$
 SELECT EXISTS(SELECT 1 FROM uv022_test.post_scope d
 JOIN uv022_test.temporary_original t ON (t.study_id,t.lane,t.id)=(d.study_id,d.custody_lane,d.custody_id)
 WHERE d.study_id=p_study AND d.opportunity_id=p_id AND d.packet_id=p_packet AND p_clock<t.hard_deadline_at AND NOT t.mutation_uncertain)
$$;
-- The fixture administrator preloads an exact prospective plan on the
-- original PRE scope. A distinct review actor must bind that plan while PRE
-- evidence is still accessible and independently verified.
CREATE FUNCTION uv022_test.issue_detached_post(p_study text,p_pre text,p_member text,p_plan jsonb) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE s uv022_test.pre_scope%ROWTYPE; v uv022_test.pre_review%ROWTYPE; b uv022_test.source_binding%ROWTYPE; q uv022_test.opportunity%ROWTYPE;
 expiry timestamptz; at_clock timestamptz; base_at timestamptz; retire_at timestamptz; expires_at timestamptz;
 keys text[]:=ARRAY['opportunityId','legKey','baselineMs','retireAfterMs','expiresMs','reviewSha256','minMinutes','maxMinutes','target'];
BEGIN
 PERFORM 1 FROM uv022_test.study WHERE id=p_study FOR UPDATE;
 SELECT * INTO s FROM uv022_test.pre_scope WHERE study_id=p_study AND opportunity_id=p_pre AND member_key=p_member;
 IF NOT FOUND OR s.horizon<>'T-6h' OR p_plan IS NULL OR s.fixture_post_plan IS DISTINCT FROM p_plan THEN RETURN 'HOLD_POST_SCOPE'; END IF;
 IF jsonb_typeof(p_plan)<>'object' OR NOT(p_plan ?& keys) OR p_plan-keys<>'{}'::jsonb
 OR p_plan->>'target' IS DISTINCT FROM 'provider_schedule_revision_abs_ge_15_min'
 OR coalesce(p_plan->>'reviewSha256','') !~ '^[a-f0-9]{64}$'
 OR jsonb_typeof(p_plan->'legKey') IS DISTINCT FROM 'string' OR coalesce(p_plan->>'legKey','') !~ '^[a-z0-9-]+$'
 OR jsonb_typeof(p_plan->'opportunityId') IS DISTINCT FROM 'string'
 OR jsonb_typeof(p_plan->'baselineMs') IS DISTINCT FROM 'number' OR jsonb_typeof(p_plan->'retireAfterMs') IS DISTINCT FROM 'number' OR jsonb_typeof(p_plan->'expiresMs') IS DISTINCT FROM 'number'
 OR coalesce(p_plan->>'baselineMs','') !~ '^[0-9]{1,13}$'
 OR coalesce(p_plan->>'retireAfterMs','') !~ '^[0-9]{1,13}$'
 OR coalesce(p_plan->>'expiresMs','') !~ '^[0-9]{1,13}$'
 OR jsonb_typeof(p_plan->'minMinutes')<>'number' OR jsonb_typeof(p_plan->'maxMinutes')<>'number'
 THEN RETURN 'HOLD_POST_SCOPE'; END IF;
 SELECT * INTO v FROM uv022_test.pre_review WHERE study_id=p_study AND opportunity_id=p_pre AND member_key=p_member;
 IF NOT FOUND OR v.verified_at IS NULL OR NOT EXISTS(SELECT 1 FROM uv022_test.packet_b p WHERE p.packet_id=v.packet_id AND p.study_id=p_study AND p.independently_verified) THEN RETURN 'HOLD_POST_SCOPE'; END IF;
 SELECT * INTO STRICT b FROM uv022_test.source_binding WHERE study_id=p_study AND opportunity_id=p_pre;
 SELECT hard_deadline_at INTO STRICT expiry FROM uv022_test.temporary_original WHERE (study_id,lane,id)=(p_study,b.custody_lane,b.original_id);
 SELECT * INTO q FROM uv022_test.opportunity WHERE study_id=p_study AND id=p_plan->>'opportunityId';
 IF NOT FOUND OR q.route_kind<>'POST' OR NOT q.fixture_scope_verified OR NOT q.fixture_rights_reviewed THEN RETURN 'HOLD_POST_SCOPE'; END IF;
 at_clock:=clock_timestamp();
 base_at:=to_timestamp((p_plan->>'baselineMs')::numeric/1000);
 retire_at:=to_timestamp((p_plan->>'retireAfterMs')::numeric/1000);
 expires_at:=to_timestamp((p_plan->>'expiresMs')::numeric/1000);
 IF at_clock>=least(s.cutoff_at,expiry) OR v.verified_at>at_clock OR s.cutoff_at>=base_at OR base_at>q.starts_at OR q.starts_at<=at_clock
 OR q.ends_at>retire_at OR retire_at>=expires_at OR (p_plan->>'minMinutes')::numeric>(p_plan->>'maxMinutes')::numeric THEN RETURN 'HOLD_POST_SCOPE'; END IF;
 IF EXISTS(SELECT 1 FROM uv022_test.post_scope WHERE study_id=p_study AND (packet_id=v.packet_id OR (opportunity_id=q.id AND leg_key=p_plan->>'legKey'))) OR EXISTS(SELECT 1 FROM uv022_test.reservation WHERE study_id=p_study AND opportunity_id=q.id) THEN RETURN 'HOLD_NO_REPLAY'; END IF;
 INSERT INTO uv022_test.temporary_original(study_id,lane,id,earliest_delete_at,hard_deadline_at,deletion_authorized,dependency_closure_verified,mutation_uncertain)
 VALUES(p_study,'private','post-'||v.packet_id::text,retire_at,expires_at,true,true,false);
 INSERT INTO uv022_test.post_scope(study_id,opportunity_id,packet_id,custody_id,leg_key,baseline_ms,rights_review_sha256,min_minutes,max_minutes)
 VALUES(p_study,q.id,v.packet_id,'post-'||v.packet_id::text,p_plan->>'legKey',(p_plan->>'baselineMs')::bigint,p_plan->>'reviewSha256',(p_plan->>'minMinutes')::numeric,(p_plan->>'maxMinutes')::numeric);
 RETURN 'DETACHED_REVIEWED_TEST_ONLY';
END $$;
-- Review the exact POST bytes, not a caller-supplied label. Exact signed
-- milliseconds remain temporary; only the reviewed binary event survives. This parser is
-- deliberately for synthetic fixture data; actual AeroDataBox field and leg
-- semantics need independent review. The conditional target is never gate-out.
CREATE FUNCTION uv022_test.issue_post_review(p_study text,p_id text,p_packet uuid,p_digest text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE d uv022_test.post_scope%ROWTYPE; b uv022_test.source_binding%ROWTYPE; p jsonb; member jsonb; matches integer; expiry timestamptz; at_clock timestamptz; delta_ms bigint;
BEGIN
 PERFORM 1 FROM uv022_test.study WHERE id=p_study FOR UPDATE;
 SELECT * INTO d FROM uv022_test.post_scope WHERE study_id=p_study AND opportunity_id=p_id AND packet_id=p_packet;
 IF NOT FOUND THEN RETURN 'HOLD_POST_SCOPE'; END IF;
 IF d.reviewed_delta_ms IS NOT NULL THEN RETURN 'HOLD_NO_REPLAY'; END IF;
 SELECT * INTO b FROM uv022_test.source_binding WHERE study_id=p_study AND opportunity_id=p_id;
 IF NOT FOUND THEN RETURN 'NO_POST_ORIGINAL'; END IF;
 SELECT hard_deadline_at INTO STRICT expiry FROM uv022_test.temporary_original WHERE (study_id,lane,id)=(p_study,b.custody_lane,b.original_id);
 at_clock:=clock_timestamp();
 IF at_clock>=expiry OR NOT uv022_test.live_post_member(p_study,p_id,p_packet,at_clock) OR b.bound_at<to_timestamp(d.baseline_ms::numeric/1000) OR b.bound_at>at_clock THEN RETURN 'HOLD_POST_SCOPE'; END IF;
 IF p_digest IS DISTINCT FROM encode(sha256(b.body),'hex') THEN RETURN 'HOLD_POST_SCOPE'; END IF;
 BEGIN p:=convert_from(b.body,'UTF8')::jsonb;
 EXCEPTION WHEN data_exception THEN RETURN 'HOLD_POST_SCOPE'; END;
 -- Fixture envelope: one shared physical original, isolated member checks.
 IF jsonb_typeof(p) IS DISTINCT FROM 'object' OR jsonb_typeof(p->'fixturePostMembers') IS DISTINCT FROM 'array'
 OR p-ARRAY['fixturePostMembers']<>'{}'::jsonb THEN RETURN 'HOLD_POST_SCOPE'; END IF;
 SELECT count(*)::int INTO matches FROM jsonb_array_elements(p->'fixturePostMembers') AS r(value) WHERE r.value->>'legKey'=d.leg_key;
 IF matches=0 THEN RETURN 'NO_POST_MEMBER'; END IF;
 IF matches<>1 THEN RETURN 'HOLD_POST_MEMBER_AMBIGUOUS'; END IF;
 SELECT r.value INTO member FROM jsonb_array_elements(p->'fixturePostMembers') AS r(value) WHERE r.value->>'legKey'=d.leg_key;
 IF jsonb_typeof(member) IS DISTINCT FROM 'object' OR NOT(member ?& ARRAY['legKey','reportedScheduledMs','evidenceType'])
 OR member-ARRAY['legKey','reportedScheduledMs','evidenceType']<>'{}'::jsonb
 OR member->>'evidenceType' IS DISTINCT FROM 'reported_schedule_revision'
 OR jsonb_typeof(member->'reportedScheduledMs') IS DISTINCT FROM 'number' OR coalesce(member->>'reportedScheduledMs','') !~ '^[0-9]{1,13}$' THEN RETURN 'HOLD_POST_SCOPE'; END IF;
 delta_ms:=(member->>'reportedScheduledMs')::bigint-d.baseline_ms;
 IF delta_ms::numeric<d.min_minutes*60000 OR delta_ms::numeric>d.max_minutes*60000 THEN RETURN 'HOLD_POST_SCOPE'; END IF;
 UPDATE uv022_test.post_scope SET reviewed_delta_ms=delta_ms WHERE study_id=p_study AND opportunity_id=p_id AND packet_id=p_packet;
 RETURN 'POST_REVIEWED_TEST_ONLY';
END $$;
CREATE FUNCTION uv022_test.reviewed_post_value(p_study text,p_id text,p_packet uuid) RETURNS jsonb LANGUAGE sql STABLE AS $$
 SELECT jsonb_build_object('packetId',d.packet_id,'targetKind','provider_schedule_revision_abs_ge_15_min','state','observed','value',(CASE WHEN abs(d.reviewed_delta_ms)>=900000 THEN 1 ELSE 0 END))
 FROM uv022_test.post_scope d WHERE d.study_id=p_study AND d.opportunity_id=p_id AND d.packet_id=p_packet AND d.reviewed_delta_ms IS NOT NULL
$$;
CREATE FUNCTION uv022_test.commit_reviewed_post(p_study text,p_id text,p_packet uuid) RETURNS text LANGUAGE plpgsql AS $$
DECLARE d uv022_test.post_scope%ROWTYPE; b uv022_test.source_binding%ROWTYPE; expiry timestamptz; at_clock timestamptz;
BEGIN
 PERFORM 1 FROM uv022_test.study WHERE id=p_study FOR UPDATE;
 SELECT * INTO d FROM uv022_test.post_scope WHERE study_id=p_study AND opportunity_id=p_id AND packet_id=p_packet;
 IF NOT FOUND OR d.reviewed_delta_ms IS NULL THEN RETURN 'NO_POST_REVIEW'; END IF;
 SELECT * INTO b FROM uv022_test.source_binding WHERE study_id=p_study AND opportunity_id=p_id;
 IF NOT FOUND THEN RETURN 'HOLD_POST_SCOPE'; END IF;
 SELECT hard_deadline_at INTO STRICT expiry FROM uv022_test.temporary_original WHERE (study_id,lane,id)=(p_study,b.custody_lane,b.original_id);
 at_clock:=clock_timestamp();
 IF at_clock>=expiry OR NOT uv022_test.live_post_member(p_study,p_id,p_packet,at_clock) THEN RETURN 'HOLD_POST_SCOPE'; END IF;
 -- This exact existing committed row is a readback candidate, not another
 -- write. A verified row is already final; a conflicting row is never accepted.
 IF EXISTS(SELECT 1 FROM uv022_test.packet_outcome WHERE packet_id=d.packet_id AND independently_verified) THEN RETURN 'HOLD_NO_REPLAY'; END IF;
 IF EXISTS(SELECT 1 FROM uv022_test.packet_outcome WHERE packet_id=d.packet_id AND revision_event=(CASE WHEN abs(d.reviewed_delta_ms)>=900000 THEN 1 ELSE 0 END)) THEN RETURN 'COMMITTED_PENDING_READBACK'; END IF;
 IF EXISTS(SELECT 1 FROM uv022_test.packet_outcome WHERE packet_id=d.packet_id) THEN RETURN 'HOLD_POST_SCOPE'; END IF;
 INSERT INTO uv022_test.packet_outcome(packet_id,revision_event) VALUES(d.packet_id,(CASE WHEN abs(d.reviewed_delta_ms)>=900000 THEN 1 ELSE 0 END));
 IF clock_timestamp()>=expiry OR NOT uv022_test.live_post_member(p_study,p_id,p_packet,clock_timestamp()) THEN RAISE EXCEPTION 'POST_CUSTODY_ELAPSED'; END IF;
 RETURN 'COMMITTED';
END $$;
CREATE FUNCTION uv022_test.verify_reviewed_post(p_study text,p_id text,p_packet uuid) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE d uv022_test.post_scope%ROWTYPE; b uv022_test.source_binding%ROWTYPE; v uv022_test.packet_outcome%ROWTYPE; expiry timestamptz; at_clock timestamptz;
BEGIN
 PERFORM 1 FROM uv022_test.study WHERE id=p_study FOR UPDATE;
 SELECT * INTO d FROM uv022_test.post_scope WHERE study_id=p_study AND opportunity_id=p_id AND packet_id=p_packet;
 IF NOT FOUND OR d.reviewed_delta_ms IS NULL THEN RETURN NULL; END IF;
 SELECT * INTO b FROM uv022_test.source_binding WHERE study_id=p_study AND opportunity_id=p_id;
 IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT * INTO v FROM uv022_test.packet_outcome WHERE packet_id=d.packet_id;
 IF NOT FOUND OR v.independently_verified OR v.revision_event IS DISTINCT FROM (CASE WHEN abs(d.reviewed_delta_ms)>=900000 THEN 1 ELSE 0 END) THEN RETURN NULL; END IF;
 SELECT hard_deadline_at INTO STRICT expiry FROM uv022_test.temporary_original WHERE (study_id,lane,id)=(p_study,b.custody_lane,b.original_id);
 at_clock:=clock_timestamp();
 IF at_clock>=expiry OR NOT uv022_test.live_post_member(p_study,p_id,p_packet,at_clock) THEN RETURN NULL; END IF;
 UPDATE uv022_test.packet_outcome SET independently_verified=true WHERE packet_id=d.packet_id;
 RETURN uv022_test.reviewed_post_value(p_study,p_id,p_packet);
END $$;
CREATE FUNCTION uv022_test.read_conditional_bundle(p_study text,p_packet uuid) RETURNS jsonb LANGUAGE sql STABLE AS $$
 SELECT jsonb_build_object('pre',b.packet,'outcome',jsonb_build_object('targetKind','provider_schedule_revision_abs_ge_15_min','state','observed','value',o.revision_event))
 FROM uv022_test.packet_b b JOIN uv022_test.packet_outcome o USING(packet_id)
 WHERE b.study_id=p_study AND b.packet_id=p_packet AND b.independently_verified AND o.independently_verified
$$;
CREATE FUNCTION uv022_test.discard_unverified_post() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 DELETE FROM uv022_test.packet_outcome WHERE packet_id=OLD.packet_id AND NOT independently_verified;
 RETURN OLD;
END $$;
CREATE TRIGGER discard_unverified_post AFTER DELETE ON uv022_test.post_scope FOR EACH ROW EXECUTE FUNCTION uv022_test.discard_unverified_post();
CREATE FUNCTION uv022_test.discard_pending_post_source() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 DELETE FROM uv022_test.packet_outcome o USING uv022_test.post_scope d
 WHERE d.study_id=OLD.study_id AND d.opportunity_id=OLD.opportunity_id AND o.packet_id=d.packet_id AND NOT o.independently_verified;
 UPDATE uv022_test.post_scope SET reviewed_delta_ms=NULL WHERE study_id=OLD.study_id AND opportunity_id=OLD.opportunity_id;
 RETURN OLD;
END $$;
CREATE TRIGGER discard_pending_post_source AFTER DELETE ON uv022_test.source_binding FOR EACH ROW EXECUTE FUNCTION uv022_test.discard_pending_post_source();


-- One fresh due-opportunity selector, shared by SOURCE/POST. This is an
-- advisory read, not dispatch authorization; every reservation rechecks the
-- same authoritative fences. The study clock and original ends determine
-- order. A held/expired peer is not repeatedly selected ahead of valid work.
CREATE FUNCTION uv022_test.read_due_originals(p_study text,p_limit integer)
RETURNS TABLE(opportunity_id text,request_sha256 text,route_kind text)
LANGUAGE sql STABLE AS $$
 SELECT q.id,q.request_sha256,q.route_kind
 FROM uv022_test.opportunity q JOIN uv022_test.study s ON s.id=q.study_id
 WHERE q.study_id=p_study AND p_limit>0 AND NOT s.paid_stop AND q.fixture_scope_verified AND q.fixture_rights_reviewed
 AND q.starts_at<=statement_timestamp() AND statement_timestamp()<q.ends_at
 AND s.remaining_units-q.units>=s.protected_floor
 AND NOT EXISTS(SELECT 1 FROM uv022_test.reservation a WHERE a.study_id=q.study_id AND a.opportunity_id=q.id)
 AND NOT EXISTS(SELECT 1 FROM uv022_test.temporary_original t WHERE t.study_id=q.study_id AND t.hard_deadline_at<=statement_timestamp())
 AND (q.route_kind='SOURCE' OR uv022_test.live_post_scope(q.study_id,q.id,statement_timestamp()))
 ORDER BY q.ends_at,q.starts_at,q.id LIMIT greatest(p_limit,0)
$$;
-- Read the already committed dispatch time and pin. No new claim is made.
CREATE FUNCTION uv022_test.read_dispatch_evidence(p_study text,p_id text,p_request_sha256 text)
RETURNS TABLE(request_sha256 text,database_now_ms bigint) LANGUAGE sql STABLE AS $$
 SELECT a.request_sha256,floor(extract(epoch FROM a.dispatched_at)*1000)::bigint
 FROM uv022_test.reservation a WHERE a.study_id=p_study AND a.opportunity_id=p_id
 AND a.request_sha256 IS NOT DISTINCT FROM p_request_sha256 AND a.dispatched_at IS NOT NULL
$$;

-- The same preservation lane selects already independently reviewed rows.
-- No POST, weather, ADS-B or sibling prerequisite; no new scientific authority.
-- Skip only transient scan keys to avoid starvation; final transaction and
-- separate verifier recheck the actual cutoff/custody and exact packet.
CREATE FUNCTION uv022_test.read_due_reviewed_pre(p_study text,p_limit integer,p_skip jsonb DEFAULT '[]'::jsonb)
RETURNS TABLE(opportunity_id text,member_key text,packet_id uuid)
LANGUAGE sql STABLE AS $$
 SELECT v.opportunity_id,v.member_key,v.packet_id
 FROM uv022_test.pre_review v
 JOIN uv022_test.pre_scope s USING(study_id,opportunity_id,member_key)
 JOIN uv022_test.source_binding b ON (b.study_id,b.opportunity_id)=(v.study_id,v.opportunity_id)
 JOIN uv022_test.temporary_original t ON (t.study_id,t.lane,t.id)=(b.study_id,b.custody_lane,b.original_id)
 WHERE v.study_id=p_study AND p_limit>0 AND v.verified_at IS NULL AND v.reviewed_at<=statement_timestamp()
 AND statement_timestamp()<least(s.cutoff_at,t.hard_deadline_at)
 AND NOT EXISTS(SELECT 1 FROM jsonb_to_recordset(p_skip) AS k("opportunityId" text,"memberKey" text)
  WHERE (k."opportunityId",k."memberKey")=(v.opportunity_id,v.member_key))
 ORDER BY least(s.cutoff_at,t.hard_deadline_at),v.opportunity_id,v.member_key LIMIT greatest(p_limit,0)
$$;

-- Same scientific scheduling contract for already-reviewed POST members.
-- One source can serve multiple packets; no new provider admission.
CREATE FUNCTION uv022_test.read_due_reviewed_post(p_study text,p_limit integer,p_skip jsonb DEFAULT '[]'::jsonb)
RETURNS TABLE(opportunity_id text,packet_id uuid) LANGUAGE sql STABLE AS $$
 SELECT d.opportunity_id,d.packet_id
 FROM uv022_test.post_scope d
 JOIN uv022_test.temporary_original a ON (a.study_id,a.lane,a.id)=(d.study_id,d.custody_lane,d.custody_id)
 JOIN uv022_test.source_binding b ON (b.study_id,b.opportunity_id)=(d.study_id,d.opportunity_id)
 JOIN uv022_test.temporary_original t ON (t.study_id,t.lane,t.id)=(b.study_id,b.custody_lane,b.original_id)
 WHERE d.study_id=p_study AND p_limit>0 AND d.reviewed_delta_ms IS NOT NULL
 AND statement_timestamp()<least(a.hard_deadline_at,t.hard_deadline_at)
 AND NOT a.mutation_uncertain AND NOT t.mutation_uncertain
 AND NOT EXISTS(SELECT 1 FROM uv022_test.packet_outcome o WHERE o.packet_id=d.packet_id AND o.independently_verified)
 AND NOT EXISTS(SELECT 1 FROM jsonb_to_recordset(p_skip) AS k("opportunityId" text,"packetId" uuid)
  WHERE (k."opportunityId",k."packetId")=(d.opportunity_id,d.packet_id))
 ORDER BY least(a.hard_deadline_at,t.hard_deadline_at),d.opportunity_id,d.packet_id LIMIT greatest(p_limit,0)
$$;

-- Disposable role architecture. Real production login creation, scoped study
-- binding, signed rights/identity and secret provisioning remain separate.
CREATE ROLE uv022_fixture_owner NOLOGIN;
CREATE ROLE uv022_fixture_source NOLOGIN;
CREATE ROLE uv022_fixture_retention NOLOGIN;
CREATE ROLE uv022_fixture_reader NOLOGIN;
CREATE ROLE uv022_fixture_review NOLOGIN;
CREATE ROLE uv022_fixture_preserve NOLOGIN;
CREATE ROLE uv022_source_ci LOGIN PASSWORD 'uv022_source_fixture_only' IN ROLE uv022_fixture_source;
CREATE ROLE uv022_retention_ci LOGIN PASSWORD 'uv022_retention_fixture_only' IN ROLE uv022_fixture_retention;
CREATE ROLE uv022_reader_ci LOGIN PASSWORD 'uv022_reader_fixture_only' IN ROLE uv022_fixture_reader;
CREATE ROLE uv022_review_ci LOGIN PASSWORD 'uv022_review_fixture_only' IN ROLE uv022_fixture_review;
CREATE ROLE uv022_preserve_ci LOGIN PASSWORD 'uv022_preserve_fixture_only' IN ROLE uv022_fixture_preserve;
ALTER SCHEMA uv022_test OWNER TO uv022_fixture_owner;
DO $$ DECLARE o record;
BEGIN
 FOR o IN SELECT tablename FROM pg_tables WHERE schemaname='uv022_test' LOOP
  EXECUTE format('ALTER TABLE uv022_test.%I OWNER TO uv022_fixture_owner',o.tablename);
 END LOOP;
 FOR o IN SELECT p.oid::regprocedure::text AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='uv022_test' LOOP
  EXECUTE format('ALTER FUNCTION %s OWNER TO uv022_fixture_owner',o.signature);
  EXECUTE format('ALTER FUNCTION %s SECURITY DEFINER SET search_path TO pg_catalog, uv022_test',o.signature);
 END LOOP;
END $$;
REVOKE ALL ON SCHEMA uv022_test FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA uv022_test FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA uv022_test FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA uv022_test FROM PUBLIC;
GRANT USAGE ON SCHEMA uv022_test TO uv022_fixture_source,uv022_fixture_retention,uv022_fixture_reader,uv022_fixture_review,uv022_fixture_preserve;
GRANT EXECUTE ON FUNCTION uv022_test.reserve_source(text,text,text),uv022_test.claim_dispatch(text,text,text),uv022_test.read_due_originals(text,integer),uv022_test.read_dispatch_evidence(text,text,text),uv022_test.bind_and_enqueue(text,text,text,bytea,integer,text[]),uv022_test.record_source_outcome(text,text,integer) TO uv022_fixture_source;
GRANT EXECUTE ON FUNCTION uv022_test.retire_due(text,text,integer) TO uv022_fixture_retention;
GRANT EXECUTE ON FUNCTION uv022_test.read_source_evidence(text,text),uv022_test.read_source_outcome(text,text),uv022_test.read_retirement_receipt(text,text,bigint),uv022_test.read_retention_status(text,text) TO uv022_fixture_reader;

GRANT EXECUTE ON FUNCTION uv022_test.issue_pre_review(text,text,text,text,jsonb) TO uv022_fixture_review;
GRANT EXECUTE ON FUNCTION uv022_test.read_reviewed_pre(text,text,text),uv022_test.commit_reviewed_pre(text,text,text),uv022_test.read_due_reviewed_pre(text,integer,jsonb) TO uv022_fixture_preserve;
GRANT EXECUTE ON FUNCTION uv022_test.read_independent_pre(text,text,text,uuid),uv022_test.read_durable_packet(text,uuid) TO uv022_fixture_reader;

GRANT EXECUTE ON FUNCTION uv022_test.issue_detached_post(text,text,text,jsonb),uv022_test.issue_post_review(text,text,uuid,text) TO uv022_fixture_review;
GRANT EXECUTE ON FUNCTION uv022_test.reviewed_post_value(text,text,uuid),uv022_test.commit_reviewed_post(text,text,uuid),uv022_test.read_due_reviewed_post(text,integer,jsonb) TO uv022_fixture_preserve;
GRANT EXECUTE ON FUNCTION uv022_test.verify_reviewed_post(text,text,uuid),uv022_test.read_conditional_bundle(text,uuid) TO uv022_fixture_reader;
