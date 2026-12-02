/** A bot may publish only its exact one-use original Day8 operation.
 * No generic bot authority, owner session, provider key or extra signer. */
import pg from "pg";
import {inspectDay8Plan,DAY8_HOSTED_MANIFEST,DAY8_HOSTED_CALENDAR,matchesHostedDay8SameCalendarClaim} from "./v39_phase6_day08_plan_preflight.mjs";
import {readHostedDay8OperationCustody,readHostedDay8OperationCustodyPage} from "./v39_phase5b_hosted_operation_custody_v39.mjs";
import {readP6StableSourceTrust} from "../server/lib/disruption/phase6StoredSourceRuntimeTrust_v39.mjs";
import {checkedP6T24TlsUrl} from "./v39_phase6_private_t24_restartable_enrollment_v39.mjs";
import {PILOT_WORKFLOW} from "./v39_phase5b_prospective_source_pilot_owner.mjs";
import {HOSTED_PUBLICATION_WORKFLOW,HOSTED_PUBLICATION_TITLE} from "./v39_phase5b_hosted_day8_dispatch_v39.mjs";
const hold=x=>{throw Error("HOLD_P6_HOSTED_DAY8_PUBLICATION_"+x);};
const ROOT="https://api.github.com/repos/HKcode22/ReplitTranvr",WAKE=".github/workflows/phase5-source-upcoming-queue-main-scheduled-readonly.yml";
const SLOTS=["HUB","MID_A","MID_B","REGIONAL"],id=x=>Number.isSafeInteger(x)&&x>0&&x<1e15;
const t=x=>{const n=Date.parse(x);if(!Number.isFinite(n))hold("CLOCK");return n};
export function verifyHostedPublicationRun(run,{head,id:expectedId,path,actor,title,ack,now,complete=false}){
 if(!id(expectedId)||run?.id!==expectedId||run.head_sha!==head||run.head_branch!=="main"||run.path!==path||
 run.event!=="workflow_dispatch"||run.run_attempt!==1||run.actor?.login!==actor||run.triggering_actor?.login!==actor||
 title&&run.display_title!==title||t(run.created_at)>now||
 ack&&(t(run.created_at)<t(ack.recordedAtUtc)-120000||t(run.created_at)>t(ack.recordedAtUtc)+1000)||
 (complete?run.status!=="completed"||run.conclusion!=="success":!(run.status==="in_progress"||run.status==="completed"&&run.conclusion==="success")))hold("ORIGINAL_RUN_IDENTITY");
 return run;
}
export function admitHostedPublicationScope(e){
 const head=e.GITHUB_SHA,idValue=Number(e.GITHUB_RUN_ID);
 const original=!e.P6_PHASE5B_DAY8_SAME_CALENDAR_OWNER_CLAIM&&
  e.P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA===head&&e.P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM===head+":"+head;
 const successor=matchesHostedDay8SameCalendarClaim(e);
 if(e.GITHUB_ACTOR!=="github-actions[bot]"||e.GITHUB_TRIGGERING_ACTOR!=="github-actions[bot]"||
 e.GITHUB_WORKFLOW_SHA!==head||e.P6_CONDITIONAL_POST_DAY!=="8"||e.P6_CONDITIONAL_POST_PRE_PACKET_SHA256||
 e.P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED!=="1"||e.P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA!==head||
 e.P6_PHASE5B_RUNTIME_EXECUTABLE_SHA!==head||(!original&&!successor)||
 e.P6_PHASE5B_DAY8_FENCED_OWNER_CLAIM!=="c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027:f2f2d42c553c3dc22e8bbd9d9fcd9b3da03bca86"||
 e.P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED!=="false"||e.P6_NONPAID_SOURCE_SCHEDULE_ENABLED!=="false"||e.P6_PRIVATE_POST_PARENT_ENABLED!=="false"||
 e.V39_P5_MANIFEST_SHA256!==DAY8_HOSTED_MANIFEST||e.V39_P5_CALENDAR_HASH!==DAY8_HOSTED_CALENDAR||
 !/^[a-f0-9]{64}$/.test(e.P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256??"")||!id(idValue)||
 typeof e.GITHUB_TOKEN!=="string"||e.GITHUB_TOKEN.length<20)hold("EXACT_HOSTED_PUBLICATION_SCOPE");
 return {head,id:idValue,reviewSha256:e.P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256};
}
export async function verifyHostedDay8PublicationChild(e){
 const ctx=admitHostedPublicationScope(e),trust=readP6StableSourceTrust(e);
 const url=checkedP6T24TlsUrl(e.P6_PRIVATE_READER_DATABASE_URL,trust.expectedReaderSessionLogin);
 if(url.hostname.split(".")[0].endsWith("-pooler"))hold("DIRECT_READER");
 const client=new pg.Client({connectionString:url.toString(),connectionTimeoutMillis:8000,query_timeout:25000});
 const headers={Accept:"application/vnd.github+json",Authorization:"Bearer "+e.GITHUB_TOKEN,"X-GitHub-Api-Version":"2022-11-28"};
 const get=async n=>{const r=await fetch(ROOT+"/actions/runs/"+n,{headers,redirect:"error",signal:AbortSignal.timeout(12000)});if(!r.ok)hold("ACTUAL_GITHUB_RUN");return r.json();};
 const read=operation=>readHostedDay8OperationCustody(client,{...ctx,operation,readerLogin:trust.expectedReaderSessionLogin});
 try{
  await client.connect();await client.query("SET ROLE phase6_private_frozen_reader_v39");
  const publicationCustody=await readHostedDay8OperationCustodyPage(client,{...ctx,readerLogin:trust.expectedReaderSessionLogin},SLOTS.map(slot=>"PUBLISH:"+slot));
  const pub=[];for(const slot of SLOTS){const receipt=publicationCustody.get("PUBLISH:"+slot);if(receipt.events[1]?.childRunId===ctx.id)pub.push({slot,events:receipt.events});}
  if(pub.length!==1||pub[0].events.length!==2||pub[0].events[0].reviewedMainSha!==ctx.head)hold("ORIGINAL_PUBLICATION_ACK_REQUIRED");
  const selected=pub[0],source=await read("SOURCE:T-6h"),now=Date.now(),plan=inspectDay8Plan().horizons.find(x=>x.horizon==="T-6h");
  const index=plan.firstQueryKeys.indexOf("p6.d8."+selected.slot+".T-6h.s1.p1.r1"),q=e.P6_CONDITIONAL_POST_SOURCE_QUERY_SHA256;
  if(index<0||source.events.length!==5||source.events[0].reviewedMainSha!==ctx.head||now<t(plan.originalFirstPartitionLastPossibleCutoffUtc))hold("ORIGINAL_T6_COHORT");
  const pubRun=verifyHostedPublicationRun(await get(ctx.id),{head:ctx.head,id:ctx.id,path:".github/workflows/"+HOSTED_PUBLICATION_WORKFLOW,actor:"github-actions[bot]",title:HOSTED_PUBLICATION_TITLE+q,ack:selected.events[1],now:Date.now()});
  const sourceRunId=source.events[index+1].childRunId;
  verifyHostedPublicationRun(await get(sourceRunId),{head:ctx.head,id:sourceRunId,path:".github/workflows/"+PILOT_WORKFLOW,actor:"github-actions[bot]",title:"P5 SOURCE "+q,ack:source.events[index+1],now:Date.now(),complete:true});
  const rootId=selected.events[0].parentRunId,root=verifyHostedPublicationRun(await get(rootId),{head:ctx.head,id:rootId,path:WAKE,actor:"HKcode22",now:Date.now()});
  if(t(root.created_at)>t(selected.events[0].recordedAtUtc)||t(pubRun.created_at)<t(selected.events[0].recordedAtUtc)-1000)hold("ROOT_CUSTODY_CLOCK");
 }finally{await client.end().catch(()=>{});}
}
