-- STAGED ONLY: exact original Day8 POST settlement; no owner URL in a hosted worker.
-- Restricted functions expose bounded DERIVED evidence transiently only while
-- the existing source link is lawful. No raw provider payload or new base grant.
-- The durable terminal receipt contains operation metadata and counts only.
BEGIN;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='30s';
DO $preflight$
DECLARE r record; n integer:=0; t record;
BEGIN
 IF current_database()<>'neondb' OR current_user<>'neondb_owner' OR session_user<>current_user
 OR current_setting('server_version_num')::int/10000<>16 OR pg_is_in_recovery()
 OR to_regclass('phase6_private.day8_operation_custody_v39') IS NULL OR to_regclass('phase6_private.day8_operation_policy_v39') IS NULL
 OR to_regclass('phase6_private.day8_post_settlement_v39') IS NOT NULL
 OR NOT EXISTS(SELECT 1 FROM pg_namespace WHERE nspname='phase6_private' AND pg_get_userbyid(nspowner)=current_user)
 THEN RAISE EXCEPTION 'P6_V0120_OWNER_OR_PREDECESSOR'; END IF;
 FOR r IN SELECT * FROM pg_roles WHERE rolname IN ('phase6_private_frozen_reader_v39','phase6_private_frozen_publisher_v39')
 LOOP
  n:=n+1;
  IF r.rolcanlogin OR r.rolsuper OR r.rolcreatedb OR r.rolcreaterole OR r.rolreplication OR r.rolbypassrls
   OR NOT has_schema_privilege(r.oid,'phase6_private','USAGE') OR has_schema_privilege(r.oid,'phase6_private','CREATE')
  THEN RAISE EXCEPTION 'P6_V0120_ROLE_SCOPE'; END IF;
  FOR t IN SELECT c.oid,c.relrowsecurity,c.relforcerowsecurity FROM pg_class c JOIN pg_namespace s ON s.oid=c.relnamespace
   WHERE (s.nspname='phase7_private' AND c.relname IN ('pre_fragment_v39','pre_source_link_v39','pre_preservation_policy_v39','derived_release_bundle_v39'))
   OR (s.nspname='clean' AND c.relname IN ('phase5_fids_allowed_query_v39','phase5_fids_original_binding_v39','fids_query_response','phase5_cd_pre_task_v39','flight_snapshots'))
  LOOP
   IF t.relrowsecurity OR t.relforcerowsecurity OR has_any_column_privilege(r.oid,t.oid,'SELECT,INSERT,UPDATE,REFERENCES') OR has_table_privilege(r.oid,t.oid,'DELETE,TRUNCATE,TRIGGER')
   THEN RAISE EXCEPTION 'P6_V0120_PRIVATE_BASE_ACCESS'; END IF;
  END LOOP;
 END LOOP;
 IF n<>2 THEN RAISE EXCEPTION 'P6_V0120_ROLE_DENOMINATOR'; END IF;
END $preflight$;
CREATE TABLE phase6_private.day8_post_settlement_v39(
 slot text PRIMARY KEY CHECK(slot IN ('HUB','MID_A','MID_B','REGIONAL')),
 reviewed_main_sha text NOT NULL CHECK(reviewed_main_sha ~ '^[a-f0-9]{40}$'),
 post_run_id bigint NOT NULL UNIQUE CHECK(post_run_id>0 AND post_run_id<1000000000000000),
 observed_at_utc timestamptz NOT NULL,
 recorded_at_utc timestamptz NOT NULL,
 evidence_expiry_utc timestamptz NOT NULL,
 retained_pre_rows integer NOT NULL CHECK(retained_pre_rows BETWEEN 2 AND 3),
 CHECK(observed_at_utc<=recorded_at_utc AND recorded_at_utc<evidence_expiry_utc)
);
REVOKE ALL ON phase6_private.day8_post_settlement_v39 FROM PUBLIC,phase6_private_frozen_reader_v39,phase6_private_frozen_publisher_v39;
CREATE FUNCTION phase6_private.check_day8_post_settlement_scope_v39(p_slot text,p_head text,p_review text,p_source bigint,p_pub bigint,p_post bigint) RETURNS void
 LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET TimeZone='UTC' AS $scope$
DECLARE slot_ordinal integer;
BEGIN
 slot_ordinal:=CASE p_slot WHEN 'HUB' THEN 1 WHEN 'MID_A' THEN 2 WHEN 'MID_B' THEN 3 WHEN 'REGIONAL' THEN 4 END;
 IF slot_ordinal IS NULL OR p_head IS NULL OR p_head !~ '^[a-f0-9]{40}$' OR p_review IS NULL OR p_review !~ '^[a-f0-9]{64}$'
 OR p_source IS NULL OR p_pub IS NULL OR p_post IS NULL OR least(p_source,p_pub,p_post)<=0 OR greatest(p_source,p_pub,p_post)>=1000000000000000
 OR p_source=p_pub OR p_source=p_post OR p_pub=p_post
 OR NOT EXISTS(SELECT 1 FROM phase6_private.day8_operation_policy_v39 WHERE singleton AND reviewed_main_sha=p_head AND independent_review_sha256=p_review)
 OR (SELECT count(*) FROM phase6_private.day8_operation_custody_v39 WHERE operation='SOURCE:T-6h' AND reviewed_main_sha=p_head)<>5
 OR NOT EXISTS(SELECT 1 FROM phase6_private.day8_operation_custody_v39 WHERE operation='SOURCE:T-6h' AND ordinal=slot_ordinal AND child_run_id=p_source AND reviewed_main_sha=p_head)
 OR NOT EXISTS(SELECT 1 FROM phase6_private.day8_operation_custody_v39 WHERE operation='PUBLISH:'||p_slot AND ordinal=1 AND child_run_id=p_pub AND reviewed_main_sha=p_head)
 OR NOT EXISTS(SELECT 1 FROM phase6_private.day8_operation_custody_v39 WHERE operation='POST:'||p_slot AND ordinal=1 AND child_run_id=p_post AND reviewed_main_sha=p_head)
 THEN RAISE EXCEPTION 'P6_DAY8_SETTLEMENT_ORIGINAL_CUSTODY'; END IF;
 IF (SELECT count(*) FROM clean.adb_phase6_authorization WHERE enabled AND revoked_at_utc IS NULL)<>1
 OR NOT EXISTS(SELECT 1 FROM clean.adb_phase6_authorization WHERE enabled AND revoked_at_utc IS NULL AND manifest_sha256='a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e' AND calendar_hash='55ea0dd4b50d43af11af65a1e2910928e98a731ffa5efdeda7eee98ac451077b')
 OR (SELECT count(*) FROM clean.adb_phase6_calendar_day WHERE run_day_index=8)<>1
 OR NOT EXISTS(SELECT 1 FROM clean.adb_phase6_calendar_day WHERE run_day_index=8 AND calendar_hash='55ea0dd4b50d43af11af65a1e2910928e98a731ffa5efdeda7eee98ac451077b' AND scheduled_start_utc='2026-12-03T04:00:00Z'::timestamptz)
 THEN RAISE EXCEPTION 'P6_DAY8_SETTLEMENT_ORIGINAL_AUTHORIZATION'; END IF;
END
$scope$;
CREATE FUNCTION phase6_private.day8_post_settlement_evidence_v39(p_slot text,p_query text,p_packet text,p_source bigint) RETURNS jsonb
 LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET TimeZone='UTC' SET bytea_output='hex' AS $evidence$
DECLARE stored jsonb; anchors jsonb:='[]'; derived jsonb:='[]'; packet jsonb; binding jsonb; reviewed jsonb; a jsonb; r jsonb; raw bytea;
BEGIN
 IF p_query IS NULL OR p_query !~ '^[a-f0-9]{64}$' OR p_packet IS NULL OR p_packet !~ '^[a-f0-9]{64}$'
 OR (SELECT count(*) FROM clean.phase5_fids_allowed_query_v39 q WHERE q.manifest_sha256='a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e' AND q.run_day_index=8 AND q.horizon='T-6h'
 AND q.planned_dispatch_utc='2026-12-02T21:45:00Z'::timestamptz AND q.query_key='p6.d8.'||p_slot||'.T-6h.s1.p1.r1' AND q.query_digest=p_query AND q.github_run_id::text=p_source::text)<>1
 THEN RAISE EXCEPTION 'P6_DAY8_SETTLEMENT_ORIGINAL_QUERY'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(z)),'[]'::jsonb) INTO stored FROM (
 SELECT run_day_index,kind,content_sha256,retention_not_after_utc,CASE WHEN retention_not_after_utc>clock_timestamp() AND octet_length(payload_bytes)<=100000 THEN payload_bytes END payload_bytes FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=('data-collection/phase5/frozen/post_conditional_'||p_query||'.json') AND manifest_sha256='a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e' LIMIT 2
 ) z;
 IF jsonb_array_length(stored)=0 THEN RETURN jsonb_build_object('stored',stored,'anchors',anchors,'rows',derived); END IF;
 IF jsonb_array_length(stored)<>1 THEN RAISE EXCEPTION 'P6_DAY8_SETTLEMENT_PACKET_DENOMINATOR'; END IF;
 r:=stored->0;
 IF r->>'content_sha256' IS DISTINCT FROM p_packet OR r->>'kind' IS DISTINCT FROM 'POST_PACKET' OR r->>'run_day_index' IS DISTINCT FROM '8'
 THEN RAISE EXCEPTION 'P6_DAY8_SETTLEMENT_POST_PACKET'; END IF;
 IF (r->>'retention_not_after_utc')::timestamptz<=clock_timestamp() THEN RETURN jsonb_build_object('stored',jsonb_build_array(r||jsonb_build_object('payload_bytes',NULL)),'anchors',anchors,'rows',derived); END IF;
 raw:=decode(substr(r->>'payload_bytes',3),'hex');
 IF raw IS NULL OR octet_length(raw)>100000 OR encode(sha256(raw),'hex')<>p_packet THEN RAISE EXCEPTION 'P6_DAY8_SETTLEMENT_PACKET_HASH'; END IF;
 packet:=convert_from(raw,'UTF8')::jsonb; binding:=packet->'conditionalPostSourceBinding'; reviewed:=packet->'reviewed';
 IF packet->>'schema' IS DISTINCT FROM 'v39.phase5.github-future-post-reviewed-release.v1'
 OR packet->>'approvedCodeSha' IS DISTINCT FROM '9c9cddb1aaeb04934d94af2937ee158e6d991f6c'
 OR packet ? 'nativePostSourceBinding' OR binding->>'queryDigestSha256' IS DISTINCT FROM p_query
 OR reviewed->>'manifestSha256' IS DISTINCT FROM 'a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e' OR reviewed->>'runDayIndex' IS DISTINCT FROM '8'
 OR reviewed->>'plannedSourceFromUtc' IS DISTINCT FROM '2026-12-03T04:00:00.000Z' OR reviewed->>'plannedSourceToUtc' IS DISTINCT FROM '2026-12-03T06:00:00.000Z'
 THEN RAISE EXCEPTION 'P6_DAY8_SETTLEMENT_PACKET_SCOPE'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(z)),'[]'::jsonb) INTO anchors FROM (
 
 SELECT q.query_digest,q.query_key,q.github_run_id source_run_id,
  coalesce(b.source_expires_at_utc>clock_timestamp() AND r.raw_expired_at_utc IS NULL AND r.raw_payload IS NOT NULL
   AND r.raw_persisted_at_utc+interval '24 hours'>clock_timestamp(),false) source_retained,
  coalesce(t.state='VERIFIED_ON_TIME' AND t.verified_snapshot_id=s.id
   AND t.verified_receipt_sha256 ~ '^[a-f0-9]{64}$' AND t.selected_native_t_utc=s.selected_t_milestone_utc
   AND t.prediction_cutoff_utc=s.prediction_cutoff_utc AND t.reviewed_source_rights_sha256=b.rights_review_sha256
   AND t.source_expires_at_utc=b.source_expires_at_utc AND b.bound_at_utc<=s.created_at
   AND s.created_at<s.prediction_cutoff_utc AND t.verified_at_utc>=s.created_at
   AND t.verified_at_utc<=transaction_timestamp(),false) verified_task,
  f.group_id::text,least(b.source_expires_at_utc,r.raw_persisted_at_utc+interval '24 hours',l.expires_at_utc,pol.valid_until_utc,f.research_expiry_utc) evidence_expires_at_utc
 FROM clean.phase5_fids_allowed_query_v39 q
 LEFT JOIN clean.phase5_fids_original_binding_v39 b ON b.manifest_sha256=q.manifest_sha256 AND b.query_digest=q.query_digest
  AND b.rights_review_sha256=q.rights_review_sha256
 LEFT JOIN clean.fids_query_response r ON r.population_query_id=b.population_query_id AND r.response_hash=b.response_hash
 LEFT JOIN clean.phase5_cd_pre_task_v39 t ON t.manifest_sha256=q.manifest_sha256 AND t.horizon='T-6h'
  AND t.source_population_query_id=b.population_query_id::text AND t.source_response_sha256=b.response_hash AND t.packet_sha256=(binding->>'prePacketSha256')
 LEFT JOIN clean.flight_snapshots s ON s.id=t.verified_snapshot_id AND s.horizon='T-6h' AND s.prediction_state='PRE_DEPARTURE'
  AND s.population_query_id=b.population_query_id::text AND s.fids_response_hash=b.response_hash
  AND s.flight_instance_id=(reviewed->>'flightInstanceId') AND s.selected_t_milestone_utc=(reviewed->>'expectedSelectedTNativeUtc')::timestamptz AND s.frame_hash=(reviewed->>'reviewedFrameSha256')
 LEFT JOIN phase7_private.pre_source_link_v39 l ON l.snapshot_id=s.id AND l.expires_at_utc>clock_timestamp()
  AND l.expires_at_utc<=b.source_expires_at_utc AND b.source_expires_at_utc>clock_timestamp()
 LEFT JOIN phase7_private.pre_fragment_v39 f ON f.row_id=l.row_id AND f.horizon='T-6h' AND f.cohort_bucket=8::int-1 AND f.split='train'
 LEFT JOIN phase7_private.pre_preservation_policy_v39 pol ON pol.manifest_sha256=q.manifest_sha256
  AND pol.contract_sha256=f.contract_sha256 AND pol.profile_sha256=f.profile_sha256 AND pol.rights_sha256=b.rights_review_sha256
 WHERE q.query_digest=p_query AND q.manifest_sha256='a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e' AND q.run_day_index=8::int AND q.horizon='T-6h'
  AND q.planned_dispatch_utc='2026-12-02T21:45:00.000Z'::timestamptz ORDER BY t.task_id LIMIT 2
 ) z;
 IF jsonb_array_length(anchors)<>1 THEN RAISE EXCEPTION 'P6_DAY8_SETTLEMENT_ANCHOR_DENOMINATOR'; END IF;
 a:=anchors->0;
 IF a->>'query_digest' IS DISTINCT FROM p_query OR a->>'query_key' IS DISTINCT FROM ('p6.d8.'||p_slot||'.T-6h.s1.p1.r1') OR a->>'source_run_id' IS DISTINCT FROM p_source::text
 THEN RAISE EXCEPTION 'P6_DAY8_SETTLEMENT_ANCHOR_SCOPE'; END IF;
 IF a->>'source_retained' IS DISTINCT FROM 'true' OR a->>'verified_task' IS DISTINCT FROM 'true' OR a->>'group_id' IS NULL OR a->>'evidence_expires_at_utc' IS NULL
 OR (a->>'evidence_expires_at_utc')::timestamptz<=clock_timestamp()
 THEN RETURN jsonb_build_object('stored',stored,'anchors',jsonb_build_array(a||jsonb_build_object('group_id',NULL,'evidence_expires_at_utc',NULL)),'rows',derived); END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(z)),'[]'::jsonb) INTO derived FROM (
 
 SELECT f.group_id::text,f.row_id::text,f.horizon,f.cohort_bucket,f.split,f.contract_sha256,f.profile_sha256,
  f.research_expiry_utc,f.packet_sha256,
  CASE WHEN f.research_expiry_utc>clock_timestamp() AND octet_length(f.packet_bytes)<=65536 THEN f.packet_bytes END packet_bytes,
  p.contract_version,p.feature_dictionary_sha256,p.research_expiry_utc policy_research_expiry_utc,
  p.feature_bucket_limits,p.label_bucket_limits,
  b.packet_id::text bundle_id,b.bundle_sha256,b.approval_sha256,b.row_count,b.research_expiry_utc bundle_expiry_utc,b.created_at_utc bundle_created_at_utc,
  CASE WHEN b.research_expiry_utc>clock_timestamp() AND octet_length(b.payload_bytes)<=196608 THEN b.payload_bytes END bundle_bytes
 FROM phase7_private.pre_fragment_v39 f
 LEFT JOIN phase7_private.pre_preservation_policy_v39 p ON p.manifest_sha256='a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e'
  AND p.contract_sha256=f.contract_sha256 AND p.profile_sha256=f.profile_sha256
 LEFT JOIN phase7_private.derived_release_bundle_v39 b ON b.packet_id=f.group_id
 WHERE f.group_id=ANY(ARRAY[(a->>'group_id')::uuid]::uuid[]) ORDER BY f.group_id,CASE f.horizon WHEN 'T-24h' THEN 1 WHEN 'T-6h' THEN 2 ELSE 3 END LIMIT 193
 ) z;
 IF jsonb_array_length(derived)>3 OR least((a->>'evidence_expires_at_utc')::timestamptz,(r->>'retention_not_after_utc')::timestamptz)<=clock_timestamp()
 THEN RAISE EXCEPTION 'P6_DAY8_SETTLEMENT_EVIDENCE_EXPIRY_OR_BOUND'; END IF;
 RETURN jsonb_build_object('stored',stored,'anchors',anchors,'rows',derived);
END
$evidence$;
CREATE FUNCTION phase6_private.read_day8_post_settlement_v39(p_slot text,p_head text,p_review text,p_source bigint,p_pub bigint,p_post bigint,p_query text,p_packet text) RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET TimeZone='UTC' SET bytea_output='hex' AS $reader$
DECLARE old_receipt jsonb; evidence jsonb;
BEGIN
 IF current_database()<>'neondb' OR current_setting('server_version_num')::int/10000<>16 OR pg_is_in_recovery()
 OR current_setting('transaction_read_only')<>'on' OR current_setting('transaction_isolation') NOT IN ('repeatable read','serializable')
 OR NOT pg_has_role(session_user,'phase6_private_frozen_reader_v39','MEMBER')
 OR NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname=session_user AND rolcanlogin AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole AND NOT rolreplication AND NOT rolbypassrls)
 OR NOT EXISTS(SELECT 1 FROM phase6_private.day8_operation_policy_v39 WHERE singleton AND reviewed_main_sha=p_head AND independent_review_sha256=p_review AND reader_login=session_user) THEN RAISE EXCEPTION 'P6_DAY8_SETTLEMENT_READER_POLICY'; END IF;
 PERFORM phase6_private.check_day8_post_settlement_scope_v39(p_slot,p_head,p_review,p_source,p_pub,p_post);
 SELECT to_jsonb(r) INTO old_receipt FROM phase6_private.day8_post_settlement_v39 r WHERE slot=p_slot;
 IF old_receipt IS NOT NULL THEN
  IF old_receipt->>'reviewed_main_sha' IS DISTINCT FROM p_head OR old_receipt->>'post_run_id' IS DISTINCT FROM p_post::text THEN RAISE EXCEPTION 'P6_DAY8_SETTLEMENT_RECEIPT_DRIFT'; END IF;
  RETURN jsonb_build_object('receipt',old_receipt);
 END IF;
 evidence:=phase6_private.day8_post_settlement_evidence_v39(p_slot,p_query,p_packet,p_source);
 RETURN jsonb_build_object('evidence',evidence,'evidenceSha256',encode(sha256(convert_to(evidence::text,'UTF8')),'hex'));
END
$reader$;
CREATE FUNCTION phase6_private.record_day8_post_settlement_v39(p_slot text,p_head text,p_review text,p_source bigint,p_pub bigint,p_post bigint,p_query text,p_packet text,p_evidence_sha text,p_observed timestamptz,p_execution timestamptz,p_pre_rows integer) RETURNS jsonb
 LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET TimeZone='UTC' SET bytea_output='hex' AS $writer$
DECLARE evidence jsonb; a jsonb; r jsonb; first_row jsonb; body jsonb; bytes bytea; expiry timestamptz; now_at timestamptz; watermark timestamptz; saved phase6_private.day8_post_settlement_v39%ROWTYPE;
BEGIN
 IF current_database()<>'neondb' OR current_setting('server_version_num')::int/10000<>16 OR pg_is_in_recovery()
 OR current_setting('transaction_read_only')<>'off' OR current_setting('transaction_isolation') <>'read committed'
 OR NOT pg_has_role(session_user,'phase6_private_frozen_publisher_v39','MEMBER')
 OR NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname=session_user AND rolcanlogin AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole AND NOT rolreplication AND NOT rolbypassrls)
 OR NOT EXISTS(SELECT 1 FROM phase6_private.day8_operation_policy_v39 WHERE singleton AND reviewed_main_sha=p_head AND independent_review_sha256=p_review AND writer_login=session_user) THEN RAISE EXCEPTION 'P6_DAY8_SETTLEMENT_WRITER_POLICY'; END IF;
 PERFORM phase6_private.check_day8_post_settlement_scope_v39(p_slot,p_head,p_review,p_source,p_pub,p_post);
 IF p_evidence_sha IS NULL OR p_evidence_sha !~ '^[a-f0-9]{64}$' OR p_pre_rows IS NULL OR p_pre_rows NOT BETWEEN 2 AND 3 OR p_observed IS NULL OR p_execution IS NULL
 OR p_execution>p_observed OR p_observed>clock_timestamp() OR p_observed<clock_timestamp()-interval '60 seconds'
 THEN RAISE EXCEPTION 'P6_DAY8_SETTLEMENT_RECEIPT_SCOPE'; END IF;
 evidence:=phase6_private.day8_post_settlement_evidence_v39(p_slot,p_query,p_packet,p_source);
 IF encode(sha256(convert_to(evidence::text,'UTF8')),'hex')<>p_evidence_sha OR jsonb_array_length(evidence->'rows')<>p_pre_rows
 THEN RAISE EXCEPTION 'P6_DAY8_SETTLEMENT_EVIDENCE_DRIFT'; END IF;
 a:=evidence#>'{anchors,0}'; first_row:=evidence#>'{rows,0}';
 IF a->>'source_retained' IS DISTINCT FROM 'true' OR a->>'verified_task' IS DISTINCT FROM 'true' OR a->>'group_id' IS NULL
 OR first_row->>'bundle_bytes' IS NULL OR first_row->>'bundle_sha256' IS NULL
 THEN RAISE EXCEPTION 'P6_DAY8_SETTLEMENT_LIVE_PROOF_REQUIRED'; END IF;
 bytes:=decode(substr(first_row->>'bundle_bytes',3),'hex');
 IF encode(sha256(bytes),'hex') IS DISTINCT FROM first_row->>'bundle_sha256' THEN RAISE EXCEPTION 'P6_DAY8_SETTLEMENT_BUNDLE_HASH'; END IF;
 body:=convert_from(bytes,'UTF8')::jsonb;
 watermark:=(convert_from(decode(substr(evidence#>>'{stored,0,payload_bytes}',3),'hex'),'UTF8')::jsonb#>>'{conditionalPostSourceBinding,assessmentWatermarkUtc}')::timestamptz;
 IF watermark IS NULL OR watermark<'2026-12-03T06:00:00Z'::timestamptz OR watermark>='2026-12-03T08:00:00Z'::timestamptz
 OR p_execution<watermark OR (first_row->>'bundle_created_at_utc')::timestamptz<watermark OR (first_row->>'bundle_created_at_utc')::timestamptz>p_execution+interval '999 milliseconds'
 OR body->>'schema' IS DISTINCT FROM 'v39.phase7.conditional-schedule-derived-bundle.v1' OR body#>>'{paired,sourceMappingPersisted}' IS DISTINCT FROM 'false'
 OR body#>>'{paired,approvedForUse}' IS DISTINCT FROM 'true' OR body#>>'{conditional,physicalGateOutCertified}' IS DISTINCT FROM 'false'
 OR body#>>'{conditional,targetName}' IS DISTINCT FROM 'provider_schedule_revision_abs_ge_15_min'
 OR body#>>'{conditional,primaryHorizon}' IS DISTINCT FROM 'T-6h' OR body#>>'{conditional,assessment}' IS DISTINCT FROM 'FIRST_T_PLUS_2H'
 OR jsonb_array_length(body#>'{conditional,rows}') IS DISTINCT FROM 1
 OR body#>>'{conditional,rows,0,censoring}' IS DISTINCT FROM 'observed' OR coalesce(body#>>'{conditional,rows,0,value}','') NOT IN ('0','1')
 THEN RAISE EXCEPTION 'P6_DAY8_SETTLEMENT_CONDITIONAL_PROOF'; END IF;
 expiry:=least((a->>'evidence_expires_at_utc')::timestamptz,(evidence#>>'{stored,0,retention_not_after_utc}')::timestamptz);
 FOR r IN SELECT value FROM jsonb_array_elements(evidence->'rows')
 LOOP
  IF r->>'group_id' IS DISTINCT FROM a->>'group_id' OR r->>'bundle_sha256' IS DISTINCT FROM first_row->>'bundle_sha256'
   OR r->>'packet_bytes' IS NULL OR encode(sha256(decode(substr(r->>'packet_bytes',3),'hex')),'hex') IS DISTINCT FROM r->>'packet_sha256'
   OR r->>'research_expiry_utc' IS NULL OR r->>'bundle_expiry_utc' IS NULL
  THEN RAISE EXCEPTION 'P6_DAY8_SETTLEMENT_FRAGMENT_HASH_OR_SCOPE'; END IF;
  expiry:=least(expiry,(r->>'research_expiry_utc')::timestamptz,(r->>'bundle_expiry_utc')::timestamptz);
 END LOOP;
 now_at:=date_trunc('milliseconds',clock_timestamp());
 IF expiry IS NULL OR expiry<=now_at OR p_observed>now_at THEN RAISE EXCEPTION 'P6_DAY8_SETTLEMENT_LAWFUL_WINDOW'; END IF;
 -- No STOP check for preserving an already executed original. No new paid intent.
 INSERT INTO phase6_private.day8_post_settlement_v39 VALUES(p_slot,p_head,p_post,p_observed,now_at,expiry,p_pre_rows) RETURNING * INTO saved;
 RETURN to_jsonb(saved);
END
$writer$;
REVOKE ALL ON FUNCTION phase6_private.check_day8_post_settlement_scope_v39(text,text,text,bigint,bigint,bigint),phase6_private.day8_post_settlement_evidence_v39(text,text,text,bigint),phase6_private.read_day8_post_settlement_v39(text,text,text,bigint,bigint,bigint,text,text),phase6_private.record_day8_post_settlement_v39(text,text,text,bigint,bigint,bigint,text,text,text,timestamptz,timestamptz,integer) FROM PUBLIC,phase6_private_frozen_reader_v39,phase6_private_frozen_publisher_v39;
GRANT EXECUTE ON FUNCTION phase6_private.read_day8_post_settlement_v39(text,text,text,bigint,bigint,bigint,text,text) TO phase6_private_frozen_reader_v39;
GRANT EXECUTE ON FUNCTION phase6_private.record_day8_post_settlement_v39(text,text,text,bigint,bigint,bigint,text,text,text,timestamptz,timestamptz,integer) TO phase6_private_frozen_publisher_v39;
COMMIT;
