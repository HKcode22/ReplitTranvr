/** Exact original hosted Day8 POST settlement. No provider or owner URL.
 * The restricted reader transiently verifies the same owner evidence bytes.
 * The separate publisher records only content-free operation/count custody.
 * Never log the private projection, query digest, group IDs or proof hash. */
import {readFileSync} from "node:fs";
import {readP6DayEpochRestrictedReaderClock,readP6DayEpochRestrictedPublisherClock} from "../server/lib/disruption/phase6DayEpochSignedIndexOnce_v39.mjs";
import {readProspectivePilotScope,PILOT_MANIFEST} from "./v39_phase5b_prospective_source_pilot_owner.mjs";
import {readConditionalPilotOriginalOperation,CONDITIONAL_PILOT_STORED_POST_SQL,CONDITIONAL_PILOT_SETTLEMENT_ANCHOR_SQL,CONDITIONAL_PILOT_DERIVED_GROUP_SQL} from "./v39_phase5b_conditional_post_pilot_owner.mjs";
export const DAY8_SETTLEMENT_MIGRATION="migrations/staged/V0120__phase5b_day8_post_settlement_v39.sql";
export const DAY8_SETTLEMENT_READ_SQL="SELECT phase6_private.read_day8_post_settlement_v39($1,$2,$3,$4,$5,$6,$7,$8) AS v";
export const DAY8_SETTLEMENT_RECORD_SQL="SELECT phase6_private.record_day8_post_settlement_v39($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) AS v";
const readerRole="phase6_private_frozen_reader_v39",writerRole="phase6_private_frozen_publisher_v39";
const signatures=[
 ["phase6_private.check_day8_post_settlement_scope_v39(text,text,text,bigint,bigint,bigint)","$scope$",false,"s","void",null,false],
 ["phase6_private.day8_post_settlement_evidence_v39(text,text,text,bigint)","$evidence$",false,"s","jsonb",null,true],
 ["phase6_private.read_day8_post_settlement_v39(text,text,text,bigint,bigint,bigint,text,text)","$reader$",true,"s","jsonb",readerRole,true],
 ["phase6_private.record_day8_post_settlement_v39(text,text,text,bigint,bigint,bigint,text,text,text,timestamptz,timestamptz,integer)","$writer$",true,"v","jsonb",writerRole,true]
];
const hold=s=>{throw Error("HOLD_P6_HOSTED_DAY8_SETTLEMENT_"+s);};
const code=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),hash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>Number.isSafeInteger(x)&&x>0&&x<1e15;
const exact=(v,k)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).sort().join("|")===k.slice().sort().join("|");
const utc=x=>{const n=Date.parse(x);if(typeof x!=="string"||!Number.isFinite(n)||new Date(n).toISOString()!==x)hold("CLOCK");return n;};
const dbUtc=x=>{if(typeof x!=="string"||!Number.isFinite(Date.parse(x)))hold("DATABASE_CLOCK");return new Date(x).toISOString();};
const slots=["HUB","MID_A","MID_B","REGIONAL"];
function input(ctx,o){
 if(!code(ctx?.head)||!hash(ctx.reviewSha256)||!slots.includes(o?.slot)||
 !/^phase6_private_reader_login_[a-z0-9_]{6,50}$/.test(ctx.readerLogin??"")||!/^phase6_private_publisher_login_[a-z0-9_]{6,50}$/.test(ctx.writerLogin??"")||ctx.readerLogin===ctx.writerLogin||
 ![o.sourceRunId,o.publicationRunId,o.childRunId].every(id)||new Set([o.sourceRunId,o.publicationRunId,o.childRunId]).size!==3||
 !hash(o.queryDigest)||!hash(o.publication?.postPacketSha256)||o.publication?.sourceQuerySha256!==o.queryDigest||o.publication?.runDayIndex!==8||
 o.executionVerified!==true||utc(o.executionObservedAtUtc)<utc(o.publication.assessmentWatermarkUtc))hold("EXACT_ORIGINAL_OPERATION");
 return [o.slot,ctx.head,ctx.reviewSha256,o.sourceRunId,o.publicationRunId,o.childRunId,o.queryDigest,o.publication.postPacketSha256];
}
const CATALOG_SQL=`
 SELECT pg_get_userbyid(p.proowner) owner,p.prosrc body,p.prosecdef definer,p.provolatile volatility,
  p.proretset returns_set,p.prorettype::regtype::text return_type,l.lanname language,p.proconfig config,
  has_function_privilege(current_user,p.oid,'EXECUTE') can_execute,
  (SELECT count(*)::int FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
   WHERE a.grantee=to_regrole($2)::oid AND a.privilege_type='EXECUTE' AND NOT a.is_grantable) role_grants,
  NOT EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
   WHERE (a.grantee<>p.proowner AND ($2::text IS NULL OR a.grantee<>to_regrole($2)::oid)) OR a.privilege_type<>'EXECUTE'
   OR (a.grantee<>p.proowner AND a.is_grantable)) exact_grants
 FROM pg_proc p JOIN pg_language l ON l.oid=p.prolang WHERE p.oid=to_regprocedure($1)`;
const BASE_SQL=`
 SELECT count(*)::int n,bool_and(t.relkind IN ('r','p') AND NOT t.relrowsecurity AND NOT t.relforcerowsecurity AND pg_get_userbyid(t.relowner)='neondb_owner'
  AND NOT EXISTS(SELECT 1 FROM (VALUES('phase6_private_frozen_publisher_v39'::name),('phase6_private_frozen_reader_v39'::name)) r(name)
   WHERE has_any_column_privilege(r.name,t.oid,'SELECT,INSERT,UPDATE,REFERENCES') OR has_table_privilege(r.name,t.oid,'DELETE,TRUNCATE,TRIGGER'))) isolated
 FROM pg_class t JOIN pg_namespace n ON n.oid=t.relnamespace
 WHERE (n.nspname='phase7_private' AND t.relname IN ('pre_fragment_v39','pre_source_link_v39','pre_preservation_policy_v39','derived_release_bundle_v39'))
 OR (n.nspname='clean' AND t.relname IN ('phase5_fids_allowed_query_v39','phase5_fids_original_binding_v39','fids_query_response','phase5_cd_pre_task_v39','flight_snapshots'))
 OR (n.nspname='phase6_private' AND t.relname='day8_post_settlement_v39')`;
async function catalog(client,actor){
 const sql=readFileSync(new URL("../"+DAY8_SETTLEMENT_MIGRATION,import.meta.url),"utf8");
 for(const [sig,tag,definer,volatility,returns,role,bytea] of signatures){
  const pieces=sql.split(tag),q=await client.query(CATALOG_SQL,[sig,role]),x=q.rows[0];
  if(pieces.length!==3||q.rowCount!==1||x.owner!=="neondb_owner"||x.body!==pieces[1]||x.definer!==definer||x.volatility!==volatility||x.returns_set!==false||
   x.return_type!==returns||x.language!=="plpgsql"||!Array.isArray(x.config)||x.config.length!==(bytea?3:2)||
   !x.config.includes("search_path=pg_catalog, pg_temp")||!x.config.some(v=>/^timezone=UTC$/i.test(v))||bytea&&!x.config.includes("bytea_output=hex")||
   x.can_execute!==(role===actor)||x.role_grants!==(role===null?0:1)||x.exact_grants!==true)hold("EXACT_CATALOG");
 }
 const q=await client.query(BASE_SQL);
 if(q.rowCount!==1||q.rows[0].n!==10||q.rows[0].isolated!==true)hold("PRIVATE_BASE_ISOLATION");
}
const dateFields=["retention_not_after_utc","evidence_expires_at_utc","research_expiry_utc","policy_research_expiry_utc","bundle_expiry_utc","bundle_created_at_utc"];
function normalize(rows){
 return rows.map(r=>{
  if(!r||typeof r!=="object"||Array.isArray(r))hold("PRIVATE_PROJECTION_ROW");
  const x={...r};
  for(const field of dateFields)if(x[field]!=null)x[field]=new Date(dbUtc(x[field]));
  for(const [field,max] of [["payload_bytes",100000],["packet_bytes",65536],["bundle_bytes",196608]])if(x[field]!=null){
   const h=x[field];if(typeof h!=="string"||!h.startsWith("\\x")||h.length<6||h.length>2+2*max||h.length%2!==0||!/^([a-f0-9]{2})+$/.test(h.slice(2)))hold("PRIVATE_PROJECTION_BYTE_BOUND");
   x[field]=Buffer.from(h.slice(2),"hex");
  }
  if(x.source_run_id!=null)x.source_run_id=String(x.source_run_id);
  return x;
 });
}
/** The same shared exact owner verifier, over a bounded original-operation
 * projection instead of owner table access. Output is redacted. */
export async function projectHostedDay8Settlement(evidence,{operation:o,observedAtUtc}){
 if(!exact(evidence,["stored","anchors","rows"])||!Array.isArray(evidence.stored)||evidence.stored.length>1||
  !Array.isArray(evidence.anchors)||evidence.anchors.length>1||!Array.isArray(evidence.rows)||evidence.rows.length>3)hold("PRIVATE_PROJECTION_SHAPE");
 const stored=normalize(evidence.stored),anchors=normalize(evidence.anchors),rows=normalize(evidence.rows);
 const scope=readProspectivePilotScope("T-6h",undefined,8),seen=[];
 const client={query:async(sql,args)=>{
  if(sql===CONDITIONAL_PILOT_STORED_POST_SQL&&seen.length===0&&args[0]==="data-collection/phase5/frozen/post_conditional_"+o.queryDigest+".json"&&args[1]===PILOT_MANIFEST){seen.push("stored");return {rows:stored};}
  if(sql===CONDITIONAL_PILOT_SETTLEMENT_ANCHOR_SQL&&seen.length===1&&args[0]===o.queryDigest&&args[5]===PILOT_MANIFEST&&args[6]===8&&args[7]===scope.plannedDispatchUtc){
   seen.push("anchor");if(anchors.length!==1||anchors[0].query_key!=="p6.d8."+o.slot+".T-6h.s1.p1.r1")hold("ORIGINAL_SLOT");return {rows:anchors};
  }
  if(sql===CONDITIONAL_PILOT_DERIVED_GROUP_SQL&&seen.length===2&&args[0]?.length===1&&args[0][0]===anchors[0]?.group_id&&args[1]===PILOT_MANIFEST){seen.push("derived");return {rows};}
  hold("EXACT_OWNER_PROJECTION_QUERY");
 }};
 const value=await readConditionalPilotOriginalOperation(client,{scope,operation:o,at:observedAtUtc});
 const positive=value.workflowExecutionVerified===true&&value.exactPublishedGroupIndependentlyVerified===true&&value.rawSourceScopeCurrentlyAvailable===true&&value.bodyHashesVerified===true&&value.conditionalObserved===1&&value.physicalObserved===0;
 if(positive&&(![2,3].includes(value.retainedPreRows)||utc(value.evidenceExpiresAtUtc)<=utc(observedAtUtc)))hold("POSITIVE_PROOF_SCOPE");
 return {status:value.status,verified:positive,retainedPreRows:value.retainedPreRows,conditionalObserved:positive?1:0,physicalObserved:0,
  evidenceExpiresAtUtc:positive?value.evidenceExpiresAtUtc:null,sourceMappingPersisted:false};
}
function receipt(raw,ctx,o,at){
 if(!exact(raw,["slot","reviewed_main_sha","post_run_id","observed_at_utc","recorded_at_utc","evidence_expiry_utc","retained_pre_rows"])||
 raw.slot!==o.slot||raw.reviewed_main_sha!==ctx.head||raw.post_run_id!==o.childRunId||![2,3].includes(raw.retained_pre_rows))hold("TERMINAL_RECEIPT_IDENTITY");
 const observed=dbUtc(raw.observed_at_utc),recorded=dbUtc(raw.recorded_at_utc),expiry=dbUtc(raw.evidence_expiry_utc);
 if(utc(observed)<utc(o.executionObservedAtUtc)||utc(recorded)<utc(observed)||utc(recorded)-utc(observed)>60000||utc(recorded)>=utc(expiry)||utc(recorded)>utc(at))hold("TERMINAL_RECEIPT_CLOCK");
 return {slot:o.slot,reviewedMainSha:ctx.head,postRunId:o.childRunId,observedAtUtc:observed,recordedAtUtc:recorded,evidenceExpiresAtUtc:expiry,
  retainedPreRows:raw.retained_pre_rows,conditionalObserved:1,physicalObserved:0,sourceMappingPersisted:false,externalIndependentSettlementVerified:true,
  scientificFamilyClosureGranted:false,phase6PaidGo:false};
}
async function snapshot(reader,ctx,o){
 const args=input(ctx,o);
 let open=false,attempted=false;
 const rollback=async()=>{attempted=true;try{await reader.query("ROLLBACK");open=false;}catch{hold("READ_ROLLBACK_UNKNOWN");}};
 try{
  open=true;await reader.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await reader.query("SET LOCAL statement_timeout='25000ms'; SET LOCAL lock_timeout='2000ms'");
  const start=await readP6DayEpochRestrictedReaderClock(reader,ctx.readerLogin);
  await catalog(reader,readerRole);
  const q=await reader.query(DAY8_SETTLEMENT_READ_SQL,args);
  if(q.rowCount!==1)hold("PRIVATE_PROJECTION_DENOMINATOR");
  const wire=q.rows[0]?.v;
  if(exact(wire,["receipt"])){
   const end=await readP6DayEpochRestrictedReaderClock(reader,ctx.readerLogin);
   if(utc(end)<utc(start)||utc(end)-utc(start)>60000)hold("READ_CLOCK");
   const saved=receipt(wire.receipt,ctx,o,end);await rollback();return {receipt:saved};
  }
  if(!exact(wire,["evidence","evidenceSha256"])||!hash(wire.evidenceSha256))hold("PRIVATE_PROJECTION_WIRE");
  const proof=await projectHostedDay8Settlement(wire.evidence,{operation:o,observedAtUtc:start});
  const end=await readP6DayEpochRestrictedReaderClock(reader,ctx.readerLogin);
  if(utc(end)<utc(start)||utc(end)-utc(start)>60000||proof.verified&&utc(proof.evidenceExpiresAtUtc)<=utc(end))hold("READ_CLOCK_OR_EXPIRY");
  await rollback();return {proof,observedAtUtc:end,evidenceSha256:wire.evidenceSha256};
 }finally{if(open&&!attempted)await rollback();}
}
/** Read then append once, and independently read the exact committed redacted
 * receipt. If an ACK is lost, a later wake may read the existing receipt;
 * no second POST or blind append is authorized. */
export async function settleHostedDay8OriginalPost({reader,writer,ctx,operation:o,guard}){
 if(!reader||!writer||reader===writer||typeof guard!=="function")hold("DISTINCT_ACTORS");
 const args=input(ctx,o);
 await guard();const first=await snapshot(reader,ctx,o);
 if(first.receipt)return first.receipt;
 if(!first.proof.verified)return {status:first.proof.status,externalIndependentSettlementVerified:false,phase6PaidGo:false};
 await guard();let open=false,commitAttempted=false,rolled=false,saved;
 try{
  open=true;await writer.query("BEGIN ISOLATION LEVEL READ COMMITTED READ WRITE");
  await writer.query("SET LOCAL statement_timeout='25000ms'; SET LOCAL lock_timeout='2000ms'");
  const start=await readP6DayEpochRestrictedPublisherClock(writer,ctx.writerLogin);
  if(utc(start)<utc(first.observedAtUtc)||utc(start)-utc(first.observedAtUtc)>60000||utc(start)>=utc(first.proof.evidenceExpiresAtUtc))hold("WRITE_CLOCK_OR_EXPIRY");
  await catalog(writer,writerRole);
  const q=await writer.query(DAY8_SETTLEMENT_RECORD_SQL,[...args,first.evidenceSha256,first.observedAtUtc,o.executionObservedAtUtc,first.proof.retainedPreRows]);
  if(q.rowCount!==1)hold("RECORD_DENOMINATOR");
  const end=await readP6DayEpochRestrictedPublisherClock(writer,ctx.writerLogin);
  saved=receipt(q.rows[0]?.v,ctx,o,end);
  if(saved.observedAtUtc!==first.observedAtUtc||saved.retainedPreRows!==first.proof.retainedPreRows||utc(saved.evidenceExpiresAtUtc)>utc(first.proof.evidenceExpiresAtUtc)||utc(end)>=utc(saved.evidenceExpiresAtUtc))hold("RECORD_SCOPE");
  commitAttempted=true;await writer.query("COMMIT");open=false;
 }catch(e){
  if(open&&!commitAttempted){rolled=true;try{await writer.query("ROLLBACK");open=false;}catch{hold("WRITE_ROLLBACK_UNKNOWN_NO_REPLAY");}}
  if(commitAttempted)hold("COMMIT_UNKNOWN_NO_REPLAY");
  throw e;
 }finally{if(open&&!commitAttempted&&!rolled)await writer.query("ROLLBACK");}
 await guard();const second=await snapshot(reader,ctx,o);
 if(!second.receipt||JSON.stringify(second.receipt)!==JSON.stringify(saved))hold("COMMITTED_RECEIPT_READBACK_UNKNOWN_NO_REPLAY");
 return second.receipt;
}

/** Nonpaid installation/role check before new admissions. Publisher check
 * opens a write-capable transaction for identity parity but executes no write. */
export async function verifyHostedDay8SettlementReadiness({reader,writer,ctx,guard}){
 if(!reader||!writer||reader===writer||typeof guard!=="function"||!code(ctx?.head)||!hash(ctx?.reviewSha256))hold("READINESS_SCOPE");
 await guard();
 for(const [client,actor,login,clock,begin] of [
  [reader,readerRole,ctx.readerLogin,readP6DayEpochRestrictedReaderClock,"BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"],
  [writer,writerRole,ctx.writerLogin,readP6DayEpochRestrictedPublisherClock,"BEGIN ISOLATION LEVEL READ COMMITTED READ WRITE"]
 ]){
  let open=false;
  try{
   open=true;await client.query(begin);await client.query("SET LOCAL statement_timeout='25000ms'; SET LOCAL lock_timeout='2000ms'");
   const start=await clock(client,login);await catalog(client,actor);const end=await clock(client,login);
   if(utc(end)<utc(start)||utc(end)-utc(start)>60000)hold("READINESS_CLOCK");
  }finally{if(open){try{await client.query("ROLLBACK");}catch{hold("READINESS_ROLLBACK_UNKNOWN");}}}
 }
 await guard();
 return {status:"EXACT_RESTRICTED_SETTLEMENT_CATALOG_READY_NO_PAID_GO",databaseWrites:0,providerCalls:0,phase6PaidGo:false};
}
