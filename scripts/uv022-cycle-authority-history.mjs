// G11/G16: candidate SQL ONLY, executed by separate existing owner review.
// Preserve old authority metadata atomically before replacing the singleton.
// This does not install successor budgets, sign a plan, activate a cycle,
// extend retention, or supply a production authority.
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const exact=x=>x&&Object.keys(x).sort().join("|")==="calendarSha256|manifestSha256"&&sha(x.calendarSha256)&&sha(x.manifestSha256);
export function buildCycleAuthorityHistoryCandidate(c1,c2){
 if(!exact(c1)||!exact(c2)||c1.manifestSha256===c2.manifestSha256||c1.calendarSha256===c2.calendarSha256)throw Error("UV022_AUTHORITY_DISTINCT_SCOPE");
 const a="clean.adb_phase6_authorization",h="clean.uv022_cycle_authority_history_v39",m1=c1.manifestSha256,m2=c2.manifestSha256,k1=c1.calendarSha256,k2=c2.calendarSha256;
 return [
  "LOCK TABLE "+a+" IN ACCESS EXCLUSIVE MODE NOWAIT",
  "DO $guard$ BEGIN IF (SELECT count(*) FROM "+a+" WHERE singleton_key AND manifest_sha256='"+m1+"' AND calendar_hash='"+k1+"')<>1 THEN RAISE EXCEPTION 'UV022_AUTHORITY_ORIGINAL_SCOPE'; END IF; END $guard$",
  "ALTER TABLE "+a+" ADD COLUMN cycle_namespace smallint NOT NULL DEFAULT 1 CHECK (cycle_namespace IN (1,2))",
  "ALTER TABLE "+a+" ADD CONSTRAINT uv022_authority_namespace_pin CHECK ((cycle_namespace=1 AND manifest_sha256='"+m1+"' AND calendar_hash='"+k1+"') OR (cycle_namespace=2 AND manifest_sha256='"+m2+"' AND calendar_hash='"+k2+"'))",
  "ALTER TABLE "+a+" ALTER COLUMN cycle_namespace DROP DEFAULT",
  "CREATE TABLE "+h+" (cycle_namespace smallint PRIMARY KEY CHECK(cycle_namespace=1), manifest_sha256 text NOT NULL UNIQUE CHECK(manifest_sha256='"+m1+"'), calendar_hash text NOT NULL CHECK(calendar_hash='"+k1+"'), authorization_id text NOT NULL UNIQUE, revoked_at_utc timestamptz NOT NULL, archived_at_utc timestamptz NOT NULL CHECK(archived_at_utc>=revoked_at_utc), authority_snapshot jsonb NOT NULL CHECK(jsonb_typeof(authority_snapshot)='object' AND authority_snapshot->>'enabled'='false' AND authority_snapshot->>'manifest_sha256'=manifest_sha256 AND authority_snapshot->>'calendar_hash'=calendar_hash AND authority_snapshot->>'authorization_id'=authorization_id AND authority_snapshot->>'cycle_namespace'='1'))",
  "REVOKE ALL ON "+h+" FROM PUBLIC",
  "CREATE FUNCTION clean.uv022_guard_authority_history_v39() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp AS $body$ BEGIN RAISE EXCEPTION 'UV022_AUTHORITY_HISTORY_IMMUTABLE'; END $body$",
  "REVOKE ALL ON FUNCTION clean.uv022_guard_authority_history_v39() FROM PUBLIC",
  "CREATE TRIGGER uv022_authority_history_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON "+h+" FOR EACH STATEMENT EXECUTE FUNCTION clean.uv022_guard_authority_history_v39()",
  `CREATE FUNCTION clean.uv022_archive_cycle_authority_v39() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp AS $body$
  DECLARE at_clock timestamptz:=clock_timestamp();
  BEGIN
   IF TG_OP<>'UPDATE' THEN RAISE EXCEPTION 'UV022_AUTHORITY_SINGLETON_REPLACEMENT'; END IF;
   IF NEW.cycle_namespace=OLD.cycle_namespace THEN
    IF NEW.manifest_sha256 IS DISTINCT FROM OLD.manifest_sha256 OR NEW.calendar_hash IS DISTINCT FROM OLD.calendar_hash THEN RAISE EXCEPTION 'UV022_AUTHORITY_NAMESPACE_DRIFT'; END IF;
    RETURN NEW;
   END IF;
   IF OLD.cycle_namespace<>1 OR NEW.cycle_namespace<>2 OR OLD.manifest_sha256<>'${m1}' OR OLD.calendar_hash<>'${k1}' OR NEW.manifest_sha256<>'${m2}' OR NEW.calendar_hash<>'${k2}'
    OR OLD.enabled OR OLD.revoked_at_utc IS NULL OR OLD.revoked_at_utc>at_clock OR OLD.revoked_at_utc<OLD.authorized_at_utc
    OR NEW.enabled OR NEW.revoked_at_utc IS NOT NULL OR NEW.authorization_id=OLD.authorization_id
    OR NEW.authorized_at_utc<OLD.revoked_at_utc OR NEW.authorized_at_utc>at_clock
   THEN RAISE EXCEPTION 'UV022_AUTHORITY_TRANSITION_DISABLED_REVOKED_PREDECESSOR_REQUIRED'; END IF;
   INSERT INTO ${h}(cycle_namespace,manifest_sha256,calendar_hash,authorization_id,revoked_at_utc,archived_at_utc,authority_snapshot)
    VALUES(OLD.cycle_namespace,OLD.manifest_sha256,OLD.calendar_hash,OLD.authorization_id,OLD.revoked_at_utc,at_clock,to_jsonb(OLD));
   RETURN NEW;
  END $body$`,
  "REVOKE ALL ON FUNCTION clean.uv022_archive_cycle_authority_v39() FROM PUBLIC",
  "CREATE TRIGGER uv022_authority_transition BEFORE UPDATE OR DELETE ON "+a+" FOR EACH ROW EXECUTE FUNCTION clean.uv022_archive_cycle_authority_v39()",
  "CREATE TRIGGER uv022_authority_no_truncate BEFORE TRUNCATE ON "+a+" FOR EACH STATEMENT EXECUTE FUNCTION clean.uv022_guard_authority_history_v39()"
 ];
}
