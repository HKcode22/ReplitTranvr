// G11/G16 owner-only candidate SQL. No activation, signing, database
// connection or approval. All successor fields must be supplied by the
// independently reviewed successor stage; never inherit predecessor settings.
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const exact=(x,keys)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).sort().join("|")===keys.slice().sort().join("|");
const scope=x=>exact(x,["calendarSha256","manifestSha256"])&&sha(x.calendarSha256)&&sha(x.manifestSha256);
const iso=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString()===x;
const authId=x=>typeof x==="string"&&/^[A-Za-z0-9][A-Za-z0-9._-]{5,63}$/.test(x);
const code=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
const day=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&iso(x+"T00:00:00.000Z");
const between=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const limits=Object.freeze({
 alert_cap_per_parent_day:[1900,1900],unsettled_burst_margin_credits:[0,1899],protected_alert_floor:[1000,57900],
 start_admission_tolerance_seconds:[0,2147483647],phase6_alert_spend_ceiling:[1,57900],daily_soft_stop_margin_credits:[0,1899],
 production_reconcile_tolerance_credits:[0,2147483647],safety_watchdog_poll_ms:[250,60000],
 settlement_initial_wait_seconds:[0,2147483647],settlement_poll_interval_seconds:[1,2147483647],
 settlement_stable_read_count:[3,2147483647],settlement_timeout_seconds:[1,2147483647]
});
const fields=["config_hash","code_sha","schema_version","phase6_start_date","predecessor_evidence_ids",...Object.keys(limits)];
export {limits as successorLimits, fields as successorFields};
const need=(x,c)=>{if(!x)throw Error("UV022_ROLLOVER_"+c)};
export function buildCycleAuthorityRolloverCandidate(c1,c2,{successorAuthorizationId,revokedAtUtc,authorizedAtUtc,predecessor,successor,predecessorServiceEndUtc,ownerAbandonmentDeclaredAtUtc}={}){
 need(scope(c1)&&scope(c2)&&c1.manifestSha256!==c2.manifestSha256&&c1.calendarSha256!==c2.calendarSha256,"DISTINCT_SCOPE");
 need(authId(successorAuthorizationId),"SUCCESSOR_AUTHORIZATION_ID");
 need(iso(revokedAtUtc)&&iso(authorizedAtUtc)&&Date.parse(authorizedAtUtc)>=Date.parse(revokedAtUtc),"TIMESTAMP_ORDER");
 need(exact(predecessor,["authorizationId","configSha256","codeSha40"])&&authId(predecessor.authorizationId)&&predecessor.authorizationId!==successorAuthorizationId&&sha(predecessor.configSha256)&&code(predecessor.codeSha40),"PREDECESSOR_IDENTITY");
 need(exact(successor,fields)&&sha(successor.config_hash)&&code(successor.code_sha)&&successor.schema_version==="v39"&&day(successor.phase6_start_date)&&Date.parse(successor.phase6_start_date+"T00:00:00.000Z")>Date.parse(authorizedAtUtc)&&Array.isArray(successor.predecessor_evidence_ids)&&successor.predecessor_evidence_ids.length>=1&&successor.predecessor_evidence_ids.length<=128&&successor.predecessor_evidence_ids.every(x=>typeof x==="string"&&/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(x))&&new Set(successor.predecessor_evidence_ids).size===successor.predecessor_evidence_ids.length&&Object.entries(limits).every(([k,[lo,hi]])=>between(successor[k],lo,hi))&&successor.daily_soft_stop_margin_credits>=successor.unsettled_burst_margin_credits&&successor.settlement_timeout_seconds>=successor.settlement_initial_wait_seconds+successor.settlement_poll_interval_seconds*(successor.settlement_stable_read_count-1),"EXACT_SUCCESSOR_FIELDS");
 // S282: the predecessor-ended rule is enforced HERE, at the transition, not on the signed package.
 // The successor may never start before the predecessor's last service end; switching earlier than that
 // end needs the owner's explicit dated abandonment. The database clock decides, not the caller.
 need(iso(predecessorServiceEndUtc)&&Date.parse(successor.phase6_start_date+"T00:00:00.000Z")>=Date.parse(predecessorServiceEndUtc),"SUCCESSOR_OVERLAPS_PREDECESSOR");
 const abandoned=ownerAbandonmentDeclaredAtUtc!==undefined;
 need(!abandoned||(iso(ownerAbandonmentDeclaredAtUtc)&&Date.parse(ownerAbandonmentDeclaredAtUtc)<=Date.parse(revokedAtUtc)),"ABANDONMENT_DECLARATION");
 const tailGuard=abandoned?[]:["DO $tail$ BEGIN IF clock_timestamp()<'"+predecessorServiceEndUtc+"'::timestamptz THEN RAISE EXCEPTION 'UV022_ROLLOVER_PREDECESSOR_SERVICE_NOT_ENDED'; END IF; END $tail$"];
 const a="clean.adb_phase6_authorization",m1=c1.manifestSha256,k1=c1.calendarSha256,m2=c2.manifestSha256,k2=c2.calendarSha256;
 const prior="singleton_key AND cycle_namespace=1 AND manifest_sha256='"+m1+"' AND calendar_hash='"+k1+"' AND authorization_id='"+predecessor.authorizationId+"' AND config_hash='"+predecessor.configSha256+"' AND code_sha='"+predecessor.codeSha40+"'";
 const val=(k,v)=>k==="predecessor_evidence_ids"?"'"+JSON.stringify(v)+"'::jsonb":typeof v==="number"?String(v):"'"+v+"'";
 const assignments=fields.map(k=>k+"="+val(k,successor[k])).join(", ");
 const matches=fields.map(k=>k+" IS NOT DISTINCT FROM "+val(k,successor[k])).join(" AND ");
 return [
  // Explicit existing table owner, not postgres superuser, application actor,
  // or role impersonation. Must run inside a caller-owned transaction.
  "DO $owner$ BEGIN IF current_user<>session_user OR current_database()<>'neondb' OR pg_is_in_recovery() OR current_setting('transaction_read_only')<>'off' OR NOT EXISTS(SELECT 1 FROM pg_class c JOIN pg_roles r ON r.oid=c.relowner WHERE c.oid='clean.adb_phase6_authorization'::regclass AND r.rolname=current_user AND NOT r.rolsuper) THEN RAISE EXCEPTION 'UV022_ROLLOVER_EXISTING_NON_SUPERUSER_OWNER_REQUIRED'; END IF; END $owner$",
  "LOCK TABLE "+a+" IN ACCESS EXCLUSIVE MODE NOWAIT",
  ...tailGuard,
  "UPDATE "+a+" SET enabled=false, revoked_at_utc='"+revokedAtUtc+"' WHERE "+prior+" AND enabled AND revoked_at_utc IS NULL AND authorized_at_utc<='"+revokedAtUtc+"' AND '"+revokedAtUtc+"'::timestamptz<=clock_timestamp()",
  "DO $check1$ BEGIN IF (SELECT count(*) FROM "+a+" WHERE "+prior+" AND enabled=false AND revoked_at_utc='"+revokedAtUtc+"' AND authorized_at_utc<=revoked_at_utc AND revoked_at_utc<=clock_timestamp())<>1 THEN RAISE EXCEPTION 'UV022_ROLLOVER_PREDECESSOR_NOT_DISABLED'; END IF; END $check1$",
  "UPDATE "+a+" SET cycle_namespace=2, manifest_sha256='"+m2+"', calendar_hash='"+k2+"', authorization_id='"+successorAuthorizationId+"', authorized_at_utc='"+authorizedAtUtc+"', revoked_at_utc=NULL, enabled=false, "+assignments+" WHERE "+prior+" AND enabled=false AND revoked_at_utc='"+revokedAtUtc+"'",
  "DO $check2$ BEGIN IF (SELECT count(*) FROM "+a+" WHERE singleton_key AND cycle_namespace=2 AND manifest_sha256='"+m2+"' AND calendar_hash='"+k2+"' AND authorization_id='"+successorAuthorizationId+"' AND enabled=false AND revoked_at_utc IS NULL AND authorized_at_utc='"+authorizedAtUtc+"' AND "+matches+")<>1 THEN RAISE EXCEPTION 'UV022_ROLLOVER_SUCCESSOR_NOT_LANDED'; END IF; END $check2$"
 ];
}
