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
 PRIMARY KEY (study_id,id),
 CHECK (starts_at < ends_at)
);
CREATE TABLE uv022_test.reservation (
 study_id text NOT NULL,
 opportunity_id text NOT NULL,
 units integer NOT NULL CHECK (units > 0),
 reserved_at timestamptz NOT NULL,
 dispatched_at timestamptz,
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
CREATE FUNCTION uv022_test.reserve_source(p_study text,p_id text) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE s uv022_test.study%ROWTYPE; q uv022_test.opportunity%ROWTYPE; at_clock timestamptz;
BEGIN
 SELECT * INTO STRICT s FROM uv022_test.study WHERE id=p_study FOR UPDATE;
 SELECT * INTO STRICT q FROM uv022_test.opportunity WHERE study_id=p_study AND id=p_id;
 at_clock:=clock_timestamp();
 IF s.paid_stop OR NOT q.fixture_scope_verified OR NOT q.fixture_rights_reviewed THEN RETURN 'HOLD_SCOPE_OR_STOP'; END IF;
 IF EXISTS (SELECT 1 FROM uv022_test.temporary_original WHERE study_id=p_study AND hard_deadline_at<=at_clock) THEN RETURN 'HOLD_OVERDUE_RETENTION'; END IF;
 IF EXISTS (SELECT 1 FROM uv022_test.reservation WHERE study_id=p_study AND opportunity_id=p_id) THEN RETURN 'HOLD_NO_REPLAY'; END IF;
 IF at_clock<q.starts_at OR at_clock>=q.ends_at THEN RETURN 'OUTSIDE_ORIGINAL_WINDOW'; END IF;
 IF s.remaining_units-q.units<s.protected_floor THEN RETURN 'HOLD_BUDGET'; END IF;
 INSERT INTO uv022_test.reservation(study_id,opportunity_id,units,reserved_at) VALUES (p_study,p_id,q.units,at_clock);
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
CREATE FUNCTION uv022_test.claim_dispatch(p_study text,p_id text) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE s uv022_test.study%ROWTYPE; q uv022_test.opportunity%ROWTYPE; a uv022_test.reservation%ROWTYPE; at_clock timestamptz;
BEGIN
 SELECT * INTO STRICT s FROM uv022_test.study WHERE id=p_study FOR UPDATE;
 SELECT * INTO STRICT q FROM uv022_test.opportunity WHERE study_id=p_study AND id=p_id;
 SELECT * INTO a FROM uv022_test.reservation WHERE study_id=p_study AND opportunity_id=p_id FOR UPDATE;
 IF NOT FOUND THEN RETURN 'NO_COMMITTED_RESERVATION'; END IF;
 at_clock:=clock_timestamp();
 IF s.paid_stop OR NOT q.fixture_scope_verified OR NOT q.fixture_rights_reviewed THEN RETURN 'HOLD_SCOPE_OR_STOP'; END IF;
 IF a.dispatched_at IS NOT NULL THEN RETURN 'HOLD_NO_REPLAY'; END IF;
 IF EXISTS (SELECT 1 FROM uv022_test.temporary_original WHERE study_id=p_study AND hard_deadline_at<=at_clock) THEN RETURN 'HOLD_OVERDUE_RETENTION'; END IF;
 IF at_clock<q.starts_at OR at_clock>=q.ends_at THEN RETURN 'OUTSIDE_ORIGINAL_WINDOW'; END IF;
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
 hard_at:=a.dispatched_at+make_interval(secs=>q.retention_max_seconds);
 IF NOT q.fixture_rights_reviewed OR NOT q.fixture_scope_verified OR at_clock>=hard_at THEN RETURN 'HOLD_SOURCE_CUSTODY'; END IF;
 IF p_body IS NULL OR octet_length(p_body)=0 OR p_members IS NULL OR p_members<0 OR p_eligible IS NULL OR p_original IS NULL OR p_original='' THEN RAISE EXCEPTION 'INVALID_FIXTURE_MEMBERS'; END IF;
 n:=cardinality(p_eligible);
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
RETURNS TABLE(original_id text,body_sha256 text,member_count integer,eligible_count integer,enqueued_count integer)
LANGUAGE sql STABLE AS $$
 SELECT b.original_id,encode(sha256(b.body),'hex'),b.member_count,b.eligible_count,
   (SELECT count(*)::int FROM uv022_test.pre_candidate c WHERE c.study_id=b.study_id AND c.opportunity_id=b.opportunity_id)
 FROM uv022_test.source_binding b WHERE b.study_id=p_study AND b.opportunity_id=p_id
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
-- Disposable role architecture. Real production login creation, scoped study
-- binding, signed rights/identity and secret provisioning remain separate.
CREATE ROLE uv022_fixture_owner NOLOGIN;
CREATE ROLE uv022_fixture_source NOLOGIN;
CREATE ROLE uv022_fixture_retention NOLOGIN;
CREATE ROLE uv022_fixture_reader NOLOGIN;
CREATE ROLE uv022_source_ci LOGIN PASSWORD 'uv022_source_fixture_only' IN ROLE uv022_fixture_source;
CREATE ROLE uv022_retention_ci LOGIN PASSWORD 'uv022_retention_fixture_only' IN ROLE uv022_fixture_retention;
CREATE ROLE uv022_reader_ci LOGIN PASSWORD 'uv022_reader_fixture_only' IN ROLE uv022_fixture_reader;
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
GRANT USAGE ON SCHEMA uv022_test TO uv022_fixture_source,uv022_fixture_retention,uv022_fixture_reader;
GRANT EXECUTE ON FUNCTION uv022_test.reserve_source(text,text),uv022_test.claim_dispatch(text,text),uv022_test.bind_and_enqueue(text,text,text,bytea,integer,text[]),uv022_test.record_source_outcome(text,text,integer) TO uv022_fixture_source;
GRANT EXECUTE ON FUNCTION uv022_test.retire_due(text,text,integer) TO uv022_fixture_retention;
GRANT EXECUTE ON FUNCTION uv022_test.read_source_evidence(text,text),uv022_test.read_source_outcome(text,text),uv022_test.read_retirement_receipt(text,text,bigint),uv022_test.read_retention_status(text,text) TO uv022_fixture_reader;
