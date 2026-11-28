-- Prospective, separately typed conditional D1 target in the EXISTING
-- derived bundle store. Zero new tables/functions/roles/grants/queues.
-- Existing native envelope, all immutable bytes/hash constraints, restricted
-- actors and due-only research expiry remain in force. Owner executes once.
BEGIN;
SET LOCAL statement_timeout='30000ms';
SET LOCAL lock_timeout='2000ms';
DO $owner$
BEGIN
 IF current_database()<>'neondb' OR current_user<>session_user OR
    current_setting('server_version_num')::integer NOT BETWEEN 160000 AND 169999 OR
    pg_is_in_recovery() OR
    NOT EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='phase7_private' AND c.relname='derived_release_bundle_v39'
        AND c.relkind='r' AND pg_get_userbyid(c.relowner)=current_user) THEN
  RAISE EXCEPTION 'V0116_EXACT_EXISTING_PG16_SCHEMA_OWNER_REQUIRED';
 END IF;
 IF EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='phase7_private.derived_release_bundle_v39'::regclass
  AND conname='p7_v0116_separate_conditional_bundle_shape') THEN
  RAISE EXCEPTION 'V0116_ALREADY_INSTALLED_READ_ONLY_RECONCILE';
 END IF;
END $owner$;
-- Ask PostgreSQL to normalize the THREE exact old expressions. Never drop
-- a constraint merely because its name resembles a historical default.
CREATE TEMP TABLE p7_v0116_expected_shape(payload_bytes bytea,
 CHECK (convert_from(payload_bytes,'UTF8')::jsonb ?& ARRAY['schema','packet','paired','continuous']),
 CHECK (convert_from(payload_bytes,'UTF8')::jsonb - ARRAY['schema','packet','paired','continuous']='{}'::jsonb),
 CHECK (convert_from(payload_bytes,'UTF8')::jsonb->>'schema'='v39.phase7.durable-derived-bundle.v1')
) ON COMMIT DROP;
DO $shape$
DECLARE c record; n integer;
BEGIN
 SELECT count(*) INTO n FROM pg_constraint live
 WHERE live.conrelid='phase7_private.derived_release_bundle_v39'::regclass AND live.contype='c' AND live.convalidated
 AND EXISTS(SELECT 1 FROM pg_constraint expected WHERE expected.conrelid='pg_temp.p7_v0116_expected_shape'::regclass
   AND pg_get_expr(live.conbin,live.conrelid)=pg_get_expr(expected.conbin,expected.conrelid));
 IF n<>3 THEN RAISE EXCEPTION 'V0116_ORIGINAL_EXACT_NATIVE_SHAPE_DRIFT'; END IF;
 FOR c IN SELECT live.conname FROM pg_constraint live
 WHERE live.conrelid='phase7_private.derived_release_bundle_v39'::regclass AND live.contype='c' AND live.convalidated
 AND EXISTS(SELECT 1 FROM pg_constraint expected WHERE expected.conrelid='pg_temp.p7_v0116_expected_shape'::regclass
   AND pg_get_expr(live.conbin,live.conrelid)=pg_get_expr(expected.conbin,expected.conrelid))
 LOOP EXECUTE format('ALTER TABLE phase7_private.derived_release_bundle_v39 DROP CONSTRAINT %I',c.conname); END LOOP;
END $shape$;
ALTER TABLE phase7_private.derived_release_bundle_v39 ADD CONSTRAINT p7_v0116_separate_conditional_bundle_shape CHECK ((
 CASE convert_from(payload_bytes,'UTF8')::jsonb->>'schema'
 WHEN 'v39.phase7.durable-derived-bundle.v1' THEN
  convert_from(payload_bytes,'UTF8')::jsonb ?& ARRAY['schema','packet','paired','continuous'] AND
  convert_from(payload_bytes,'UTF8')::jsonb - ARRAY['schema','packet','paired','continuous']='{}'::jsonb
 WHEN 'v39.phase7.conditional-schedule-derived-bundle.v1' THEN
  convert_from(payload_bytes,'UTF8')::jsonb ?& ARRAY['schema','packet','paired','conditional'] AND
  convert_from(payload_bytes,'UTF8')::jsonb - ARRAY['schema','packet','paired','conditional']='{}'::jsonb AND
  row_count BETWEEN 1 AND 3 AND
  jsonb_array_length(convert_from(payload_bytes,'UTF8')::jsonb#>'{packet,rows}')=row_count AND
  convert_from(payload_bytes,'UTF8')::jsonb->'conditional' ?& ARRAY['schema','policySha256','derivedPacketSha256','targetName','primaryHorizon','assessment','physicalGateOutCertified','rows'] AND
  (convert_from(payload_bytes,'UTF8')::jsonb->'conditional') - ARRAY['schema','policySha256','derivedPacketSha256','targetName','primaryHorizon','assessment','physicalGateOutCertified','rows']='{}'::jsonb AND
  convert_from(payload_bytes,'UTF8')::jsonb#>>'{conditional,schema}'='v39.phase7.conditional-schedule-target.v1' AND
  convert_from(payload_bytes,'UTF8')::jsonb#>>'{conditional,policySha256}' ~ '^[a-f0-9]{64}$' AND
  convert_from(payload_bytes,'UTF8')::jsonb#>>'{conditional,derivedPacketSha256}' ~ '^[a-f0-9]{64}$' AND
  convert_from(payload_bytes,'UTF8')::jsonb#>>'{conditional,targetName}'='provider_schedule_revision_abs_ge_15_min' AND
  convert_from(payload_bytes,'UTF8')::jsonb#>>'{conditional,primaryHorizon}'='T-6h' AND
  convert_from(payload_bytes,'UTF8')::jsonb#>>'{conditional,assessment}'='FIRST_T_PLUS_2H' AND
  convert_from(payload_bytes,'UTF8')::jsonb#>'{conditional,physicalGateOutCertified}'='false'::jsonb AND
  jsonb_array_length(convert_from(payload_bytes,'UTF8')::jsonb#>'{conditional,rows}')=1 AND
  convert_from(payload_bytes,'UTF8')::jsonb#>'{conditional,rows,0}' ?& ARRAY['releaseRowId','value','censoring'] AND
  (convert_from(payload_bytes,'UTF8')::jsonb#>'{conditional,rows,0}') - ARRAY['releaseRowId','value','censoring']='{}'::jsonb AND
  convert_from(payload_bytes,'UTF8')::jsonb#>>'{conditional,rows,0,releaseRowId}' ~ '^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$' AND
  convert_from(payload_bytes,'UTF8')::jsonb#>'{conditional,rows,0,value}' IN ('0'::jsonb,'1'::jsonb) AND
  convert_from(payload_bytes,'UTF8')::jsonb#>>'{conditional,rows,0,censoring}'='observed'
 ELSE false END
) IS TRUE);
COMMIT;
