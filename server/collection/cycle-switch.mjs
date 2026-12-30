// Switches the staged cycle on or off. Nothing draws or collects while it is
// off. On needs the exact staged values, the owner's signature over that
// calendar, nothing left open, and the installed physical-request guard.
// Off is always allowed: it is the stop.
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {verifyCalendarSignature} from "./cycle2-calendar-signature.mjs";
import {STANDING_SCHEMA,evaluateSuccessorAdmission} from "./standing-authorization.mjs";

const need=(v,c)=>{if(!v)throw Error("UV022_CYCLE_SWITCH_"+c)};
// The reviewed guard SQL, byte for byte as installed from main.
const GUARD_SQL=new URL("../../migrations/staged/V0104__phase5_physical_rest_live_authority_retention_guard_v39.sql",import.meta.url);
const GUARD_BLOB="578c76e025bf761f61803e3d70af40ae4a8136e8";
// Day 1's earliest request is at T-24h; later than this it can no longer be prepared.
export const LATEST_SWITCH_ON_BEFORE_DAY1_MS=(24*60+50)*60000;

/** The owner's signature, given as the signer's output JSON or that JSON in base64.
 * A later cycle built by rule may instead be covered by the owner's one standing
 * approval; `standing` holds that cycle's facts and is absent for Cycle 2. */
export function verifyCalendarApproval(text,input,signerFingerprintSha256,standing,now=Date.now()){
 need(typeof text==="string"&&text.trim().length>0&&text.length<=8000,"SIGNATURE_MISSING");
 let wire;
 try{
  const raw=text.trim().startsWith("{")?text:Buffer.from(text.trim(),"base64").toString("utf8");
  const parsed=JSON.parse(raw);wire=parsed.wire??parsed;
 }catch{need(false,"SIGNATURE_UNREADABLE")}
 if(wire.body?.schema===STANDING_SCHEMA){
  need(standing,"A_STANDING_APPROVAL_DOES_NOT_COVER_THIS_CYCLE");
  const auth={body:wire.body,signerPublicKeyPem:wire.signerPublicKeyPem,signatureBase64:wire.signatureBase64};
  const out=evaluateSuccessorAdmission({...standing,auth,now});
  need(/^[a-f0-9]{64}$/.test(signerFingerprintSha256??"")&&out.signerFingerprintSha256===signerFingerprintSha256,"SIGNER_IS_NOT_THE_CONFIGURED_ONE");
  need(out.admit,"STANDING_APPROVAL_REFUSED_"+out.reasons.join("_AND_"));
  return out;
 }
 need(wire.calendarDraftSha256===input.calendarSha256&&wire.manifestSha256===input.manifestSha256,"SIGNATURE_IS_FOR_ANOTHER_CALENDAR");
 const out=verifyCalendarSignature({calendarDraftSha256:input.calendarSha256,manifestSha256:input.manifestSha256,
  signerPublicKeyPem:wire.signerPublicKeyPem,signatureBase64:wire.signatureBase64});
 need(/^[a-f0-9]{64}$/.test(signerFingerprintSha256??"")&&out.signerFingerprintSha256===signerFingerprintSha256,"SIGNER_IS_NOT_THE_CONFIGURED_ONE");
 return out;
}

// The same checks as main's enable step, none dropped.
export async function requirePhysicalRestGuard(c){
 const sql=readFileSync(GUARD_SQL);
 need(createHash("sha1").update("blob "+sql.length+"\0").update(sql).digest("hex")===GUARD_BLOB,"GUARD_SQL_CHANGED");
 const body=sql.toString("utf8").match(/AS \$guard\$([\s\S]*?)\$guard\$;/)?.[1];
 const f=(await c.query("SELECT p.oid::text oid,p.prosrc body,p.pronargs::int nargs,p.prosecdef definer,p.provolatile vol,p.prokind kind,"+
  "p.proconfig config,l.lanname lang,p.prorettype='trigger'::regtype returns_trigger,pg_get_userbyid(p.proowner)=current_user owner_matches,"+
  "current_setting('session_replication_role')='origin' origin,NOT EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a "+
  "WHERE a.grantee<>p.proowner OR a.privilege_type<>'EXECUTE') owner_only FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace "+
  "JOIN pg_language l ON l.oid=p.prolang WHERE n.nspname='clean' AND p.proname='phase5_physical_rest_live_guard_v39'")).rows;
 const q=f[0];
 need(body&&f.length===1&&q.body===body&&q.nargs===0&&q.definer===true&&q.vol==="v"&&q.kind==="f"&&q.lang==="plpgsql"&&
  q.returns_trigger===true&&q.owner_matches===true&&q.owner_only===true&&q.origin===true&&q.config?.length===1&&
  String(q.config[0]).replace(/\s/g,"")==="search_path=pg_catalog,pg_temp","GUARD_FUNCTION_MISSING_OR_CHANGED");
 const names={a00_phase5_fids_physical_rest_live_guard_v39:"phase5_fids_physical_attempt_v39",
  a00_phase5_other_physical_rest_live_guard_v39:"phase5_other_rest_physical_reservation_v39"};
 const triggers=(await c.query("SELECT t.tgname name,n.nspname schema,c.relname tbl,pg_get_userbyid(c.relowner)=current_user owner_matches,"+
  "t.tgfoid::text fn,t.tgenabled enabled,t.tgtype::int type,t.tgnargs::int nargs,t.tgqual IS NULL no_when,t.tgattr::text attrs,"+
  "t.tgconstraint=0 no_constraint,t.tgdeferrable deferred,t.tginitdeferred initdeferred,t.tgoldtable oldtable,t.tgnewtable newtable "+
  "FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace "+
  "WHERE NOT t.tgisinternal AND (t.tgfoid=$1::oid OR (n.nspname='clean' AND t.tgname=ANY($2::text[])))",[q.oid,Object.keys(names)])).rows;
 need(triggers.length===2&&Object.entries(names).every(([name,tbl])=>triggers.some(x=>x.name===name&&x.schema==="clean"&&x.tbl===tbl&&
  x.owner_matches===true&&x.fn===q.oid&&x.enabled==="O"&&x.type===7&&x.nargs===0&&x.no_when===true&&x.attrs===""&&x.no_constraint===true&&
  x.deferred===false&&x.initdeferred===false&&x.oldtable===null&&x.newtable===null)),"GUARD_TRIGGER_MISSING_OR_CHANGED");
}

async function transaction(pool,fn,{exclusive=true}={}){
 const c=await pool.connect();let done=false,committing=false;
 try{
  await c.query("BEGIN");
  await c.query("SET LOCAL statement_timeout='20000ms'");
  await c.query("SET LOCAL lock_timeout='3000ms'");
  if(exclusive){
   const lock=(await c.query("SELECT pg_try_advisory_xact_lock(hashtext('v39-phase6-provider-mutation')::bigint) ok")).rows[0];
   need(lock?.ok===true,"ANOTHER_OWNER_STEP_IS_RUNNING");
  }
  const out=await fn(c);
  committing=true;await c.query("COMMIT");done=true;
  return out;
 }catch(e){
  if(committing&&!done)throw Error("UV022_CYCLE_SWITCH_COMMIT_UNKNOWN_READ_BACK_BEFORE_RETRY");
  throw e;
 }finally{
  if(!done&&!committing)await c.query("ROLLBACK").catch(()=>{});
  c.release(!done);
 }
}
const record=(c,authorizationId,value)=>c.query("INSERT INTO clean.adb_collection_meta(key,value) VALUES($1,$2)",
 ["uv022_cycle_switch:"+authorizationId+":"+value.atUtc+":"+value.action,JSON.stringify(value)]);
const dbNow=async c=>new Date((await c.query("SELECT clock_timestamp() t")).rows[0].t);

// Finished rows of earlier cycles stay; only open work blocks.
async function openWork(c){
 const counts=(await c.query("SELECT (SELECT count(*)::int FROM clean.adb_incident_stop WHERE NOT resolved) incidents,"+
  "(SELECT count(*)::int FROM clean.adb_probe_budget_day WHERE state='OPEN') open_budget_days,"+
  "(SELECT count(*)::int FROM clean.adb_collection_batches WHERE status='ACTIVE') active_batches,"+
  "(SELECT count(*)::int FROM clean.adb_collection_subs WHERE ended_at IS NULL) open_subscriptions")).rows[0];
 return Object.keys(counts).filter(k=>counts[k]!==0);
}
const exactValues=input=>[input.phase6AuthorizationId,input.manifestSha256,input.calendarSha256,input.configSha256,input.codeSha40];
const EXACT="authorization_id=$1 AND manifest_sha256=$2 AND calendar_hash=$3 AND config_hash=$4 AND code_sha=$5";
const switchDeadline=input=>new Date(Date.parse(input.calendarDays[0].startUtc)-LATEST_SWITCH_ON_BEFORE_DAY1_MS);
// A cycle already switched on once may be switched on again after a stop: the
// Day 1 deadline is about preparing Day 1, which is past. Never after the last window.
const wasOn=async(c,authorizationId)=>(await c.query("SELECT 1 FROM clean.adb_collection_meta WHERE key LIKE $1 LIMIT 1",
 ["uv022_cycle_switch:"+authorizationId+":%:ON"])).rowCount>0;
const lastStartMs=input=>Math.max(...input.calendarDays.map(d=>Date.parse(d.startUtc)));
const inTimeToSwitchOn=(input,now,resume)=>resume?now.getTime()<lastStartMs(input):switchDeadline(input).getTime()>now.getTime();
// The independent comparison proves a stage nothing has collected from, so it
// cannot pass after the first draw. A cycle that was on before is instead held
// to the same authorization row (the update below) and the same calendar days.
const sameCalendar=async(c,input)=>{
 const r=(await c.query("SELECT count(*)::int n,count(*) FILTER (WHERE calendar_hash=$1)::int mine FROM clean.adb_phase6_calendar_day",[input.calendarSha256])).rows[0];
 need(r&&r.n===input.calendarDays.length&&r.mine===r.n,"CALENDAR_DAYS_CHANGED_WHILE_OFF");
};
const outcome=async fn=>{try{await fn();return "OK"}catch(e){return /^[A-Z0-9_]+$/.test(e?.message??"")?e.message:"UNREADABLE"}};

/** Everything switching on checks, reported without writing anything. */
export async function inspectSwitchOn(pool,{input,readback,checkGuard=requirePhysicalRestGuard}){
 const c=await pool.connect();
 let found;
 try{
  await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await c.query("SET LOCAL statement_timeout='20000ms'");
  const open=await openWork(c);
  const row=(await c.query("SELECT enabled,revoked_at_utc IS NOT NULL revoked,("+EXACT+") exact FROM clean.adb_phase6_authorization WHERE singleton_key=true",exactValues(input))).rows[0];
  const stagedRow=!row?"NOTHING_STAGED":!row.exact?"ANOTHER_PACKAGE_IS_STAGED":row.revoked?"REVOKED":row.enabled?"ALREADY_ON":"STAGED_AND_OFF";
  const now=await dbNow(c);
  found={stagedRow,openWork:open,now,resume:await wasOn(c,input.phase6AuthorizationId),guard:await outcome(()=>checkGuard(c))};
  await c.query("ROLLBACK");
 }finally{
  await c.query("ROLLBACK").catch(()=>{});
  c.release();
 }
 const compare=async()=>{
  if(!found.resume)return readback();
  const again=await pool.connect();
  try{await sameCalendar(again,input)}finally{again.release()}
 };
 const independentReadback=found.stagedRow==="STAGED_AND_OFF"?await outcome(compare):"SKIPPED";
 const inTime=inTimeToSwitchOn(input,found.now,found.resume);
 const ready=found.stagedRow==="STAGED_AND_OFF"&&!found.openWork.length&&found.guard==="OK"&&independentReadback==="OK"&&inTime;
 return {status:"SWITCH_ON_CHECK_NOTHING_WRITTEN",readyExceptSignature:ready,stagedRow:found.stagedRow,openWork:found.openWork,
  guard:found.guard,independentReadback,switchOnBeforeUtc:switchDeadline(input).toISOString(),providerCalls:0};
}

/** readback() is the independent comparison; it must see the stage still off. */
export async function switchCycleOn(pool,{input,stageSha256,signature,signerFingerprintSha256,releaseCodeSha40,readback,standing,checkGuard=requirePhysicalRestGuard}){
 const approval=verifyCalendarApproval(signature,input,signerFingerprintSha256,standing);
 return transaction(pool,async c=>{
  await c.query("LOCK TABLE clean.adb_phase6_authorization,clean.adb_phase6_calendar_day,clean.adb_collection_batches,"+
   "clean.adb_collection_subs,clean.adb_collection_meta,clean.adb_incident_stop,clean.adb_probe_budget_day IN SHARE ROW EXCLUSIVE MODE");
  const open=await openWork(c);
  need(!open.length,"OPEN_WORK_"+open.join("_AND_").toUpperCase());
  const now=await dbNow(c);
  const resume=await wasOn(c,input.phase6AuthorizationId);
  need(inTimeToSwitchOn(input,now,resume),resume?"THE_CYCLE_HAS_NO_WINDOW_LEFT":"TOO_LATE_FOR_DAY_1");
  await checkGuard(c);
  if(resume)await sameCalendar(c,input);else await readback();
  const changed=await c.query("UPDATE clean.adb_phase6_authorization SET enabled=true WHERE singleton_key=true AND enabled=false "+
   "AND revoked_at_utc IS NULL AND "+EXACT,exactValues(input));
  need(changed.rowCount===1,"STAGED_ROW_IS_NOT_THE_EXPECTED_DISABLED_ONE");
  await record(c,input.phase6AuthorizationId,{action:"ON",atUtc:now.toISOString(),stageSha256,resume,
   signerFingerprintSha256:approval.signerFingerprintSha256,stagedCodeSha40:input.codeSha40,releaseCodeSha40});
  return {status:"CYCLE_SWITCHED_ON",authorizationId:input.phase6AuthorizationId,providerCalls:0};
 });
}

// The stop needs no package, settings or signature: it switches off whatever is on.
export async function switchCycleOff(pool){
 return transaction(pool,async c=>{
  const row=(await c.query("UPDATE clean.adb_phase6_authorization SET enabled=false WHERE singleton_key=true AND enabled=true RETURNING authorization_id")).rows[0];
  if(!row)return {status:"NO_CYCLE_WAS_ON",providerCalls:0};
  await record(c,row.authorization_id,{action:"OFF",atUtc:(await dbNow(c)).toISOString()});
  return {status:"CYCLE_SWITCHED_OFF",authorizationId:row.authorization_id,providerCalls:0};
 },{exclusive:false});
}
