// S040/F015: independently scoped Phase 7 expiry under the existing owner.
// Reuse installed V0116/Phase7 due-only SQL; no source table, new scheduler,
// grant, expiry extension, per-row identifiers, or mutation retry.
import {performance} from "node:perf_hooks";
import {productionActors} from "./roles.mjs";
const roles=Object.freeze({read:productionActors.RESEARCH_EXPIRY_READER.login,write:productionActors.RESEARCH_EXPIRY_WRITER.login});
const statusFns=["phase7_private.pre_link_expiry_status_v39()","phase7_private.research_expiry_status_v39()"];
const sweepFns=["phase7_private.sweep_due_pre_links_v39(integer)","phase7_private.sweep_due_research_outputs_v39(integer)"];
const need=(v,s)=>{if(!v)throw Error("HOLD_P7_EXPIRY_"+s)};
const count=x=>Number.isSafeInteger(x)&&x>=0;
const one=q=>{need(q?.rowCount===1&&q.rows?.length===1,"EXACT_ROW");return q.rows[0]};
const due=x=>{const n=x.dueLinks+x.dueBundles+x.dueFragments;need(count(n),"TOTAL_DUE_COUNT");return n};
// Installed status functions count records at or beyond their actual expiry.
// Preserve the pre-cleanup census in the shared worker receipt even after a
// successful sweep. A cleared backlog is not evidence of timely deletion.
const deadlineEvidence=(before,after)=>({initialHardOverdue:due(before),hardOverdue:due(after),deadlineEvidenceHold:due(before)>0||due(after)>0});
const clock=x=>{const n=typeof x==="string"?Date.parse(x):NaN;need(Number.isFinite(n),"CLOCK");return n};
async function actor(c,read){
 const role=read?roles.read:roles.write;
 const x=one(await c.query("SELECT current_user actor,session_user login,current_database() db,current_setting('server_version_num')::int ver,current_setting('transaction_read_only') ro,pg_is_in_recovery() replica,r.rolcanlogin,r.rolinherit,r.rolsuper,r.rolcreatedb,r.rolcreaterole,r.rolbypassrls,r.rolreplication,EXISTS(SELECT 1 FROM pg_auth_members m WHERE m.member=r.oid) member,has_schema_privilege(r.oid,'phase7_private','USAGE') can_use,has_schema_privilege(r.oid,'phase7_private','CREATE') can_create,(SELECT count(*)<>4 OR coalesce(bool_or(has_any_column_privilege(r.oid,c.oid,'SELECT,INSERT,UPDATE,REFERENCES') OR has_table_privilege(r.oid,c.oid,'DELETE,TRUNCATE,TRIGGER')),true) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='phase7_private' AND c.relkind='r') direct FROM pg_roles r WHERE r.rolname=current_user"));
 need(x.actor===role&&x.login===role&&x.db==="neondb"&&x.ver>=160000&&x.ver<170000&&x.ro===(read?"on":"off")&&x.rolcanlogin===true&&x.can_use===true&&["replica","rolinherit","rolsuper","rolcreatedb","rolcreaterole","rolbypassrls","rolreplication","member","can_create","direct"].every(k=>x[k]===false),"DISTINCT_RESTRICTED_ACTOR");
 // One catalog round trip, not four redundant checks. The exact existing
 // function allowlist stays unchanged and both public and opposite-role
 // authority are refused.
 const q=await c.query("SELECT x.sig,has_function_privilege(current_user,p.oid,'EXECUTE') ok,EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE') public_execute,p.prosecdef definer FROM unnest($1::text[]) x(sig) JOIN pg_proc p ON p.oid=to_regprocedure(x.sig)",[[...statusFns,...sweepFns]]);
 need(q.rowCount===4&&q.rows?.length===4&&new Set(q.rows.map(v=>v.sig)).size===4&&[...statusFns,...sweepFns].every(sig=>q.rows.some(v=>v.sig===sig&&v.ok===(read?statusFns:sweepFns).includes(sig)&&v.public_execute===false&&v.definer===true)),"FUNCTION_PRIVILEGE");
}
async function transaction(pool,read,work){
 const c=await pool.connect();let begun=false,terminalAttempted=false;
 try{
  begun=true;await c.query(read?"BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY":"BEGIN READ WRITE");
  await c.query("SET LOCAL statement_timeout='15000ms'; SET LOCAL lock_timeout='1500ms'");
  await actor(c,read);
  const v=await work(c);
  // Both terminal acknowledgements are irreversible ownership boundaries
  // for this connection. If even a read-only ROLLBACK ACK is lost, quarantine
  // the session: no second command may be sent on an uncertain terminal.
  terminalAttempted=true;
  await c.query(v.commit===true?"COMMIT":"ROLLBACK");
  return v.value;
 }finally{
  // Only a failed BEGIN/work operation can receive one cleanup attempt.
  // A lost terminal ACK must destroy the connection without any retry.
  try{if(begun&&!terminalAttempted)await c.query("ROLLBACK")}finally{c.release(true)}
 }
}
export async function readP7ExpiryStatus(reader){
 return transaction(reader,true,async c=>{
  const r=one(await c.query("SELECT phase7_private.pre_link_expiry_status_v39() links,phase7_private.research_expiry_status_v39() research")),l=r.links,s=r.research;
  need(l?.schema==="v39.phase7.pre-link-expiry-status.v1"&&s?.schema==="v39.phase7.research-expiry-status.v1"&&[l.liveLinks,l.dueLinks,l.dueNextHour,s.dueBundles,s.dueFragments,s.dueLinks,s.liveLinksOnDueFragments].every(count)&&l.providerCalls===0&&l.databaseWrites===0&&l.phase6PaidGo===false&&s.providerCalls===0&&s.databaseWrites===0&&s.phase6PaidGo===false,"AGGREGATE_STATUS");
  const at=clock(s.observedAtUtc),linksAt=clock(l.observedAtUtc);
  need(Math.abs(at-linksAt)<=15000,"STATUS_CLOCK_DRIFT");
  return {value:{observedAtUtc:new Date(Math.max(at,linksAt)).toISOString(),liveLinks:l.liveLinks,dueLinks:Math.max(l.dueLinks,s.dueLinks),dueNextHour:l.dueNextHour,dueBundles:s.dueBundles,dueFragments:s.dueFragments,liveLinksOnDueFragments:s.liveLinksOnDueFragments}};
 });
}
async function sweep(writer,limit,signal,{linksDue,researchDue,preferLinks}){
 return transaction(writer,false,async c=>{
  need(!signal.aborted,"STOPPED_BEFORE_SWEEP");
  // The two existing SQL functions share ONE total deletion budget. Giving
  // both the full limit can exceed it and roll back every busy cleanup wake.
  // Divide live mixed backlogs fairly; rotate the single-slot case.
  const linkLimit=!linksDue?0:!researchDue?limit:limit===1?(preferLinks?1:0):Math.max(1,Math.floor(limit/2));
  const researchLimit=researchDue?limit-linkLimit:0;
  const l=linkLimit?one(await c.query("SELECT phase7_private.sweep_due_pre_links_v39($1::integer) n",[linkLimit])).n:0;
  need(count(l)&&l<=linkLimit,"BOUNDED_LINK_SWEEP");
  const out=researchLimit?one(await c.query("SELECT * FROM phase7_private.sweep_due_research_outputs_v39($1::integer)",[researchLimit])):{bundle_rows:0,fragment_rows:0};
  need(count(out.bundle_rows)&&count(out.fragment_rows)&&out.bundle_rows+out.fragment_rows<=researchLimit&&l+out.bundle_rows+out.fragment_rows<=limit,"BOUNDED_SWEEP_COUNTS");
  // Once the transaction started, finish its atomic due-only operation.
  // The caller must read it back even when shutdown is requested.
  return {commit:true,value:{links:l,bundles:out.bundle_rows,fragments:out.fragment_rows}};
 });
}
// G16: the 180s maxDurationMs default is the hard stop already enforced by
// the batch loop below. P7_EXPIRY_SOFT_BUDGET_MS is a separate, lower, non-enforcing
// mark: it does not change control flow or stop any work early. It exists
// only so a caller (or a native CI assertion) can see, from real measured
// elapsedMs, whether a wake is trending toward the hard cutoff under actual
// PostgreSQL load, before it ever gets there.
export const P7_EXPIRY_SOFT_BUDGET_MS=150000;
export async function runP7ExpiryOnce(reader,writer,mode,{signal=new AbortController().signal,limit=1000,maxBatches=8,maxDurationMs=180000}={}){
 need(typeof reader?.connect==="function"&&["VERIFY_ONLY","APPLY_DUE_ONLY"].includes(mode)&&(mode==="VERIFY_ONLY"?writer===undefined:typeof writer?.connect==="function"&&writer!==reader)&&typeof signal?.aborted==="boolean"&&Number.isSafeInteger(limit)&&limit>=1&&limit<=1000&&Number.isSafeInteger(maxBatches)&&maxBatches>=1&&maxBatches<=8&&Number.isSafeInteger(maxDurationMs)&&maxDurationMs>=1&&maxDurationMs<=180000,"MODE_OR_BOUNDS");
 need(!signal.aborted,"STOPPED_BEFORE_WORK");
 const started=performance.now();
 if(mode==="APPLY_DUE_ONLY")await transaction(writer,false,async()=>({value:undefined}));
 const before=await readP7ExpiryStatus(reader);
 if(mode==="VERIFY_ONLY"){const elapsedMs=Math.round(performance.now()-started);return {status:"P7_EXPIRY_VERIFY_ONLY_NO_GO",before,after:before,...deadlineEvidence(before,before),deletedLinks:0,deletedBundles:0,deletedFragments:0,providerCalls:0,phase6PaidGo:false,elapsedMs,softBudgetExceeded:elapsedMs>P7_EXPIRY_SOFT_BUDGET_MS};}
 let after=before,deletedLinks=0,deletedBundles=0,deletedFragments=0,stalledCensusWakes=0;
 for(let i=0;i<maxBatches&&!signal.aborted&&performance.now()-started<maxDurationMs&&due(after)>0;i++){
  need(after.liveLinksOnDueFragments===0,"UNEXPECTED_LIVE_LINK");
  const q=await sweep(writer,limit,signal,{linksDue:after.dueLinks>0,
   researchDue:after.dueBundles+after.dueFragments>0,preferLinks:i%2===0});
  // No second sweep unless the independent aggregate reader completed.
  // An unknown commit/readback throws; the existing owner reports HOLD.
  const next=await readP7ExpiryStatus(reader);
  need(clock(next.observedAtUtc)>=clock(after.observedAtUtc),"READBACK_CLOCK_REGRESSION");
  // The writer's row-count claim is not independent physical deletion
  // evidence. Each claimed removal must be supported by a decrease in the
  // corresponding already-due census, not merely by a later empty report.
  // Concurrent expiry workers may decrease the census further. New overdue
  // arrivals can conceal a legitimate delete; hold as unverified rather than
  // misreport a proven count or perform another irreversible sweep.
  need(after.dueLinks-next.dueLinks>=q.links&&
   after.dueBundles-next.dueBundles>=q.bundles&&
   after.dueFragments-next.dueFragments>=q.fragments,
   "READBACK_DELETION_COUNT_UNVERIFIED");
  // A finite wake must not repeatedly spend database transactions on
  // unchanged due inventory. Give the opposite category its turn when a
  // single-slot mixed sweep makes no progress; two consecutive identical,
  // zero-delete censuses hold the remaining backlog for the next owner wake.
  // No due SQL is retried inside an uncertain or stalled transaction.
  const stalled=q.links+q.bundles+q.fragments===0&&
   next.dueLinks===after.dueLinks&&next.dueBundles===after.dueBundles&&
   next.dueFragments===after.dueFragments;
  stalledCensusWakes=stalled?stalledCensusWakes+1:0;
  deletedLinks+=q.links;deletedBundles+=q.bundles;deletedFragments+=q.fragments;after=next;
  if(stalledCensusWakes>=2)break;
 }
 const elapsedMs=Math.round(performance.now()-started);
 return {status:due(after)===0?"P7_EXPIRY_DUE_ONLY_INDEPENDENT_READBACK":"P7_EXPIRY_BACKLOG_HOLD",before,after,...deadlineEvidence(before,after),deletedLinks,deletedBundles,deletedFragments,writerActorVerified:true,providerCalls:0,phase6PaidGo:false,elapsedMs,softBudgetExceeded:elapsedMs>P7_EXPIRY_SOFT_BUDGET_MS};
}
