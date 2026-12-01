-- STAGED ONLY. Existing frozen-reader budget projection, no raw-table grants.
-- No provider, new role, new login, migration replay, rights or paid admission.
-- Fixed commissioned manifest/calendar. All outputs are aggregate counters.
BEGIN;
SET LOCAL statement_timeout='30s';
SET LOCAL lock_timeout='3s';
DO $preflight$
DECLARE r pg_roles%ROWTYPE; n oid; c record; seen integer:=0;
BEGIN
 SELECT * INTO r FROM pg_roles WHERE rolname='phase6_private_frozen_reader_v39';
 IF NOT FOUND OR r.rolcanlogin OR r.rolsuper OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls
 OR current_database()<>'neondb' OR current_setting('server_version_num')::int/10000<>16
 OR pg_is_in_recovery() OR current_user<>session_user
 OR current_user NOT IN ('neondb_owner','postgres')
 OR to_regprocedure('phase6_private.read_frozen_rest_budget_aggregate_v39()') IS NOT NULL
 THEN RAISE EXCEPTION 'P6_V0117_PREDECESSOR_OR_ROLE'; END IF;
 SELECT oid INTO n FROM pg_namespace WHERE nspname='phase6_private' AND pg_get_userbyid(nspowner)=current_user;
 IF n IS NULL OR NOT has_schema_privilege(r.oid,n,'USAGE') OR has_schema_privilege(r.oid,n,'CREATE')
 THEN RAISE EXCEPTION 'P6_V0117_PRIVATE_SCHEMA_SCOPE'; END IF;
 FOR c IN SELECT t.oid,t.relrowsecurity,t.relforcerowsecurity FROM pg_class t JOIN pg_namespace s ON s.oid=t.relnamespace
  WHERE s.nspname='clean' AND t.relname IN ('adb_phase6_authorization','phase5_fids_cycle_budget_v39','phase5_fids_cycle_rest_category_cap_v39','phase5_fids_utc_charge_budget_v39','phase5_fids_utc_rest_category_budget_v39','phase5_fids_exact_query_partition_v39','phase5_fids_physical_attempt_v39','phase5_other_rest_physical_reservation_v39','adb_incident_stop') AND t.relkind IN ('r','p')
 LOOP
  seen:=seen+1;
  IF c.relrowsecurity OR c.relforcerowsecurity OR NOT has_table_privilege(current_user,c.oid,'SELECT')
  OR has_any_column_privilege(r.oid,c.oid,'SELECT,INSERT,UPDATE,REFERENCES')
  OR has_table_privilege(r.oid,c.oid,'DELETE,TRUNCATE,TRIGGER')
  THEN RAISE EXCEPTION 'P6_V0117_BASE_ACCESS_OR_RLS'; END IF;
 END LOOP;
 IF seen<>9 THEN RAISE EXCEPTION 'P6_V0117_RELATION_DENOMINATOR'; END IF;
 IF (SELECT count(*) FROM clean.adb_phase6_authorization WHERE enabled AND revoked_at_utc IS NULL)<>1
 OR NOT EXISTS(SELECT 1 FROM clean.adb_phase6_authorization WHERE enabled AND revoked_at_utc IS NULL
  AND manifest_sha256='a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e' AND calendar_hash='55ea0dd4b50d43af11af65a1e2910928e98a731ffa5efdeda7eee98ac451077b')
 THEN RAISE EXCEPTION 'P6_V0117_FROZEN_AUTHORIZATION'; END IF;
END $preflight$;
CREATE FUNCTION phase6_private.read_frozen_rest_budget_aggregate_v39() RETURNS jsonb
 LANGUAGE sql STABLE SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp SET TimeZone='UTC'
 AS $budget$
 WITH scope AS (
  SELECT count(*)=1 AND count(*) FILTER (
   WHERE manifest_sha256='a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e' AND calendar_hash='55ea0dd4b50d43af11af65a1e2910928e98a731ffa5efdeda7eee98ac451077b'
  )=1 authorized
  FROM clean.adb_phase6_authorization WHERE enabled AND revoked_at_utc IS NULL
 ), cycle AS (
  SELECT cycle_api_ceiling::int cycle_ceiling,other_category_reserved_units::int other_reserved,
   protected_api_floor_units::int protected_floor,physically_reserved_units::int fids_reserved
  FROM clean.phase5_fids_cycle_budget_v39 WHERE manifest_sha256='a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e'
 ), caps AS (
  SELECT category,ceiling_units::int cap FROM clean.phase5_fids_cycle_rest_category_cap_v39
  WHERE manifest_sha256='a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e'
 ), days AS (
  SELECT charge_day_utc::text AS "day",daily_api_ceiling::int daily_ceiling,
   daily_other_reserved_units::int other_reserved,physically_reserved_units::int fids_reserved
  FROM clean.phase5_fids_utc_charge_budget_v39 WHERE manifest_sha256='a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e'
 ), category_cells AS (
WITH charges AS (
 SELECT a.charged_utc_date AS charge_day,p.rest_category category,a.charged_reserved_units units
 FROM clean.phase5_fids_physical_attempt_v39 a
 LEFT JOIN clean.phase5_fids_exact_query_partition_v39 p ON p.query_digest=a.query_digest AND p.manifest_sha256=a.manifest_sha256
 WHERE a.manifest_sha256='a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e'
 UNION ALL
 SELECT a.charged_utc_date AS charge_day,a.rest_category category,a.approved_api_units units
 FROM clean.phase5_other_rest_physical_reservation_v39 a WHERE a.manifest_sha256='a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e'
 ), actual AS (SELECT charge_day,coalesce(category,'UNCLASSIFIED') category,sum(units)::int units FROM charges GROUP BY 1,2),
 budget AS (SELECT charge_day_utc AS charge_day,category,planned_units,physically_reserved_units
 FROM clean.phase5_fids_utc_rest_category_budget_v39 WHERE manifest_sha256='a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e')
 SELECT coalesce(b.charge_day,a.charge_day)::text AS "day",coalesce(b.category,a.category) category,
 b.planned_units planned_units,b.physically_reserved_units reserved_units,coalesce(a.units,0)::int ledger_units
 FROM budget b FULL JOIN actual a ON a.charge_day=b.charge_day AND a.category=b.category
 ORDER BY 1,2
 )
 SELECT CASE WHEN authorized THEN jsonb_build_object(
  'schema','v39.phase5b.frozen-rest-budget-aggregate.v1','authorized',true,
  'manifestSha256','a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e','calendarSha256','55ea0dd4b50d43af11af65a1e2910928e98a731ffa5efdeda7eee98ac451077b',
  'cycle',(SELECT coalesce(jsonb_agg(to_jsonb(cycle)),'[]'::jsonb) FROM cycle),
  'caps',(SELECT coalesce(jsonb_agg(to_jsonb(caps) ORDER BY category),'[]'::jsonb) FROM caps),
  'days',(SELECT coalesce(jsonb_agg(to_jsonb(days) ORDER BY "day"),'[]'::jsonb) FROM days),
  'rows',(SELECT coalesce(jsonb_agg(to_jsonb(category_cells) ORDER BY "day",category),'[]'::jsonb) FROM category_cells),
  'unresolvedDatabaseStops',(SELECT count(*)::int FROM clean.adb_incident_stop WHERE NOT resolved)
 ) ELSE jsonb_build_object('schema','v39.phase5b.frozen-rest-budget-aggregate.v1','authorized',false) END
 FROM scope
$budget$;
REVOKE ALL ON FUNCTION phase6_private.read_frozen_rest_budget_aggregate_v39() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION phase6_private.read_frozen_rest_budget_aggregate_v39() TO phase6_private_frozen_reader_v39;
DO $postflight$
DECLARE f oid:=to_regprocedure('phase6_private.read_frozen_rest_budget_aggregate_v39()');
BEGIN
 IF f IS NULL OR NOT has_function_privilege('phase6_private_frozen_reader_v39',f,'EXECUTE')
 OR EXISTS(SELECT 1 FROM pg_proc p CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
  WHERE p.oid=f AND (a.grantee NOT IN (p.proowner,to_regrole('phase6_private_frozen_reader_v39')::oid)
   OR a.privilege_type<>'EXECUTE' OR (a.grantee=to_regrole('phase6_private_frozen_reader_v39')::oid AND a.is_grantable)))
 THEN RAISE EXCEPTION 'P6_V0117_EXECUTE_ACL'; END IF;
END $postflight$;
COMMIT;
