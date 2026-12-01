-- STAGED ONLY. Content-free, create-only Day8 operational intent/ACK custody.
-- Existing publisher EXECUTE for append, existing reader EXECUTE for independent
-- readback. No provider data, private digest, signing, schedule, paid authority,
-- new role/login, raw grant, automatic policy row or authority to reset custody.
BEGIN;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='30s';
DO $preflight$
DECLARE role_row record; seen integer:=0;
BEGIN
 IF current_database()<>'neondb' OR current_user<>'neondb_owner' OR session_user<>current_user
 OR current_setting('server_version_num')::int NOT BETWEEN 160000 AND 169999 OR pg_is_in_recovery()
 OR NOT EXISTS(SELECT 1 FROM pg_namespace WHERE nspname='phase6_private' AND pg_get_userbyid(nspowner)=current_user)
 OR to_regclass('phase6_private.day8_operation_custody_v39') IS NOT NULL OR to_regclass('phase6_private.day8_operation_policy_v39') IS NOT NULL
 OR to_regprocedure('phase6_private.append_day8_operation_custody_v39(text,text,text,bigint,integer,bigint)') IS NOT NULL OR to_regprocedure('phase6_private.read_day8_operation_custody_v39(text,text,text)') IS NOT NULL
 THEN RAISE EXCEPTION 'P6_V0119_OWNER_OR_PREDECESSOR'; END IF;
 FOR role_row IN SELECT * FROM pg_roles WHERE rolname IN ('phase6_private_frozen_publisher_v39','phase6_private_frozen_reader_v39')
 LOOP
  seen:=seen+1;
  IF role_row.rolcanlogin OR role_row.rolsuper OR role_row.rolcreatedb OR role_row.rolcreaterole OR role_row.rolreplication OR role_row.rolbypassrls
  OR NOT has_schema_privilege(role_row.oid,'phase6_private','USAGE') OR has_schema_privilege(role_row.oid,'phase6_private','CREATE')
  THEN RAISE EXCEPTION 'P6_V0119_ROLE_SCOPE'; END IF;
 END LOOP;
 IF seen<>2 OR (SELECT count(*) FROM clean.adb_phase6_authorization WHERE enabled AND revoked_at_utc IS NULL)<>1
 OR NOT EXISTS(SELECT 1 FROM clean.adb_phase6_authorization WHERE enabled AND revoked_at_utc IS NULL AND manifest_sha256='a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e' AND calendar_hash='55ea0dd4b50d43af11af65a1e2910928e98a731ffa5efdeda7eee98ac451077b')
 THEN RAISE EXCEPTION 'P6_V0119_FROZEN_AUTHORIZATION'; END IF;
END $preflight$;
CREATE TABLE phase6_private.day8_operation_policy_v39(
 singleton boolean PRIMARY KEY CHECK(singleton),
 reviewed_main_sha text NOT NULL CHECK(reviewed_main_sha ~ '^[a-f0-9]{40}$'),
 independent_review_sha256 text NOT NULL CHECK(independent_review_sha256 ~ '^[a-f0-9]{64}$'),
 writer_login name NOT NULL CHECK(writer_login::text ~ '^phase6_private_publisher_login_[a-z0-9_]{6,50}$'),
 reader_login name NOT NULL CHECK(reader_login::text ~ '^phase6_private_reader_login_[a-z0-9_]{6,50}$')
);
CREATE TABLE phase6_private.day8_operation_custody_v39(
 operation text NOT NULL CHECK(operation IN ('SOURCE:T-24h','SOURCE:T-6h','SOURCE:T-90m','PUBLISH:HUB','PUBLISH:MID_A','PUBLISH:MID_B','PUBLISH:REGIONAL','POST:HUB','POST:MID_A','POST:MID_B','POST:REGIONAL')),
 ordinal integer NOT NULL CHECK(ordinal BETWEEN 0 AND 4 AND (operation LIKE 'SOURCE:%' OR ordinal<=1)),
 reviewed_main_sha text NOT NULL CHECK(reviewed_main_sha ~ '^[a-f0-9]{40}$'),
 parent_run_id bigint NOT NULL CHECK(parent_run_id>0 AND parent_run_id<1000000000000000),
 child_run_id bigint UNIQUE CHECK(child_run_id>0 AND child_run_id<1000000000000000 AND child_run_id<>parent_run_id),
 recorded_at_utc timestamptz NOT NULL DEFAULT date_trunc('milliseconds',clock_timestamp()),
 PRIMARY KEY(operation,ordinal),
 CHECK((ordinal=0)=(child_run_id IS NULL))
);
REVOKE ALL ON phase6_private.day8_operation_custody_v39,phase6_private.day8_operation_policy_v39 FROM PUBLIC,phase6_private_frozen_publisher_v39,phase6_private_frozen_reader_v39;
CREATE FUNCTION phase6_private.append_day8_operation_custody_v39(p_operation text,p_head text,p_review text,p_parent bigint,p_ordinal integer,p_child bigint) RETURNS jsonb
 LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET TimeZone='UTC' AS $append$
DECLARE row_out phase6_private.day8_operation_custody_v39%ROWTYPE; root phase6_private.day8_operation_custody_v39%ROWTYPE; last_ordinal integer;
BEGIN
 IF current_database()<>'neondb' OR current_setting('server_version_num')::int NOT BETWEEN 160000 AND 169999 OR pg_is_in_recovery()
 OR current_setting('transaction_read_only')<>'off' OR current_setting('transaction_isolation')<>'read committed'
 OR NOT pg_has_role(session_user,'phase6_private_frozen_publisher_v39','MEMBER')
 OR NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname=session_user AND rolcanlogin AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole AND NOT rolreplication AND NOT rolbypassrls)
 OR NOT EXISTS(SELECT 1 FROM phase6_private.day8_operation_policy_v39 WHERE singleton AND reviewed_main_sha=p_head AND independent_review_sha256=p_review AND writer_login=session_user)
 THEN RAISE EXCEPTION 'P6_DAY8_CUSTODY_WRITER_POLICY'; END IF;
 IF p_operation IS NULL OR p_operation NOT IN ('SOURCE:T-24h','SOURCE:T-6h','SOURCE:T-90m','PUBLISH:HUB','PUBLISH:MID_A','PUBLISH:MID_B','PUBLISH:REGIONAL','POST:HUB','POST:MID_A','POST:MID_B','POST:REGIONAL') OR p_head IS NULL OR p_head !~ '^[a-f0-9]{40}$'
 OR p_parent IS NULL OR p_parent<=0 OR p_parent>=1000000000000000 OR p_ordinal IS NULL OR p_ordinal<0 OR p_ordinal>4
 OR (p_operation NOT LIKE 'SOURCE:%' AND p_ordinal>1) OR ((p_ordinal=0)<>(p_child IS NULL))
 OR (p_child IS NOT NULL AND (p_child<=0 OR p_child>=1000000000000000 OR p_child=p_parent))
 THEN RAISE EXCEPTION 'P6_DAY8_CUSTODY_EVENT_SCOPE'; END IF;
 -- Atomic global one-use identity: no automatic replay even if commit/ACK is lost.
 -- Intent is operational custody, never paid authorization. The caller/child
 -- separately enforce original signed windows, budget, rights and admission.
 IF p_ordinal=0 THEN
  IF (SELECT count(*) FROM clean.adb_phase6_authorization WHERE enabled AND revoked_at_utc IS NULL)<>1
  OR NOT EXISTS(SELECT 1 FROM clean.adb_phase6_authorization WHERE enabled AND revoked_at_utc IS NULL AND manifest_sha256='a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e' AND calendar_hash='55ea0dd4b50d43af11af65a1e2910928e98a731ffa5efdeda7eee98ac451077b')
  OR EXISTS(SELECT 1 FROM clean.adb_incident_stop WHERE NOT resolved)
  THEN RAISE EXCEPTION 'P6_DAY8_CUSTODY_NEW_INTENT_HOLD'; END IF;
 ELSE
  SELECT * INTO root FROM phase6_private.day8_operation_custody_v39 WHERE operation=p_operation AND ordinal=0 FOR UPDATE;
  IF NOT FOUND OR root.reviewed_main_sha<>p_head OR root.parent_run_id<>p_parent
  THEN RAISE EXCEPTION 'P6_DAY8_CUSTODY_ORIGINAL_INTENT_REQUIRED'; END IF;
  SELECT max(ordinal) INTO last_ordinal FROM phase6_private.day8_operation_custody_v39 WHERE operation=p_operation;
  IF last_ordinal<>p_ordinal-1 THEN RAISE EXCEPTION 'P6_DAY8_CUSTODY_ACK_SEQUENCE'; END IF;
  -- An already attempted operation may be recorded after STOP; this does not
  -- allow another intent or new dispatch. Never overwrite an existing ACK.
 END IF;
 INSERT INTO phase6_private.day8_operation_custody_v39(operation,ordinal,reviewed_main_sha,parent_run_id,child_run_id)
 VALUES(p_operation,p_ordinal,p_head,p_parent,p_child) RETURNING * INTO row_out;
 RETURN jsonb_build_object('operation',row_out.operation,'reviewedMainSha',row_out.reviewed_main_sha,'parentRunId',row_out.parent_run_id,'ordinal',row_out.ordinal,'childRunId',row_out.child_run_id,'recordedAtUtc',to_char(row_out.recorded_at_utc AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));
END
$append$;
CREATE FUNCTION phase6_private.read_day8_operation_custody_v39(p_operation text,p_head text,p_review text) RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET TimeZone='UTC' AS $read$
BEGIN
 IF current_database()<>'neondb' OR current_setting('server_version_num')::int NOT BETWEEN 160000 AND 169999 OR pg_is_in_recovery()
 OR current_setting('transaction_read_only')<>'on' OR current_setting('transaction_isolation') NOT IN ('repeatable read','serializable')
 OR NOT pg_has_role(session_user,'phase6_private_frozen_reader_v39','MEMBER')
 OR NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname=session_user AND rolcanlogin AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole AND NOT rolreplication AND NOT rolbypassrls)
 OR NOT EXISTS(SELECT 1 FROM phase6_private.day8_operation_policy_v39 WHERE singleton AND reviewed_main_sha=p_head AND independent_review_sha256=p_review AND reader_login=session_user)
 OR p_operation IS NULL OR p_operation NOT IN ('SOURCE:T-24h','SOURCE:T-6h','SOURCE:T-90m','PUBLISH:HUB','PUBLISH:MID_A','PUBLISH:MID_B','PUBLISH:REGIONAL','POST:HUB','POST:MID_A','POST:MID_B','POST:REGIONAL')
 THEN RAISE EXCEPTION 'P6_DAY8_CUSTODY_READER_POLICY'; END IF;
 -- Return original events even if a later policy/release changes; never treat
 -- a prior different head as absent. STOP does not erase history.
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('operation',j.operation,'reviewedMainSha',j.reviewed_main_sha,'parentRunId',j.parent_run_id,'ordinal',j.ordinal,'childRunId',j.child_run_id,'recordedAtUtc',to_char(j.recorded_at_utc AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) ORDER BY j.ordinal),'[]'::jsonb)
  FROM phase6_private.day8_operation_custody_v39 j WHERE operation=p_operation);
END
$read$;
REVOKE ALL ON FUNCTION phase6_private.append_day8_operation_custody_v39(text,text,text,bigint,integer,bigint),phase6_private.read_day8_operation_custody_v39(text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION phase6_private.append_day8_operation_custody_v39(text,text,text,bigint,integer,bigint) TO phase6_private_frozen_publisher_v39;
GRANT EXECUTE ON FUNCTION phase6_private.read_day8_operation_custody_v39(text,text,text) TO phase6_private_frozen_reader_v39;
DO $postflight$
BEGIN
 IF EXISTS(SELECT 1 FROM pg_class t CROSS JOIN (VALUES('phase6_private_frozen_publisher_v39'::name),('phase6_private_frozen_reader_v39'::name)) r(name)
 WHERE t.oid IN ('phase6_private.day8_operation_custody_v39'::regclass,'phase6_private.day8_operation_policy_v39'::regclass)
 AND (has_any_column_privilege(r.name,t.oid,'SELECT,INSERT,UPDATE,REFERENCES') OR has_table_privilege(r.name,t.oid,'DELETE,TRUNCATE,TRIGGER')))
 THEN RAISE EXCEPTION 'P6_V0119_DIRECT_TABLE_ACCESS'; END IF;
END $postflight$;
COMMIT;
