-- STAGED ONLY. Fixed original Day8 T24 preservation aggregate.
-- Exact existing owner SQL; no raw values, query digest, flight identifiers,
-- direct base grants, writes, new login, provider or paid admission.
BEGIN;
SET LOCAL statement_timeout='30s';
SET LOCAL lock_timeout='3s';
DO $preflight$
DECLARE r pg_roles%ROWTYPE; target record; seen integer:=0;
BEGIN
 SELECT * INTO r FROM pg_roles WHERE rolname='phase6_private_frozen_reader_v39';
 IF NOT FOUND OR r.rolcanlogin OR r.rolsuper OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls
 OR current_database()<>'neondb' OR current_setting('server_version_num')::int/10000<>16
 OR pg_is_in_recovery() OR current_user<>session_user OR current_user<>'neondb_owner'
 OR to_regprocedure('phase6_private.read_day8_t24_preservation_aggregate_v39()') IS NOT NULL
 OR NOT EXISTS(SELECT 1 FROM pg_namespace WHERE nspname='phase6_private' AND pg_get_userbyid(nspowner)=current_user)
 OR NOT has_schema_privilege(r.oid,'phase6_private','USAGE') OR has_schema_privilege(r.oid,'phase6_private','CREATE')
 THEN RAISE EXCEPTION 'P6_V0118_PREDECESSOR_OR_ROLE'; END IF;
 FOR target IN SELECT t.oid,t.relrowsecurity,t.relforcerowsecurity FROM pg_class t JOIN pg_namespace n ON n.oid=t.relnamespace WHERE ((n.nspname='clean' AND t.relname IN ('adb_phase6_authorization','adb_phase6_calendar_day','adb_incident_stop','phase5_fids_allowed_query_v39','phase5_fids_physical_attempt_v39','phase5_fids_original_binding_v39','fids_query_response','phase5_cd_pre_task_v39','flight_snapshots','phase5_t24_postcommit_witness_v39')) OR (n.nspname='phase7_private' AND t.relname IN ('pre_source_link_v39','pre_fragment_v39','pre_preservation_policy_v39'))) AND t.relkind IN ('r','p')
 LOOP
  seen:=seen+1;
  IF target.relrowsecurity OR target.relforcerowsecurity OR NOT has_table_privilege(current_user,target.oid,'SELECT')
  OR has_any_column_privilege(r.oid,target.oid,'SELECT,INSERT,UPDATE,REFERENCES')
  OR has_table_privilege(r.oid,target.oid,'DELETE,TRUNCATE,TRIGGER')
  THEN RAISE EXCEPTION 'P6_V0118_BASE_ACCESS_OR_RLS'; END IF;
 END LOOP;
 IF seen<>13 THEN RAISE EXCEPTION 'P6_V0118_RELATION_DENOMINATOR'; END IF;
 IF (SELECT count(*) FROM clean.adb_phase6_authorization WHERE enabled AND revoked_at_utc IS NULL)<>1
 OR NOT EXISTS(SELECT 1 FROM clean.adb_phase6_authorization WHERE enabled AND revoked_at_utc IS NULL
  AND manifest_sha256='a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e' AND calendar_hash='55ea0dd4b50d43af11af65a1e2910928e98a731ffa5efdeda7eee98ac451077b')
 THEN RAISE EXCEPTION 'P6_V0118_FROZEN_AUTHORIZATION'; END IF;
END $preflight$;
CREATE FUNCTION phase6_private.read_day8_t24_preservation_aggregate_v39() RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp SET TimeZone='UTC'
 AS $preservation$
DECLARE result jsonb; stops integer;
BEGIN
 IF current_database()<>'neondb' OR current_setting('server_version_num')::int/10000<>16 OR pg_is_in_recovery()
 OR current_setting('transaction_read_only')<>'on' OR current_setting('transaction_isolation') NOT IN ('repeatable read','serializable')
 OR NOT pg_has_role(session_user,'phase6_private_frozen_reader_v39','MEMBER')
 THEN RAISE EXCEPTION 'P6_V0118_RESTRICTED_READONLY_CONTEXT'; END IF;
 IF (SELECT count(*) FROM clean.adb_phase6_authorization WHERE enabled AND revoked_at_utc IS NULL)<>1
 OR NOT EXISTS(SELECT 1 FROM clean.adb_phase6_authorization WHERE enabled AND revoked_at_utc IS NULL
  AND manifest_sha256='a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e' AND calendar_hash='55ea0dd4b50d43af11af65a1e2910928e98a731ffa5efdeda7eee98ac451077b')
 OR (SELECT count(*) FROM clean.adb_phase6_calendar_day WHERE run_day_index=8)<>1
 OR NOT EXISTS(SELECT 1 FROM clean.adb_phase6_calendar_day WHERE run_day_index=8 AND calendar_hash='55ea0dd4b50d43af11af65a1e2910928e98a731ffa5efdeda7eee98ac451077b'
  AND scheduled_start_utc='2026-12-03T04:00:00.000Z'::timestamptz)
 THEN RAISE EXCEPTION 'P6_V0118_ORIGINAL_AUTHORIZATION'; END IF;
 SELECT count(*)::int INTO stops FROM clean.adb_incident_stop WHERE NOT resolved;
 IF (SELECT count(*) FROM clean.phase5_fids_allowed_query_v39 WHERE manifest_sha256='a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e'
 AND run_day_index=8 AND horizon='T-24h' AND planned_dispatch_utc='2026-12-02T03:45:00.000Z'::timestamptz)<>4
 THEN RAISE EXCEPTION 'P6_V0118_ORIGINAL_QUERY_DENOMINATOR'; END IF;
 WITH evidence AS MATERIALIZED (
 WITH chosen AS MATERIALIZED (
  SELECT q.*,b.population_query_id,b.response_hash,b.rights_review_sha256 bound_rights,b.bound_at_utc,b.source_expires_at_utc,b.normalized_members_count,
   a.reservation_sha256,a.charged_reserved_units,r.raw_expired_at_utc,r.raw_payload IS NOT NULL raw_present,
   least(r.raw_persisted_at_utc+interval '24 hours',b.source_expires_at_utc) access_deadline,
   CASE WHEN r.raw_payload IS NOT NULL AND r.raw_expired_at_utc IS NULL
    AND least(r.raw_persisted_at_utc+interval '24 hours',b.source_expires_at_utc)>clock_timestamp()
    THEN r.raw_payload#>>'{fidsRequestContract,phase5ConditionalService,protocolSha256}' END conditional_protocol
  FROM clean.phase5_fids_allowed_query_v39 q
  LEFT JOIN clean.phase5_fids_physical_attempt_v39 a USING(manifest_sha256,query_digest)
  LEFT JOIN clean.phase5_fids_original_binding_v39 b ON b.manifest_sha256=q.manifest_sha256 AND b.query_digest=q.query_digest AND b.reservation_sha256=a.reservation_sha256
  LEFT JOIN clean.fids_query_response r ON r.population_query_id=b.population_query_id AND r.response_hash=b.response_hash
  WHERE q.manifest_sha256='a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e' AND q.run_day_index=8::integer AND q.horizon='T-24h' AND q.planned_dispatch_utc='2026-12-02T03:45:00.000Z'::timestamptz
 ), task_uncertainty AS (
  SELECT q.query_digest,count(DISTINCT t.task_id) FILTER(WHERE t.state IN ('CLAIMED','WRITE_STARTED_UNKNOWN','QUARANTINED'))::int uncertain_rows
  FROM chosen q LEFT JOIN clean.phase5_cd_pre_task_v39 t ON t.manifest_sha256=q.manifest_sha256 AND t.horizon=q.horizon
   AND t.source_population_query_id=q.population_query_id::text AND t.source_response_sha256=q.response_hash GROUP BY q.query_digest
 ), joined AS (
  SELECT q.query_digest,q.query_key,q.reservation_sha256,q.charged_reserved_units,q.population_query_id,q.bound_at_utc,q.prediction_cutoff_utc query_cutoff,q.normalized_members_count,
   s.id snapshot_id,s.created_at<s.prediction_cutoff_utc cutoff_safe,
   (t.state='VERIFIED_ON_TIME' AND t.verified_snapshot_id=s.id AND t.verified_receipt_sha256 ~ '^[a-f0-9]{64}$' AND t.packet_sha256 ~ '^[a-f0-9]{64}$'
    AND t.selected_native_t_utc=s.selected_t_milestone_utc AND t.prediction_cutoff_utc=s.prediction_cutoff_utc
    AND t.reviewed_source_rights_sha256=q.bound_rights AND t.source_expires_at_utc=q.source_expires_at_utc
    AND q.bound_at_utc<=s.created_at AND t.verified_at_utc>=s.created_at AND t.verified_at_utc<=transaction_timestamp()) verified_task,
   (s.flight_instance_id ~ '^leg:g5a:[a-f0-9]{64}$' AND q.conditional_protocol ~ '^[a-f0-9]{64}$') conditional_pre,
   (w.snapshot_id=s.id AND w.flight_instance_id=s.flight_instance_id AND w.source_query_digest=q.query_digest
    AND w.population_query_id=s.population_query_id AND w.fids_response_hash=q.response_hash AND w.rights_review_sha256=q.bound_rights
    AND w.frame_hash=s.frame_hash AND w.config_hash=s.config_hash
    AND w.selected_t_native_utc=s.selected_t_milestone_utc AND w.t24_cutoff_utc=s.prediction_cutoff_utc
    AND w.post_pre_commit_db_observed_at_utc>=s.created_at AND w.post_pre_commit_db_observed_at_utc<s.prediction_cutoff_utc) t24_witness,
   (q.raw_present AND q.raw_expired_at_utc IS NULL AND q.access_deadline>transaction_timestamp()
    AND l.expires_at_utc>transaction_timestamp() AND l.expires_at_utc<=q.access_deadline
    AND f.horizon=s.horizon AND f.cohort_bucket=8::integer-1 AND f.split='train'
    AND f.packet_sha256=encode(sha256(f.packet_bytes),'hex') AND octet_length(f.packet_bytes)>0
    AND f.research_expiry_utc=pol.research_expiry_utc AND f.research_expiry_utc>transaction_timestamp()
    AND l.expires_at_utc<=f.research_expiry_utc AND l.expires_at_utc<=pol.valid_until_utc
    AND pol.rights_sha256=q.bound_rights AND pol.valid_from_utc<=s.created_at AND pol.valid_until_utc>transaction_timestamp()) durable_fragment,
   least(q.access_deadline,l.expires_at_utc,f.research_expiry_utc,pol.valid_until_utc) evidence_expires_at_utc
  FROM chosen q LEFT JOIN clean.flight_snapshots s ON s.population_query_id=q.population_query_id::text AND s.fids_response_hash=q.response_hash
   AND s.horizon=q.horizon AND s.prediction_state='PRE_DEPARTURE'
  LEFT JOIN clean.phase5_cd_pre_task_v39 t ON t.manifest_sha256=q.manifest_sha256 AND t.horizon=q.horizon
   AND t.source_population_query_id=q.population_query_id::text AND t.source_response_sha256=q.response_hash
   AND (s.id IS NULL OR t.flight_instance_id=s.flight_instance_id)
  LEFT JOIN clean.phase5_t24_postcommit_witness_v39 w ON w.snapshot_id=s.id
  LEFT JOIN phase7_private.pre_source_link_v39 l ON l.snapshot_id=s.id
  LEFT JOIN phase7_private.pre_fragment_v39 f ON f.row_id=l.row_id
  LEFT JOIN phase7_private.pre_preservation_policy_v39 pol ON pol.manifest_sha256=q.manifest_sha256 AND pol.contract_sha256=f.contract_sha256 AND pol.profile_sha256=f.profile_sha256
 ) SELECT query_digest,query_key,bool_or(reservation_sha256 IS NOT NULL) reserved,
  coalesce(max(charged_reserved_units),0)::int reserved_units,bool_or(population_query_id IS NOT NULL) bound,
  bool_or(population_query_id IS NOT NULL AND bound_at_utc<=query_cutoff) timely_bound,
  max(normalized_members_count)::int bound_member_observations,
  count(DISTINCT snapshot_id)::int pre_rows,count(DISTINCT snapshot_id) FILTER(WHERE cutoff_safe)::int cutoff_safe_pre_rows,
  count(DISTINCT snapshot_id) FILTER(WHERE cutoff_safe AND verified_task)::int verified_pre_rows,
  count(DISTINCT snapshot_id) FILTER(WHERE cutoff_safe AND verified_task AND durable_fragment)::int durable_packet_b_rows,
  count(DISTINCT snapshot_id) FILTER(WHERE cutoff_safe AND verified_task AND durable_fragment AND conditional_pre)::int conditional_packet_b_rows,
  count(DISTINCT snapshot_id) FILTER(WHERE cutoff_safe AND verified_task AND durable_fragment AND conditional_pre AND t24_witness)::int witnessed_conditional_packet_b_rows,
  count(DISTINCT snapshot_id) FILTER(WHERE cutoff_safe AND verified_task AND durable_fragment AND t24_witness)::int witnessed_packet_b_rows,
  coalesce(max(u.uncertain_rows),0)::int uncertain_rows,
  min(evidence_expires_at_utc) FILTER(WHERE cutoff_safe AND verified_task AND durable_fragment) evidence_expires_at_utc
 FROM joined LEFT JOIN task_uncertainty u USING(query_digest) GROUP BY query_digest,query_key ORDER BY query_key
 )
 SELECT CASE WHEN count(*)=4 AND count(DISTINCT evidence.query_digest)=4 AND count(DISTINCT evidence.query_key)=4
  AND bool_and(evidence.query_digest ~ '^[a-f0-9]{64} ('p6.d8.HUB.T-24h.s1.p1.r1','p6.d8.MID_A.T-24h.s1.p1.r1','p6.d8.MID_B.T-24h.s1.p1.r1','p6.d8.REGIONAL.T-24h.s1.p1.r1'))
 THEN jsonb_build_object('schema','v39.phase5b.day8-t24-preservation-aggregate.v1',
  'manifestSha256','a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e','calendarSha256','55ea0dd4b50d43af11af65a1e2910928e98a731ffa5efdeda7eee98ac451077b',
  'originalQueryIdentityDistinct',true,'unresolvedDatabaseStops',stops,
  'rows',jsonb_agg((to_jsonb(evidence)-'query_digest')||jsonb_build_object('attempt_run_id',a.github_run_id) ORDER BY evidence.query_key)) END INTO result FROM evidence
 LEFT JOIN clean.phase5_fids_physical_attempt_v39 a ON a.manifest_sha256='a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e' AND a.query_digest=evidence.query_digest;
 IF result IS NULL THEN RAISE EXCEPTION 'P6_V0118_ORIGINAL_EVIDENCE_DENOMINATOR'; END IF;
 RETURN result;
END
$preservation$;
REVOKE ALL ON FUNCTION phase6_private.read_day8_t24_preservation_aggregate_v39() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION phase6_private.read_day8_t24_preservation_aggregate_v39() TO phase6_private_frozen_reader_v39;
DO $postflight$
DECLARE f oid:=to_regprocedure('phase6_private.read_day8_t24_preservation_aggregate_v39()');
BEGIN
 IF f IS NULL OR NOT has_function_privilege('phase6_private_frozen_reader_v39',f,'EXECUTE')
 OR EXISTS(SELECT 1 FROM pg_proc p CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
  WHERE p.oid=f AND (a.grantee NOT IN (p.proowner,to_regrole('phase6_private_frozen_reader_v39')::oid)
  OR a.privilege_type<>'EXECUTE' OR (a.grantee=to_regrole('phase6_private_frozen_reader_v39')::oid AND a.is_grantable)))
 THEN RAISE EXCEPTION 'P6_V0118_EXECUTE_ACL'; END IF;
END $postflight$;
COMMIT;
 AND evidence.query_key IN ('p6.d8.HUB.T-24h.s1.p1.r1','p6.d8.MID_A.T-24h.s1.p1.r1','p6.d8.MID_B.T-24h.s1.p1.r1','p6.d8.REGIONAL.T-24h.s1.p1.r1'))
 THEN jsonb_build_object('schema','v39.phase5b.day8-t24-preservation-aggregate.v1',
  'manifestSha256','a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e','calendarSha256','55ea0dd4b50d43af11af65a1e2910928e98a731ffa5efdeda7eee98ac451077b',
  'originalQueryIdentityDistinct',true,'unresolvedDatabaseStops',stops,
  'rows',jsonb_agg((to_jsonb(evidence)-'query_digest')||jsonb_build_object('attempt_run_id',a.github_run_id) ORDER BY evidence.query_key)) END INTO result FROM evidence
 LEFT JOIN clean.phase5_fids_physical_attempt_v39 a ON a.manifest_sha256='a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e' AND a.query_digest=evidence.query_digest;
 IF result IS NULL THEN RAISE EXCEPTION 'P6_V0118_ORIGINAL_EVIDENCE_DENOMINATOR'; END IF;
 RETURN result;
END
$preservation$;
REVOKE ALL ON FUNCTION phase6_private.read_day8_t24_preservation_aggregate_v39() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION phase6_private.read_day8_t24_preservation_aggregate_v39() TO phase6_private_frozen_reader_v39;
DO $postflight$
DECLARE f oid:=to_regprocedure('phase6_private.read_day8_t24_preservation_aggregate_v39()');
BEGIN
 IF f IS NULL OR NOT has_function_privilege('phase6_private_frozen_reader_v39',f,'EXECUTE')
 OR EXISTS(SELECT 1 FROM pg_proc p CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
  WHERE p.oid=f AND (a.grantee NOT IN (p.proowner,to_regrole('phase6_private_frozen_reader_v39')::oid)
  OR a.privilege_type<>'EXECUTE' OR (a.grantee=to_regrole('phase6_private_frozen_reader_v39')::oid AND a.is_grantable)))
 THEN RAISE EXCEPTION 'P6_V0118_EXECUTE_ACL'; END IF;
END $postflight$;
COMMIT;
