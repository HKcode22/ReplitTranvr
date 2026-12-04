/** Explicit one-query protected publisher. Never dispatches a paid child;
 * its exact signed route is reviewed by the existing bounded owner path. */
import {createHash,createPrivateKey,createPublicKey} from "node:crypto";
import {Client} from "pg";
import {writeFileSync,lstatSync} from "node:fs";
import {join} from "node:path";
import {admitConditionalCommission} from "./v39_phase5b_conditional_post_commission_v39";
import {readP6StablePostTrust} from "../server/lib/disruption/phase6StoredSourceRuntimeTrust_v39.mjs";
import {checkedP6T24TlsUrl} from "./v39_phase6_private_t24_restartable_enrollment_v39.mjs";
import {verifyP6NativePostDelegation} from "../server/lib/disruption/phase6NativePostSignedPublication_v39.mjs";
import {openP6ConditionalPostReadResources} from "../server/lib/disruption/phase6ConditionalScheduleProtectedRuntime_v39";
import {publishP6OneConditionalPost} from "../server/lib/disruption/phase6ConditionalPostSignedPublication_v39";
import type {P6StandaloneT6PreReviewWire,P6StandaloneT6ScheduleReceiptTrust} from "../server/lib/disruption/phase6StandaloneT6ScheduleReceipts_v39";
const hold=(s:string):never=>{throw Error("HOLD_P6_CONDITIONAL_POST_PRODUCER_"+s)};
const key=(raw:string|undefined)=>{const b=Buffer.from(raw??"","base64");try{if(!raw||raw.length>12000||b.toString("base64")!==raw)return hold("KEY");return createPrivateKey(b)}finally{b.fill(0)}};
const sha=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
function standaloneReview(e:NodeJS.ProcessEnv,compiled:ReturnType<typeof openP6ConditionalPostReadResources>["compiled"]){
 const names=["P6_STANDALONE_T6_SCHEDULE_POLICY_BASE64","P6_STANDALONE_T6_SCHEDULE_POLICY_SHA256","P6_STANDALONE_T6_PRE_REVIEW_BASE64"],values=names.map(k=>e[k]);
 if(values.every(x=>!x))return undefined;
 if(values.some(x=>!x))hold("INCOMPLETE_EXISTING_STANDALONE_PRE_REVIEW");
 const [policy64,policySha,review64]=values as [string,string,string],policyBytes=Buffer.from(policy64,"base64"),reviewBytes=Buffer.from(review64,"base64"),
  public64=e.P6_PHASE7_PRE_PROOF_REVIEWER_PUBLIC_KEY_BASE64??"",publicBytes=Buffer.from(public64,"base64");
 if(policy64.length>22000||policyBytes.length<100||policyBytes.length>16000||policyBytes.toString("base64")!==policy64||sha(policyBytes)!==policySha||
  review64.length>24000||reviewBytes.length<100||reviewBytes.length>18000||reviewBytes.toString("base64")!==review64||
  !public64||public64.length>4096||publicBytes.toString("base64")!==public64)hold("BOUNDED_STANDALONE_PRE_REVIEW_BYTES");
 let preReviewWire:P6StandaloneT6PreReviewWire,independentReviewerPublicKeyPem:string;
 try{preReviewWire=JSON.parse(reviewBytes.toString("utf8"));independentReviewerPublicKeyPem=createPublicKey(publicBytes).export({format:"pem",type:"spki"}).toString();}
 catch{return hold("STANDALONE_PRE_REVIEW_PUBLIC_WIRE");}
 if(createPublicKey(independentReviewerPublicKeyPem).asymmetricKeyType!=="ed25519")hold("STANDALONE_REVIEWER_KEY_TYPE");
 const trust:P6StandaloneT6ScheduleReceiptTrust={policyBytes,expectedPolicySha256:policySha,prePublicKeyPem:compiled.trust.prePublicKeyPem,
  postPublicKeyPem:compiled.trust.postPublicKeyPem,independentReviewerPublicKeyPem};
 return {trust,preReviewWire,independentReviewerPublicKeyPem};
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
   readStandaloneReview:()=>standaloneReview(e,r.compiled)});
  await admitConditionalCommission(e,true);
  const receipt={schema:"v39.phase5b.conditional-post-publication-readback.v1",repository:e.GITHUB_REPOSITORY!,headSha:e.GITHUB_SHA!,runId:e.GITHUB_RUN_ID!,runAttempt:1,...result};
  if(!e.RUNNER_TEMP||!lstatSync(e.RUNNER_TEMP).isDirectory())hold("ARTIFACT_DIRECTORY");
  writeFileSync(join(e.RUNNER_TEMP!,"conditional-post-publication.json"),JSON.stringify(receipt)+"\n",{flag:"wx",mode:0o600});
  return {status:result.status,providerCalls:0,paidReservations:0,phase6PaidGo:false};
 }finally{await Promise.allSettled([r.close(),reader.end(),publisher.end()])}
}
if(process.argv[1]?.endsWith("v39_phase6_conditional_post_producer_v39.ts"))runP6ConditionalPostProducer(process.env).then(x=>console.log(JSON.stringify(x))).catch(()=>{console.error("HOLD_P6_CONDITIONAL_POST_PRODUCER_REDACTED_NO_REPLAY");process.exitCode=2});
