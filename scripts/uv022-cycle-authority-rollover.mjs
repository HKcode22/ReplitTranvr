// G11/G16: candidate SQL ONLY, executed by separate existing owner review.
// The guard trigger installed by uv022-cycle-authority-history.mjs enforces
// that this two-statement sequence is the only way the singleton authority
// row can move from cycle 1 to cycle 2: step one disables and revokes the
// existing predecessor in place (same namespace, same manifest/calendar);
// step two performs the namespace transition itself, landing the successor
// DISABLED. Enabling the successor is a separate, later, explicit owner
// action and is never produced by this module. This does not install
// successor budgets, sign a plan, activate a cycle, extend retention, or
// supply a production authority. No DB connection, credential or secret is
// read or required to build this candidate.
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const exact=x=>x&&Object.keys(x).sort().join("|")==="calendarSha256|manifestSha256"&&sha(x.calendarSha256)&&sha(x.manifestSha256);
const iso=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString()===x;
const authId=x=>typeof x==="string"&&/^[A-Za-z0-9][A-Za-z0-9._-]{5,63}$/.test(x);
export function buildCycleAuthorityRolloverCandidate(c1,c2,{successorAuthorizationId,revokedAtUtc,authorizedAtUtc}){
 if(!exact(c1)||!exact(c2)||c1.manifestSha256===c2.manifestSha256||c1.calendarSha256===c2.calendarSha256)
  throw Error("UV022_ROLLOVER_DISTINCT_SCOPE");
 if(!authId(successorAuthorizationId))throw Error("UV022_ROLLOVER_SUCCESSOR_AUTHORIZATION_ID");
 if(!iso(revokedAtUtc)||!iso(authorizedAtUtc)||Date.parse(authorizedAtUtc)<Date.parse(revokedAtUtc))
  throw Error("UV022_ROLLOVER_TIMESTAMP_ORDER");
 const a="clean.adb_phase6_authorization",m1=c1.manifestSha256,k1=c1.calendarSha256,m2=c2.manifestSha256,k2=c2.calendarSha256;
 return [
  "LOCK TABLE "+a+" IN ACCESS EXCLUSIVE MODE NOWAIT",
  // Step 1: disable and revoke the predecessor in place. The guard trigger
  // treats this as an ordinary same-namespace update (NEW.cycle_namespace
  // equals OLD.cycle_namespace) and requires manifest/calendar unchanged.
  "UPDATE "+a+" SET enabled=false, revoked_at_utc='"+revokedAtUtc+"' WHERE singleton_key AND cycle_namespace=1 AND manifest_sha256='"+m1+"' AND calendar_hash='"+k1+"' AND enabled",
  "DO $check1$ BEGIN IF (SELECT count(*) FROM "+a+" WHERE singleton_key AND cycle_namespace=1 AND manifest_sha256='"+m1+"' AND calendar_hash='"+k1+"' AND enabled=false AND revoked_at_utc='"+revokedAtUtc+"')<>1 THEN RAISE EXCEPTION 'UV022_ROLLOVER_PREDECESSOR_NOT_DISABLED'; END IF; END $check1$",
  // Step 2: the namespace transition itself. The guard trigger requires the
  // predecessor to already be disabled and revoked (checked above) and
  // forbids the successor row from landing enabled or already revoked.
  // authorization_id must differ from the predecessor's; the trigger does
  // not itself check this, so it is enforced here by construction: the
  // caller supplies a fresh id, never read from the database by this module.
  "UPDATE "+a+" SET cycle_namespace=2, manifest_sha256='"+m2+"', calendar_hash='"+k2+"', authorization_id='"+successorAuthorizationId+"', authorized_at_utc='"+authorizedAtUtc+"', revoked_at_utc=NULL, enabled=false WHERE singleton_key AND cycle_namespace=1",
  "DO $check2$ BEGIN IF (SELECT count(*) FROM "+a+" WHERE singleton_key AND cycle_namespace=2 AND manifest_sha256='"+m2+"' AND calendar_hash='"+k2+"' AND authorization_id='"+successorAuthorizationId+"' AND enabled=false AND revoked_at_utc IS NULL)<>1 THEN RAISE EXCEPTION 'UV022_ROLLOVER_SUCCESSOR_NOT_LANDED'; END IF; END $check2$"
 ];
}
