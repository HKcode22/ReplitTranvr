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
 protected_floor integer NOT NULL CHECK (protected_floor >= 0 AND remaining_units >= protected_floor)
);
CREATE TABLE uv022_test.opportunity (
 study_id text NOT NULL REFERENCES uv022_test.study(id),
 id text NOT NULL,
 starts_at timestamptz NOT NULL,
 ends_at timestamptz NOT NULL,
 units integer NOT NULL CHECK (units > 0),
 fixture_scope_verified boolean NOT NULL,
 fixture_rights_reviewed boolean NOT NULL,
 PRIMARY KEY (study_id,id),
 CHECK (starts_at < ends_at)
);
CREATE TABLE uv022_test.reservation (
 study_id text NOT NULL,
 opportunity_id text NOT NULL,
 units integer NOT NULL CHECK (units > 0),
 reserved_at timestamptz NOT NULL,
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
 INSERT INTO uv022_test.reservation VALUES (p_study,p_id,q.units,at_clock);
 UPDATE uv022_test.study SET remaining_units=remaining_units-q.units WHERE id=p_study;
 RETURN 'RESERVED_TEST_ONLY';
END $$;
-- Independent fresh due-only deletion. No requirement for prior successful
-- receipts, paid arm, sibling success, PRE/POST completion or research status.
-- A real deletion STOP or unverified dependency closure is not bypassed.
CREATE FUNCTION uv022_test.retire_due(p_study text,p_lane text,p_limit integer)
RETURNS TABLE(receipt_id bigint,removed integer) LANGUAGE plpgsql AS $$
DECLARE s uv022_test.study%ROWTYPE; n integer; rid bigint; at_clock timestamptz;
BEGIN
 IF p_lane IS NULL OR p_lane NOT IN ('primary','private','research') OR p_limit IS NULL OR p_limit<1 OR p_limit>128 THEN RAISE EXCEPTION 'INVALID_RETENTION_SCOPE'; END IF;
 SELECT * INTO STRICT s FROM uv022_test.study WHERE id=p_study FOR UPDATE;
 IF s.deletion_stop THEN RAISE EXCEPTION 'DELETION_STOP'; END IF;
 at_clock:=clock_timestamp();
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
 IF n=0 THEN RETURN QUERY SELECT NULL::bigint,0; RETURN; END IF;
 INSERT INTO uv022_test.retirement_receipt(study_id,lane,committed_count,recorded_at)
 VALUES(p_study,p_lane,n,at_clock) RETURNING uv022_test.retirement_receipt.receipt_id INTO rid;
 RETURN QUERY SELECT rid,n;
END $$;

-- F026: a SOURCE binding and its eligible PRE candidate work are one atomic
-- mutation. Fixture IDs/counts are synthetic; not a scientific transformation
-- or full raw-body store.
CREATE TABLE uv022_test.source_binding (
 study_id text NOT NULL,
 opportunity_id text NOT NULL,
 original_id text NOT NULL,
 member_count integer NOT NULL CHECK(member_count>=0),
 eligible_count integer NOT NULL CHECK(eligible_count>=0 AND eligible_count<=member_count),
 PRIMARY KEY(study_id,opportunity_id),
 UNIQUE(study_id,original_id),
 FOREIGN KEY(study_id,opportunity_id) REFERENCES uv022_test.reservation(study_id,opportunity_id)
);
CREATE TABLE uv022_test.pre_candidate (
 study_id text NOT NULL,
 opportunity_id text NOT NULL,
 member_key text NOT NULL,
 PRIMARY KEY(study_id,opportunity_id,member_key),
 FOREIGN KEY(study_id,opportunity_id) REFERENCES uv022_test.source_binding(study_id,opportunity_id)
);
CREATE FUNCTION uv022_test.bind_and_enqueue(p_study text,p_opportunity text,p_original text,p_members integer,p_eligible text[]) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE n integer;
BEGIN
 PERFORM 1 FROM uv022_test.reservation WHERE study_id=p_study AND opportunity_id=p_opportunity FOR UPDATE;
 IF NOT FOUND THEN RETURN 'NO_COMMITTED_RESERVATION'; END IF;
 IF EXISTS(SELECT 1 FROM uv022_test.source_binding WHERE study_id=p_study AND opportunity_id=p_opportunity) THEN RETURN 'HOLD_NO_REPLAY'; END IF;
 IF p_members IS NULL OR p_members<0 OR p_eligible IS NULL OR p_original IS NULL OR p_original='' THEN RAISE EXCEPTION 'INVALID_FIXTURE_MEMBERS'; END IF;
 n:=cardinality(p_eligible);
 IF n>p_members OR EXISTS(SELECT 1 FROM unnest(p_eligible) AS m(k) WHERE k IS NULL OR k='') OR (SELECT count(DISTINCT k) FROM unnest(p_eligible) AS m(k))<>n THEN RAISE EXCEPTION 'INVALID_FIXTURE_MEMBERS'; END IF;
 INSERT INTO uv022_test.source_binding VALUES(p_study,p_opportunity,p_original,p_members,n);
 INSERT INTO uv022_test.pre_candidate SELECT p_study,p_opportunity,k FROM unnest(p_eligible) AS m(k);
 RETURN 'BOUND_AND_ENQUEUED_TEST_ONLY';
END $$;
