/** Content-free durable hosted Day8 custody, NOT a paid coordinator.
 * Stable original operation keys and GitHub IDs only. The caller must still
 * authenticate the actual private signed input and original child history.
 * Never substitute this for the owner's full private intent-byte receipt.
 */
import {readFileSync} from "node:fs";
import {readP6DayEpochRestrictedReaderClock,readP6DayEpochRestrictedPublisherClock} from "../server/lib/disruption/phase6DayEpochSignedIndexOnce_v39.mjs";
export const DAY8_OPERATION_CUSTODY_PATH="migrations/staged/V0119__phase5b_day8_hosted_operation_custody_v39.sql";
export const DAY8_OPERATION_KEYS=Object.freeze(["SOURCE:T-24h","SOURCE:T-6h","SOURCE:T-90m","PUBLISH:HUB","PUBLISH:MID_A","PUBLISH:MID_B","PUBLISH:REGIONAL","POST:HUB","POST:MID_A","POST:MID_B","POST:REGIONAL"]);
export const DAY8_CUSTODY_APPEND_SQL="SELECT phase6_private.append_day8_operation_custody_v39($1,$2,$3,$4,$5,$6) AS v";
export const DAY8_CUSTODY_READ_SQL="SELECT phase6_private.read_day8_operation_custody_v39($1,$2,$3) AS v";
const app="phase6_private.append_day8_operation_custody_v39(text,text,text,bigint,integer,bigint)",read="phase6_private.read_day8_operation_custody_v39(text,text,text)",writerRole="phase6_private_frozen_publisher_v39",readerRole="phase6_private_frozen_reader_v39";
const hold=s=>{throw Error("HOLD_P6_DAY8_OPERATION_CUSTODY_"+s);};
const code=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
const id=x=>Number.isSafeInteger(x)&&x>0&&x<1e15;
const utc=x=>{const n=Date.parse(x);if(typeof x!=="string"||!Number.isFinite(n)||new Date(n).toISOString()!==x)hold("CLOCK");return n;};
const cap=op=>op.startsWith("SOURCE:")?4:1;
const keys="childRunId|operation|ordinal|parentRunId|recordedAtUtc|reviewedMainSha";
function scope(ctx){
 if(!ctx||!DAY8_OPERATION_KEYS.includes(ctx.operation)||!code(ctx.head)||typeof ctx.reviewSha256!=="string"||!/^[a-f0-9]{64}$/.test(ctx.reviewSha256)||
  !/^phase6_private_reader_login_[a-z0-9_]{6,50}$/.test(ctx.readerLogin??""))hold("SCOPE");
}
function event(e,op){
 if(!e||Object.keys(e).sort().join("|")!==keys||e.operation!==op||!code(e.reviewedMainSha)||!id(e.parentRunId)||
  !Number.isSafeInteger(e.ordinal)||e.ordinal<0||e.ordinal>cap(op)||
  (e.ordinal===0?e.childRunId!==null:!id(e.childRunId)||e.childRunId===e.parentRunId))hold("EVENT_SHAPE");
 utc(e.recordedAtUtc);return e;
}
export function validateDay8CustodyHistory(rows,op){
 if(!DAY8_OPERATION_KEYS.includes(op)||!Array.isArray(rows)||rows.length>cap(op)+1)hold("HISTORY_SCOPE");
 let prev=-Infinity,root=null;const ids=new Set();
 for(let i=0;i<rows.length;i++){
  const e=event(rows[i],op),at=utc(e.recordedAtUtc);
  if(e.ordinal!==i||at<prev||i>0&&(e.parentRunId!==root.parentRunId||e.reviewedMainSha!==root.reviewedMainSha||ids.has(e.childRunId)))hold("HISTORY_SEQUENCE");
  if(i===0)root=e;else ids.add(e.childRunId);prev=at;
 }
 return rows;
}
export const DAY8_CUSTODY_CATALOG_SQL=`
 SELECT p.oid::regprocedure::text signature,pg_get_userbyid(p.proowner) owner,p.prosrc body,
  p.prosecdef definer,p.provolatile volatility,p.proretset returns_set,p.prorettype='jsonb'::regtype returns_jsonb,l.lanname language,p.proconfig config,
  has_function_privilege(current_user,p.oid,'EXECUTE') can_execute,
  (SELECT count(*)::int FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
    WHERE a.grantee=to_regrole($2)::oid AND a.privilege_type='EXECUTE' AND NOT a.is_grantable) role_grants,
  NOT EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
    WHERE a.grantee NOT IN(p.proowner,to_regrole($2)::oid) OR a.privilege_type<>'EXECUTE'
     OR (a.grantee=to_regrole($2)::oid AND a.is_grantable)) exact_grants,
  (SELECT count(*)::int FROM pg_class t WHERE t.oid IN(to_regclass('phase6_private.day8_operation_custody_v39'),to_regclass('phase6_private.day8_operation_policy_v39'))
   AND t.relkind='r' AND pg_get_userbyid(t.relowner)='neondb_owner' AND NOT t.relrowsecurity AND NOT t.relforcerowsecurity) tables,
  NOT EXISTS(SELECT 1 FROM pg_class t CROSS JOIN (VALUES('phase6_private_frozen_publisher_v39'::name),('phase6_private_frozen_reader_v39'::name)) r(name)
    WHERE t.oid IN(to_regclass('phase6_private.day8_operation_custody_v39'),to_regclass('phase6_private.day8_operation_policy_v39')) AND
    (has_any_column_privilege(r.name,t.oid,'SELECT,INSERT,UPDATE,REFERENCES') OR has_table_privilege(r.name,t.oid,'DELETE,TRUNCATE,TRIGGER'))) isolated
 FROM pg_proc p JOIN pg_language l ON l.oid=p.prolang WHERE p.oid=to_regprocedure($1)`;
async function catalog(c,write){
 const sig=write?app:read,role=write?writerRole:readerRole,tag=write?"$append$":"$read$";
 const body=readFileSync(new URL("../"+DAY8_OPERATION_CUSTODY_PATH,import.meta.url),"utf8").split(tag);
 const q=await c.query(DAY8_CUSTODY_CATALOG_SQL,[sig,role]),x=q.rows[0];
 if(body.length!==3||q.rowCount!==1||x.owner!=="neondb_owner"||x.body!==body[1]||x.definer!==true||x.volatility!==(write?"v":"s")||
  x.returns_set!==false||x.returns_jsonb!==true||x.language!=="plpgsql"||!Array.isArray(x.config)||x.config.length!==2||
  !x.config.includes("search_path=pg_catalog, pg_temp")||!x.config.some(v=>/^timezone=UTC$/i.test(v))||
  x.can_execute!==true||x.role_grants!==1||x.exact_grants!==true||x.tables!==2||x.isolated!==true)hold("CATALOG");
}
/** Bounded metadata-only operation census. One actual restricted snapshot,
 * one catalog verification, and the existing V0119 function for each
 * requested operation. No reuse of stale custody between invocations or
 * across a write. All results remain unavailable until rollback succeeds. */
export async function readHostedDay8OperationCustodyPage(reader,ctx,operations){
 if(!Array.isArray(operations)||operations.length<1||operations.length>DAY8_OPERATION_KEYS.length||
  new Set(operations).size!==operations.length)hold("PAGE_SCOPE");
 for(const operation of operations)scope({...ctx,operation});
 if(!reader||typeof reader.query!=="function")hold("READER");
 let open=false,attempted=false;
 const rollback=async()=>{attempted=true;try{await reader.query("ROLLBACK");open=false;}catch{hold("READ_ROLLBACK_UNKNOWN");}};
 try{
  open=true;await reader.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await reader.query("SET LOCAL statement_timeout='15000ms'; SET LOCAL lock_timeout='2000ms'");
  const start=utc(await readP6DayEpochRestrictedReaderClock(reader,ctx.readerLogin));await catalog(reader,false);
  const histories=new Map();
  for(const operation of operations){
   const q=await reader.query(DAY8_CUSTODY_READ_SQL,[operation,ctx.head,ctx.reviewSha256]);
   if(q.rowCount!==1||!Array.isArray(q.rows)||q.rows.length!==1)hold("READ_DENOMINATOR");
   histories.set(operation,validateDay8CustodyHistory(q.rows[0]?.v,operation));
  }
  const end=utc(await readP6DayEpochRestrictedReaderClock(reader,ctx.readerLogin));
  if(end<start||end-start>60000||[...histories.values()].some(rows=>rows.some(e=>utc(e.recordedAtUtc)>end)))hold("READ_CLOCK");
  await rollback();
  return new Map([...histories].map(([operation,rows])=>[operation,{
   status:rows.length?"ORIGINAL_DURABLE_CUSTODY_EXISTS_NO_REPLAY":"NO_RECORDED_CUSTODY_NOT_ADMISSION",events:rows,
   observedAtUtc:new Date(end).toISOString(),independentRestrictedReadback:true,permitDispatch:false,phase6PaidGo:false}]));
 }finally{if(open&&!attempted)await rollback();}
}
export async function readHostedDay8OperationCustody(reader,ctx){
 return (await readHostedDay8OperationCustodyPage(reader,ctx,[ctx?.operation])).get(ctx.operation);
}
export async function appendHostedDay8OperationCustody({writer,reader,ctx,parentRunId,ordinal,childRunId}){
 scope(ctx);
 if(!writer||!reader||writer===reader||!/^phase6_private_publisher_login_[a-z0-9_]{6,50}$/.test(ctx.writerLogin??"")||
  !id(parentRunId)||!Number.isSafeInteger(ordinal)||ordinal<0||ordinal>cap(ctx.operation)||
  (ordinal===0?childRunId!==null:!id(childRunId)||childRunId===parentRunId))hold("APPEND_SCOPE");
 let open=false,commitAttempted=false,rolled=false,original;
 try{
  open=true;await writer.query("BEGIN ISOLATION LEVEL READ COMMITTED READ WRITE");
  await writer.query("SET LOCAL statement_timeout='15000ms'; SET LOCAL lock_timeout='2000ms'");
  const start=utc(await readP6DayEpochRestrictedPublisherClock(writer,ctx.writerLogin));await catalog(writer,true);
  const q=await writer.query(DAY8_CUSTODY_APPEND_SQL,[ctx.operation,ctx.head,ctx.reviewSha256,parentRunId,ordinal,childRunId]);
  if(q.rowCount!==1)hold("APPEND_DENOMINATOR");
  original=event(q.rows[0]?.v,ctx.operation);
  if(original.reviewedMainSha!==ctx.head||original.parentRunId!==parentRunId||original.ordinal!==ordinal||original.childRunId!==childRunId||utc(original.recordedAtUtc)<start)
   hold("APPEND_RECEIPT");
  commitAttempted=true;await writer.query("COMMIT");open=false;
 }catch(e){
  if(open&&!commitAttempted){rolled=true;try{await writer.query("ROLLBACK");open=false;}catch{hold("WRITE_ROLLBACK_UNKNOWN_NO_REPLAY");}}
  // Even a failed commit acknowledgement is never a new append invitation.
  if(commitAttempted)hold("COMMIT_UNKNOWN_NO_REPLAY");
  throw e;
 }finally{if(open&&!commitAttempted&&!rolled)await writer.query("ROLLBACK");}
 const observed=await readHostedDay8OperationCustody(reader,ctx);
 const match=observed.events[ordinal];
 if(!match||Object.keys(original).some(k=>original[k]!==match[k]))hold("COMMITTED_READBACK_UNKNOWN_NO_REPLAY");
 return {...observed,status:"COMMITTED_EXACT_OPERATION_EVENT_NOT_PAID_PROOF",event:match,operationalCustodyWrites:1};
}

/** Staged actual publisher catalog and independent reader custody, no append. */
export async function verifyHostedDay8EmptyCustody({reader,writer,ctx}){
 if(!reader||!writer||reader===writer||typeof ctx?.writerLogin!=="string")hold("READINESS_DISTINCT_ACTORS");
 let opened=false;
 try{
  opened=true;await writer.query("BEGIN ISOLATION LEVEL READ COMMITTED READ WRITE");
  const start=utc(await readP6DayEpochRestrictedPublisherClock(writer,ctx.writerLogin));await catalog(writer,true);
  const end=utc(await readP6DayEpochRestrictedPublisherClock(writer,ctx.writerLogin));if(end<start||end-start>60000)hold("READINESS_CLOCK");
 }finally{if(opened)await writer.query("ROLLBACK");}
 const custody=await readHostedDay8OperationCustodyPage(reader,ctx,DAY8_OPERATION_KEYS);
 if([...custody.values()].some(x=>x.events.length!==0))hold("READINESS_ORIGINAL_CUSTODY_PRESENT");
 return {originalCustodyKeys:DAY8_OPERATION_KEYS.length,emptyOriginalCustody:true,databaseWrites:0,phase6PaidGo:false};
}
