// Prepares and publishes the signed source queries of at most one due run day.
//   node --import tsx scripts/uv022-day-publication.mjs check|publish
// Both heavy steps are the existing libraries; this file only picks the day,
// opens the three restricted sessions and hands over the stored package.
// No provider key, no paid call, no retry of an unknown commit. A day already
// published is left alone; a day that can no longer be prepared is reported by
// number and fails the run so it is seen.
import pg from "pg";
import {createHash} from "node:crypto";
import {existsSync,readFileSync,readdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {buildStage} from "./uv022-cycle-stage.mjs";
import {reviewerKey,REVIEWER_KEY_NAMES,loginOf} from "./uv022-cycle-package.mjs";
import {productionActors} from "../server/collection/roles.mjs";
import {makeP5Stage28DedicatedRolePool} from "../server/lib/disruption/phase5Stage28DedicatedRolePool_v39.ts";
import {normalizeP5TypedSourceBudgetBinding} from "../server/lib/disruption/phase5TypedSourceBudgetBinding_v39.mjs";
import {runP6DurableDailySourcePreparation} from "../server/lib/disruption/phase6DurableDailySourcePreparationRuntime_v39.ts";
import {runP6StoredSourceDayPublication} from "../server/lib/disruption/phase6StoredSourceDayPublicationRuntime_v39.mjs";

const need=(v,c)=>{if(!v)throw Error("UV022_DAY_PUBLICATION_"+c)};
const hash=b=>createHash("sha256").update(b).digest("hex");
const MINUTE=60000;

/** Which days are done, due now, not yet drawable, or lost. Pure. */
export function selectDueDays({plans,drawCounts,published,nowMs,leadMinutes,lookaheadMinutes}){
 const out={due:[],waitingForDraw:[],lost:[],published:[],later:0};
 for(const plan of plans){
  const day=plan.runDayIndex,times=plan.templates.map(t=>Date.parse(t.scheduledRequestUtc));
  const first=Math.min(...times),last=Math.max(...times);
  if(published.has(day)){out.published.push(day);continue;}
  // The preparation libraries require every request of the day to still be ahead.
  if(first<=nowMs+leadMinutes*MINUTE){out.lost.push({day,requestsStillAhead:last>nowMs});continue;}
  if(first>nowMs+lookaheadMinutes*MINUTE){out.later++;continue;}
  if((drawCounts.get(day)??0)!==4){out.waitingForDraw.push({day,minutesLeft:Math.floor((first-nowMs)/MINUTE)-leadMinutes});continue;}
  out.due.push({day,first});
 }
 out.due.sort((a,b)=>a.first-b.first||a.day-b.day);
 return out;
}

function document(env,name){
 const b=Buffer.from(env[name+"_BASE64"]??"","base64");
 need(b.length>100&&hash(b)===env[name+"_SHA256"],"PACKAGE_VALUE_"+name);
 return {bytes:b,sha256:env[name+"_SHA256"],json:JSON.parse(b.toString("utf8"))};
}

/** The stored package must be the one this checkout builds the day plans for. */
export function admitPackage({env,files,stage}){
 const daily=document(env,"P6_NONPAID_DAILY_POLICY"),signing=document(env,"P6_NONPAID_SIGNING_POLICY"),
  transport=document(env,"P6_NONPAID_TRANSPORT_TRUST");
 const trust=JSON.parse(Buffer.from(env.P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64??"","base64").toString("utf8"));
 need(daily.json.manifestSha256===stage.input.manifestSha256&&daily.json.releaseSha256===stage.stageSha256&&
  daily.json.dayPlanSha256s?.length===31&&daily.json.dayPlanSha256s.every((d,i)=>d.sha256===files[i].sha256),"PACKAGE_IS_FOR_ANOTHER_CYCLE");
 need(transport.json.dailyPolicySha256===daily.sha256&&transport.json.signingPolicySha256===signing.sha256&&
  trust.manifestSha256===daily.json.manifestSha256&&trust.reviewedCodeSha===daily.json.approvedCodeSha,"PACKAGE_VALUES_DISAGREE");
 // The provider's flight list has no leg ID and no private or charter field,
 // so every flight is preserved through the no-leg-ID rules below. A package
 // without them publishes and collects normally and then keeps no record.
 need(signing.json.conditionalServicePolicy?.reviewedConditionalServiceScope===true&&
  daily.json.conditionalPreFeatureReview?.approved===true&&daily.json.nativeLaterReview?.approved===true,
  "PACKAGE_WOULD_KEEP_NO_FLIGHT_RECORDS");
 return {daily,signing,transport:transport.json,trust};
}

export function admitPublicationEnvironment(env,mode){
 need(["check","publish"].includes(mode),"MODE");
 need(![env.AERODATABOX_API_KEY,env.AERODATABOX_WEBHOOK_SECRET,env.RAPIDAPI_KEY,env.DATABASE_URL].some(Boolean),"PROVIDER_KEY_PRESENT");
 need(env.NODE_TLS_REJECT_UNAUTHORIZED!=="0"&&(env.ADB_AUTO_COLLECT??"0")==="0"&&(env.V39_PHASE6_PROCESS_ARMED??"0")==="0","UNSAFE_ENVIRONMENT");
 need(/^[0-9a-f]{40}$/.test(env.GITHUB_SHA??"")&&env.GITHUB_SHA===env.UV022_RELEASE_CODE_SHA,"CODE_IS_NOT_THE_APPROVED_RELEASE");
 for(const n of ["P5_V39_PREPARE_DATABASE_URL","P6_PRIVATE_READER_DATABASE_URL","P6_PRIVATE_PUBLISHER_DATABASE_URL"]){
  let u;try{u=new URL(env[n]);}catch{need(false,"DATABASE_URL_MISSING_"+n);}
  need(["postgres:","postgresql:"].includes(u.protocol)&&u.password&&u.searchParams.get("sslmode")==="require"&&u.hostname.endsWith(".neon.tech"),"DATABASE_URL_NOT_TLS_"+n);
 }
}

/** The cycle folder is found by the stored package's manifest, never named here. */
export function findStageSettings(root,manifestSha256){
 const base=join(root,"config/phase6b");
 const found=readdirSync(base).filter(n=>/^cycle-\d{2}$/.test(n)).map(n=>join("config/phase6b",n,"stage-settings.json"))
  .filter(p=>existsSync(join(root,p))&&JSON.parse(readFileSync(join(root,p),"utf8")).signedManifestSha256===manifestSha256);
 need(found.length===1,"NO_CYCLE_SETTINGS_FOR_THIS_PACKAGE");
 return found[0];
}

async function readSnapshot(client,sql){
 await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
 try{
  await client.query("SET LOCAL statement_timeout='12000ms'");
  return (await client.query(sql)).rows;
 }finally{await client.query("ROLLBACK");}
}

export async function runDayPublication({env,mode,stage,clients}){
 const {prepare,reader,publisher}=clients;
 const plans=stage.files.map(f=>JSON.parse(f.bytes));
 const pack=admitPackage({env,files:stage.files,stage});
 const drawRows=await (async()=>{
  const c=await prepare.connect();
  try{return await readSnapshot(c,"SELECT run_day_index,count(*)::int AS n,clock_timestamp() AS now FROM clean.adb_sampling_draw GROUP BY run_day_index");}
  finally{c.release();}
 })();
 const state=await readSnapshot(reader,"SELECT clock_timestamp() AS now,"+
  "coalesce((SELECT array_agg(DISTINCT run_day_index) FROM phase6_private.signed_run_day_index_revision_v39),'{}') AS days");
 const selection=selectDueDays({plans,drawCounts:new Map(drawRows.map(r=>[r.run_day_index,r.n])),
  published:new Set(state[0].days.map(Number)),nowMs:new Date(state[0].now).getTime(),
  leadMinutes:pack.transport.minimumPreparationLeadMinutes,lookaheadMinutes:pack.transport.maximumPreparationLookaheadMinutes});
 const report={mode,cycleHasDraws:drawRows.length>0,publishedDays:selection.published.length,dueDays:selection.due.map(d=>d.day),
  waitingForDraw:selection.waitingForDraw,lostDays:selection.lost,laterDays:selection.later,providerCalls:0,paidGo:false};
 const next=selection.due[0];
 if(mode==="check"||!next)return {status:next?"DAY_DUE_NOT_WRITTEN":"NO_DAY_DUE",...report};

 const day=next.day,p=pack.daily.json,t=pack.transport,plan=stage.files[day-1];
 const dailyTrust={independentDailyReviewerTrustApproved:true,runDayIndex:day,reviewedCodeSha:pack.trust.reviewedCodeSha,
  manifestSha256:p.manifestSha256,calendarSha256:p.calendarSha256,configSha256:p.configSha256,frameSha256:p.frameSha256,
  releaseSha256:p.releaseSha256,rightsSha256:p.rightsSha256,providerContractSha256:p.providerContractSha256,
  policySha256:pack.daily.sha256,dayPlanSha256:plan.sha256,...normalizeP5TypedSourceBudgetBinding(p),
  reviewedCategoryBudgetSha256:p.reviewedCategoryBudgetSha256,
  reviewerFingerprintSha256:t.dailyReviewerFingerprintSha256,reviewerPublicKeyPem:t.dailyReviewerPublicKeyPem,
  maximumRetentionHours:t.maximumDailyReviewRetentionHours,policyValidFromUtc:p.validFromUtc,policyValidUntilUtc:p.validUntilUtc};
 const common={existingPaidDispatchApproved:false,adbAutoCollect:"0",phase6ProcessArmed:"0",
  expectedReaderSessionLogin:pack.trust.expectedReaderSessionLogin,expectedPublisherSessionLogin:t.expectedPublisherSessionLogin};
 const prepared=await runP6DurableDailySourcePreparation({producer:{readPool:prepare,policyBytes:pack.daily.bytes,
   dayPlanBytes:Buffer.from(plan.bytes),pins:{independent31DayDelegationPolicyApproved:true,expectedPolicySha256:pack.daily.sha256,
    expectedReviewedMainSha:pack.trust.reviewedCodeSha,expectedRunDayIndex:day,noProviderCredentialsInReviewer:true,existingPaidDispatchApproved:false}},
  preparePool:prepare,readerClient:reader,publisherClient:publisher,dailyReviewerKey:reviewerKey(env,REVIEWER_KEY_NAMES.daily),
  trust:dailyTrust,scope:{...common,independentlyApprovedDurableDailyPrepareRuntime:true}});
 const published=await runP6StoredSourceDayPublication({readerClient:reader,publisherClient:publisher,prepareReadPool:prepare,
  dailyTrust,sourceTrust:{...pack.trust,registryReviewerFingerprintSha256:pack.trust.dayReviewerFingerprintSha256,
   registryReviewerPublicKeyPem:pack.trust.dayReviewerPublicKeyPem},
  signingPolicyBytes:pack.signing.bytes,expectedSigningPolicySha256:pack.signing.sha256,
  queryKey:reviewerKey(env,REVIEWER_KEY_NAMES.query),registryKey:reviewerKey(env,REVIEWER_KEY_NAMES.registry),
  scope:{...common,independentlyApprovedSourceDayPublicationRuntime:true,independentlyApprovedReadbackRecovery:true}});
 return {...report,runDayIndex:day,verifiedPreparedQueryCount:prepared.verifiedQueryCount,...published};
}

async function main(){
 const [mode]=process.argv.slice(2),env=process.env;
 need(process.argv.length===3,"USAGE_MODE");
 admitPublicationEnvironment(env,mode);
 const pool=(url,name)=>new pg.Pool({connectionString:url,max:1,connectionTimeoutMillis:8000,query_timeout:40000,application_name:name});
 const client=(url,name)=>new pg.Client({connectionString:url,connectionTimeoutMillis:8000,query_timeout:40000,application_name:name});
 const raw=pool(env.P5_V39_PREPARE_DATABASE_URL,"uv022_day_prepare"),reader=client(env.P6_PRIVATE_READER_DATABASE_URL,"uv022_day_reader"),
  publisher=client(env.P6_PRIVATE_PUBLISHER_DATABASE_URL,"uv022_day_publisher");
 try{
  const prepare=makeP5Stage28DedicatedRolePool(raw,{group:"prepare",
   reviewedDedicatedLogin:loginOf(env,"P5_V39_PREPARE_DATABASE_URL"),forbiddenApplicationLogin:productionActors.PRE.login});
  await reader.connect();await reader.query("SET ROLE "+productionActors.PRIVATE_READER.group);
  await publisher.connect();await publisher.query("SET ROLE "+productionActors.PRIVATE_PUBLISHER.group);
  // The plans come from the package alone; the staged commit is inside the stored values.
  const packaged=document(env,"P6_NONPAID_DAILY_POLICY").json;
  const settingsPath=findStageSettings(process.cwd(),packaged.manifestSha256);
  const stage=buildStage({root:process.cwd(),settingsPath,codeSha40:packaged.approvedCodeSha});
  const result=await runDayPublication({env,mode,stage,clients:{prepare,reader,publisher}});
  console.log(JSON.stringify(result));
  // A day that missed preparation while its cycle is collecting must be seen.
  if(result.cycleHasDraws&&result.lostDays.some(d=>d.requestsStillAhead))process.exitCode=3;
 }finally{
  await Promise.allSettled([raw.end(),reader.end(),publisher.end()]);
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 main().catch(e=>{
  const s=String(e?.message??"");
  console.error(/^(UV022|HOLD|REFUSED)_[A-Z0-9_]+$/.test(s)?s:"UV022_DAY_PUBLICATION_UNKNOWN_FAILURE "+(e?.code??""));
  process.exitCode=1;
 });
}
