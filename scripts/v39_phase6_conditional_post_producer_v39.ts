/** Explicit one-query protected publisher. Never dispatches a paid child;
 * its exact signed route is reviewed by the existing bounded owner path. */
import {createPrivateKey} from "node:crypto";
import {Client} from "pg";
import {writeFileSync,lstatSync} from "node:fs";
import {join} from "node:path";
import {postDiagnostic} from "./v39_phase5b_source_diagnostics_v39.mjs";
import {admitConditionalCommission} from "./v39_phase5b_conditional_post_commission_v39";
import {readP6StablePostTrust} from "../server/lib/disruption/phase6StoredSourceRuntimeTrust_v39.mjs";
import {checkedP6T24TlsUrl} from "./v39_phase6_private_t24_restartable_enrollment_v39.mjs";
import {verifyP6NativePostDelegation} from "../server/lib/disruption/phase6NativePostSignedPublication_v39.mjs";
import {openP6ConditionalPostReadResources} from "../server/lib/disruption/phase6ConditionalScheduleProtectedRuntime_v39";
import {publishP6OneConditionalPost} from "../server/lib/disruption/phase6ConditionalPostSignedPublication_v39";
import {readP7StandaloneT6CustodyTrust,readP7AvailableStandaloneT6Reviews,standaloneT6PreReviewSelector} from "../server/lib/disruption/phase7PrivateSignedReviewTransport_v39";
const hold=(s:string):never=>{throw Error("HOLD_P6_CONDITIONAL_POST_PRODUCER_"+s)};
const key=(raw:string|undefined)=>{const b=Buffer.from(raw??"","base64");try{if(!raw||raw.length>12000||b.toString("base64")!==raw)return hold("KEY");return createPrivateKey(b)}finally{b.fill(0)}};
/** Consume exact, already signed observation custody from the existing
 * private review store on the already-open restricted reader. No per-flight
 * secret or fallback to an unbound review. The ordered page is from actual
 * authenticated eligible standalone candidates. */
export async function readStandaloneReview(e:NodeJS.ProcessEnv,reader:Pick<Client,"query">,runDayIndex:number,orderedTaskDigests:readonly string[]){
 const st=readP7StandaloneT6CustodyTrust(e);
 if(!st)return undefined;
 const t={env:e,expectedReaderSessionLogin:e.P6_PHASE7_PRIVATE_REVIEW_READER_LOGIN??"",expectedPublisherSessionLogin:e.P6_PHASE7_PRIVATE_REVIEW_PUBLISHER_LOGIN??"",standalone:st};
 const wires=await readP7AvailableStandaloneT6Reviews(reader,t,orderedTaskDigests.map(d=>standaloneT6PreReviewSelector(runDayIndex,d)));
 for(const d of orderedTaskDigests){
  const preReviewWire=wires.get(d);
  if(preReviewWire)return {trust:st,preReviewWire,independentReviewerPublicKeyPem:st.independentReviewerPublicKeyPem};
 }
 return undefined;
}
export async function runP6ConditionalPostProducer(e:NodeJS.ProcessEnv){
 await admitConditionalCommission(e,true);
 const allowed=new Set(["P6_PRIVATE_POST_REVIEWER_KEY_BASE64","P6_PRIVATE_DAY_REVIEWER_KEY_BASE64"]);
 if(Object.entries(e).some(([k,v])=>v&&/(?:_PRIVATE_KEY_BASE64|_REVIEWER_KEY_BASE64)$/.test(k)&&!allowed.has(k))||e.P6_CONDITIONAL_POST_RECEIPTS_APPROVED!=="1")hold("EXISTING_DISTINCT_POST_DAY_KEYS_ONLY");
 const local={...e};delete local.P6_PRIVATE_PUBLISHER_DATABASE_URL;for(const k of allowed)delete local[k];
 const r=openP6ConditionalPostReadResources(local),trust=readP6StablePostTrust(e);
 const authority={policyBytes:Buffer.from(e.P6_NATIVE_POST_POLICY_BASE64??"","base64"),expectedPolicySha256:e.P6_NATIVE_POST_POLICY_SHA256,
  postReviewerKey:key(e.P6_PRIVATE_POST_REVIEWER_KEY_BASE64),dayReviewerKey:key(e.P6_PRIVATE_DAY_REVIEWER_KEY_BASE64),independentDelegatedPostAndDayAppendApproved:true,noProviderCredentialsInReviewer:true};
 const native=verifyP6NativePostDelegation(trust,authority);
 const readUrl=checkedP6T24TlsUrl(e.P6_PRIVATE_READER_DATABASE_URL,trust.expectedReaderSessionLogin),pubUrl=checkedP6T24TlsUrl(e.P6_PRIVATE_PUBLISHER_DATABASE_URL,native.expectedPublisherSessionLogin,readUrl);
 if(readUrl.hostname.split(".")[0].endsWith("-pooler")||pubUrl.hostname.split(".")[0].endsWith("-pooler")||trust.expectedReaderSessionLogin!==e.P6_PHASE7_PRIVATE_REVIEW_READER_LOGIN)hold("EXACT_DIRECT_RESTRICTED_READERS");
 const reader=new Client({connectionString:readUrl.toString(),connectionTimeoutMillis:8000,query_timeout:25000}),publisher=new Client({connectionString:pubUrl.toString(),connectionTimeoutMillis:8000,query_timeout:35000});
 try{
  await reader.connect();await reader.query("SET ROLE phase6_private_frozen_reader_v39");
  await publisher.connect();await publisher.query("SET ROLE phase6_private_frozen_publisher_v39");
  const result=await publishP6OneConditionalPost({resources:r,readerClient:reader,publisherClient:publisher,trust,authority,runDayIndex:Number(e.P6_CONDITIONAL_POST_DAY),
   sourceQuerySha256:e.P6_CONDITIONAL_POST_SOURCE_QUERY_SHA256!,prePacketSha256:e.P6_CONDITIONAL_POST_PRE_PACKET_SHA256||undefined,githubRunId:e.GITHUB_RUN_ID!,
   readStandaloneReview:taskDigests=>readStandaloneReview(local,reader,Number(e.P6_CONDITIONAL_POST_DAY),taskDigests)});
  await admitConditionalCommission(e,true);
  const receipt={schema:"v39.phase5b.conditional-post-publication-readback.v1",repository:e.GITHUB_REPOSITORY!,headSha:e.GITHUB_SHA!,runId:e.GITHUB_RUN_ID!,runAttempt:1,...result};
  if(!e.RUNNER_TEMP||!lstatSync(e.RUNNER_TEMP).isDirectory())hold("ARTIFACT_DIRECTORY");
  writeFileSync(join(e.RUNNER_TEMP!,"conditional-post-publication.json"),JSON.stringify(receipt)+"\n",{flag:"wx",mode:0o600});
  return {status:result.status,providerCalls:0,paidReservations:0,phase6PaidGo:false};
 }finally{await Promise.allSettled([r.close(),reader.end(),publisher.end()])}
}
if(process.argv[1]?.endsWith("v39_phase6_conditional_post_producer_v39.ts"))runP6ConditionalPostProducer(process.env).then(x=>console.log(JSON.stringify(x))).catch(error=>{console.error(JSON.stringify(postDiagnostic("CONDITIONAL_POST",error)));console.error("HOLD_P6_CONDITIONAL_POST_PRODUCER_REDACTED_NO_REPLAY");process.exitCode=2});
