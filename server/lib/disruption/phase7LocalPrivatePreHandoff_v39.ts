import {p6ReviewedPolicyMatchesRuntime} from "./phase6ReviewedRuntimeCode_v39.mjs";
/** Same reviewed, ephemeral GitHub runner, separate role processes.
 * Exact prospective permits traverse only a mode-0600 local Unix socket,
 * never GitHub outputs/artifacts, argv, public logs or another DB source
 * archive. This is process-scoped credential separation, NOT isolation
 * against a compromised runner/OS user. Production requires explicit
 * owner approval of this trust boundary. No provider request here. */
import {createServer,createConnection,type Socket} from "node:net";
import {spawn} from "node:child_process";
import {chmodSync,lstatSync,mkdirSync,realpathSync,unlinkSync} from "node:fs";
import {join} from "node:path";
import {hashPhase7DurableCandidate} from "./phase7DurableDerivedBundleCandidate_v39";
import type {P5Stage14SingleFlightPrePermit} from "./phase5V0079SingleBoundFlightPreWriter_v39";
import type {P7Wire} from "./phase7PrivateSignedReviewTransport_v39";
import type {P5ConditionalReviewPageWire,P5StandaloneT6FinalPage,P5StandaloneT6IndependentRow,P5StandaloneT6PublicationRow,P5ConditionalLaterReviewDiagnostics} from "./phase5ConditionalPrePermitPreparation_v39";
import type {P6StandaloneT6PreReviewWire,P6StandaloneT6IndependentReviews} from "./phase6StandaloneT6ScheduleReceipts_v39";
import {isP7StandaloneConditionalT6} from "./phase7SignedPreFieldProof_v39";
const H=/^[a-f0-9]{64}$/,C=/^[a-f0-9]{40}$/,GH=/^[0-9]{5,25}$/;
const hold=(s:string):never=>{throw Error("HOLD_P7_LOCAL_PRE_HANDOFF_"+s);};
const exact=(v:unknown,keys:string[])=>!!v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const sha=(x:unknown):x is string=>typeof x==="string"&&H.test(x);
const key=hashPhase7DurableCandidate;
const MAX_FRAME=24*1024*1024,MAX_PAGE=96,MAX_REQUESTS=128,MAX_CONDITIONAL_PROOF=4*1024*1024;
export type P7LocalPreRole="lane"|"proof"|"publisher";
export type P7LocalPreOp="ready"|"stop"|"issue_lane"|"issue_proof"|"publish_lane"|"publish_proof"|"issue_conditional_t24_review"|"issue_conditional_later_review"|"issue_standalone_independent"|"issue_standalone_pre"|"publish_standalone_pre";
export type P7LocalPreScope={codeSha:string;runId:string;runDayIndex:number;queryDigestSha256:string;manifestSha256:string;rightsSha256:string;releaseSha256:string;providerContractSha256:string};
type WireRow={permitSha256:string;wire:P7Wire};
export type P7ConditionalT24ReviewRequest={anchor:{sourceGithubRunId:string;populationQueryId:string;responseSha256:string};flightInstanceIds:string[]};
export type P7ConditionalLaterReviewRequest=P7ConditionalT24ReviewRequest&{horizon:"T-6h"|"T-90m"};
type P7StandaloneLocalRequest={page:P5StandaloneT6FinalPage;independent?:P5StandaloneT6IndependentRow[]}|{publications:P5StandaloneT6PublicationRow[]};
type P7StandaloneLocalResponse={independent:P5StandaloneT6IndependentRow[]}|{publications:P5StandaloneT6PublicationRow[]};
export type P7LocalPreRequest={schema:"v39.phase7.local-pre-handoff-request.v1";scope:P7LocalPreScope;op:P7LocalPreOp;permits:P5Stage14SingleFlightPrePermit[];wires:WireRow[];conditionalSourceProof?:unknown;conditionalT24Review?:P7ConditionalT24ReviewRequest;conditionalLaterReview?:P7ConditionalLaterReviewRequest;standalone?:P7StandaloneLocalRequest;requestSha256:string};
type OK={schema:"v39.phase7.local-pre-handoff-response.v1";requestSha256:string;ok:true;wires:WireRow[];committedCount:number;conditionalReviewWire?:P5ConditionalReviewPageWire|null;conditionalLaterReviewWire?:P5ConditionalReviewPageWire|null;conditionalLaterReviewDiagnostics?:P5ConditionalLaterReviewDiagnostics;standalone?:P7StandaloneLocalResponse};
type Bad={schema:"v39.phase7.local-pre-handoff-response.v1";requestSha256:string;ok:false};
type Response=OK|Bad;
type Payload={wires:WireRow[];committedCount:number;conditionalReviewWire?:P5ConditionalReviewPageWire|null;conditionalLaterReviewWire?:P5ConditionalReviewPageWire|null;conditionalLaterReviewDiagnostics?:P5ConditionalLaterReviewDiagnostics;standalone?:P7StandaloneLocalResponse};
const ops:Record<P7LocalPreRole,readonly P7LocalPreOp[]>={lane:["issue_lane","issue_conditional_t24_review","issue_conditional_later_review","issue_standalone_pre"],proof:["issue_proof","issue_standalone_independent"],publisher:["publish_lane","publish_proof","publish_standalone_pre"]};
function scopeValid(s:P7LocalPreScope){
 if(!exact(s,["codeSha","runId","runDayIndex","queryDigestSha256","manifestSha256","rightsSha256","releaseSha256","providerContractSha256"])||
  !C.test(s.codeSha)||!GH.test(s.runId)||!Number.isSafeInteger(s.runDayIndex)||s.runDayIndex<1||s.runDayIndex>31||
  ![s.queryDigestSha256,s.manifestSha256,s.rightsSha256,s.releaseSha256,s.providerContractSha256].every(sha))hold("SCOPE");
}
export function readP7LocalPreScope(env:NodeJS.ProcessEnv):P7LocalPreScope{
 if(env.GITHUB_ACTIONS!=="true"||env.GITHUB_REPOSITORY!=="HKcode22/ReplitTranvr"||env.GITHUB_REF!=="refs/heads/main"||
  env.GITHUB_EVENT_NAME!=="workflow_dispatch"||env.GITHUB_RUN_ATTEMPT!=="1"||
  env.GITHUB_WORKFLOW_REF!=="HKcode22/ReplitTranvr/.github/workflows/phase5-one-signed-day-source-child-dispatch.yml@refs/heads/main"||
  !p6ReviewedPolicyMatchesRuntime(env,env.V39_P5_APPROVED_CODE_SHA)||env.P6_PHASE7_PRE_SAME_RUNNER_HANDOFF_APPROVED!=="1"||
  env.ADB_AUTO_COLLECT!=="0"||env.V39_PHASE6_PROCESS_ARMED!=="0"||env.NODE_TLS_REJECT_UNAUTHORIZED==="0"||
  [env.AERODATABOX_API_KEY,env.RAPIDAPI_KEY,env.AERODATABOX_WEBHOOK_SECRET,env.DATABASE_URL,env.V39_DATABASE_RUNTIME_URL].some(Boolean))hold("PROTECTED_NO_PROVIDER_SCOPE");
 const s={codeSha:env.GITHUB_SHA??"",runId:env.GITHUB_RUN_ID??"",runDayIndex:Number(env.P5_SOURCE_BATCH_RUN_DAY_INDEX),queryDigestSha256:env.P5_SOURCE_CHILD_EXPECTED_QUERY_DIGEST??"",manifestSha256:env.V39_P5_MANIFEST_SHA256??"",rightsSha256:env.V39_P5_RIGHTS_SHA256??"",releaseSha256:env.V39_P5_RELEASE_SHA256??"",providerContractSha256:env.V39_P5_PROVIDER_CONTRACT_SHA256??""};
 scopeValid(s);return Object.freeze(s);
}
function frame(x:unknown){
 const b=Buffer.from(JSON.stringify(x)+"\n","utf8");
 if(b.length>MAX_FRAME)hold("FRAME_BOUND");return b;
}
function permitKeys(permits:readonly P5Stage14SingleFlightPrePermit[],s:P7LocalPreScope){
 if(!Array.isArray(permits)||permits.length<1||permits.length>MAX_PAGE)hold("PAGE_BOUND");
 const keys=permits.map(p=>{
  if(!p||p.manifestSha256!==s.manifestSha256||p.expectedReviewedSourceRightsSha256!==s.rightsSha256||
   p.expectedReviewedReleaseSha256!==s.releaseSha256||p.expectedProviderContractSha256!==s.providerContractSha256||
   p.expectedGithubSourceRunId!==s.runId||p.runDayIndex!==s.runDayIndex||p.queryDigestSha256!==s.queryDigestSha256||
   !["T-24h","T-6h","T-90m"].includes(p.horizon)||!Number.isFinite(Date.parse(p.selectedTNativeUtc))||
   new Date(p.selectedTNativeUtc).toISOString()!==p.selectedTNativeUtc||Buffer.byteLength(JSON.stringify(p))>200000)hold("EXACT_PERMIT_SCOPE");
  return key(p);
 });
 if(new Set(keys).size!==keys.length)hold("DUPLICATE_PERMIT");return keys;
}
function checkWires(rows:readonly WireRow[],keys:string[]){
 if(!Array.isArray(rows)||rows.length!==keys.length||rows.some((r,i)=>!exact(r,["permitSha256","wire"])||r.permitSha256!==keys[i]||
  !exact(r.wire,["payloadBase64","signatureBase64"])||typeof r.wire.payloadBase64!=="string"||r.wire.payloadBase64.length<4||r.wire.payloadBase64.length>27000||
  typeof r.wire.signatureBase64!=="string"||!(/^[A-Za-z0-9+/]{86}==$/).test(r.wire.signatureBase64)))hold("EXACT_WIRE_SET");
}
function isConditionalPage(permits:readonly P5Stage14SingleFlightPrePermit[]){
 const n=permits.filter(p=>p.identityEvidenceTier==="CONDITIONAL_QUERY_FILTERED_SERVICE").length;
 if(n!==0&&n!==permits.length)hold("MIXED_IDENTITY_TIERS");
 return n>0;
}
export function makeP7LocalPreRequest(s:P7LocalPreScope,op:P7LocalPreOp,permits:readonly P5Stage14SingleFlightPrePermit[]=[],wires:readonly WireRow[]=[],conditionalSourceProof?:unknown,conditionalT24Review?:P7ConditionalT24ReviewRequest,conditionalLaterReview?:P7ConditionalLaterReviewRequest,standalone?:P7StandaloneLocalRequest):P7LocalPreRequest{
 const body={schema:"v39.phase7.local-pre-handoff-request.v1" as const,scope:s,op,permits:[...permits],wires:[...wires],...(conditionalSourceProof===undefined?{}:{conditionalSourceProof}),...(conditionalT24Review===undefined?{}:{conditionalT24Review}),...(conditionalLaterReview===undefined?{}:{conditionalLaterReview}),...(standalone===undefined?{}:{standalone})};
 const req={...body,requestSha256:key(body)};
 const transported=JSON.parse(frame(req).toString("utf8"));
 // JSON must not silently omit undefined fields or change the canonical
 // permit identity. Reject instead of reconstructing a different permit.
 validateP7LocalPreRequest(transported,s);
 if(key(transported.permits)!==key(permits))hold("TRANSPORT_BYTE_DRIFT");
 return transported;
}
export function validateP7LocalPreRequest(input:unknown,s:P7LocalPreScope,role?:P7LocalPreRole):asserts input is P7LocalPreRequest{
 scopeValid(s);
 const q=input as P7LocalPreRequest;
 const proofPresent=!!q&&Object.hasOwn(q,"conditionalSourceProof"),reviewPresent=!!q&&Object.hasOwn(q,"conditionalT24Review"),laterPresent=!!q&&Object.hasOwn(q,"conditionalLaterReview"),standalonePresent=!!q&&Object.hasOwn(q,"standalone");
 if(!exact(q,["schema","scope","op","permits","wires","requestSha256",...(proofPresent?["conditionalSourceProof"]:[]),...(reviewPresent?["conditionalT24Review"]:[]),...(laterPresent?["conditionalLaterReview"]:[]),...(standalonePresent?["standalone"]:[])])||q.schema!=="v39.phase7.local-pre-handoff-request.v1"||
  key(q.scope)!==key(s)||!sha(q.requestSha256)||!Array.isArray(q.permits)||!Array.isArray(q.wires))hold("REQUEST_SCOPE");
 const {requestSha256,...body}=q;if(key(body)!==requestSha256)hold("REQUEST_DIGEST");
 if(q.op==="ready"||q.op==="stop"){
  if(q.permits.length!==0||q.wires.length!==0||proofPresent||reviewPresent||laterPresent||standalonePresent)hold("CONTROL_SCOPE");return;
 }
 if(!["issue_lane","issue_proof","publish_lane","publish_proof","issue_conditional_t24_review","issue_conditional_later_review","issue_standalone_independent","issue_standalone_pre","publish_standalone_pre"].includes(q.op)||(role&&!ops[role].includes(q.op)))hold("ROLE_OPERATION");
 if(q.op==="issue_standalone_independent"||q.op==="issue_standalone_pre"||q.op==="publish_standalone_pre"){
  if(!standalonePresent||reviewPresent||laterPresent||q.wires.length)hold("STANDALONE_REQUEST_SCOPE");
  const v=q.standalone;
  if(q.op==="publish_standalone_pre"){
   if(proofPresent||q.permits.length||!exact(v,["publications"])||!v||!("publications" in v))return hold("STANDALONE_REQUEST_SCOPE");
   checkStandaloneRows(v.publications,"wire");if(!v.publications.length)hold("STANDALONE_REQUEST_SCOPE");
  }else{
   const pre=q.op==="issue_standalone_pre";
   if(!v||!("page" in v)||!exact(v,["page",...(pre?["independent"]:[])])||!proofPresent||
      !q.conditionalSourceProof||typeof q.conditionalSourceProof!=="object"||Array.isArray(q.conditionalSourceProof)||
      Buffer.byteLength(JSON.stringify(q.conditionalSourceProof))>MAX_CONDITIONAL_PROOF||!isConditionalPage(q.permits)||
      q.permits.some(p=>p.horizon!=="T-6h")||!q.permits.some(isP7StandaloneConditionalT6))return hold("STANDALONE_REQUEST_SCOPE");
   const ks=permitKeys(q.permits,s),page=v.page;
   if(!exact(page,["reviewWire","tasks"])||!page?.reviewWire||!Array.isArray(page.tasks)||page.tasks.length!==ks.length||
      !Array.isArray(page.reviewWire.page?.reviews)||page.reviewWire.page.reviews.length<ks.length||page.reviewWire.page.reviews.length>MAX_PAGE||
      new Set(page.tasks.map(t=>t.taskPacketSha256)).size!==ks.length||
      page.tasks.some((t,i)=>!exact(t,["permitSha256","taskPacketSha256","fieldProof"])||t.permitSha256!==ks[i]||!sha(t.taskPacketSha256)))return hold("STANDALONE_TASK_SET");
   const originalIds=page.reviewWire.page.reviews.map(r=>r?.flightInstanceId),selectedIds=new Set(q.permits.map(p=>p.flightInstanceId));
   const selectedOrder=originalIds.filter(id=>selectedIds.has(id));
   if(originalIds.some(id=>!/^leg:g5a:[a-f0-9]{64}$/.test(id??""))||new Set(originalIds).size!==originalIds.length||
      selectedOrder.length!==ks.length||selectedOrder.some((id,i)=>id!==q.permits[i].flightInstanceId))return hold("STANDALONE_TASK_SET");
   checkWires(page.tasks.map(t=>({permitSha256:t.permitSha256,wire:t.fieldProof})),ks);
   if(pre)checkStandaloneRows(v.independent,"reviews",page.tasks.filter((_,i)=>isP7StandaloneConditionalT6(q.permits[i])).map(t=>t.taskPacketSha256));
  }
  return;
 }
 if(standalonePresent)hold("STANDALONE_REQUEST_SCOPE");
 if(q.op==="issue_conditional_t24_review"||q.op==="issue_conditional_later_review"){
  const later=q.op==="issue_conditional_later_review",v=later?q.conditionalLaterReview:q.conditionalT24Review,a=v?.anchor,ids=v?.flightInstanceIds;
  if(reviewPresent===later||laterPresent!==later||!proofPresent||q.permits.length||q.wires.length||!exact(v,["anchor","flightInstanceIds",...(later?["horizon"]:[])])||
   (later&&!["T-6h","T-90m"].includes(q.conditionalLaterReview!.horizon))||
   !exact(a,["sourceGithubRunId","populationQueryId","responseSha256"])||a?.sourceGithubRunId!==s.runId||
   !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(a.populationQueryId)||!sha(a.responseSha256)||
   !Array.isArray(ids)||ids.length<1||ids.length>MAX_PAGE||new Set(ids).size!==ids.length||
   ids.some(id=>!/^leg:g5a:[a-f0-9]{64}$/.test(id))||
   !q.conditionalSourceProof||typeof q.conditionalSourceProof!=="object"||Array.isArray(q.conditionalSourceProof)||
   Buffer.byteLength(JSON.stringify(q.conditionalSourceProof))>MAX_CONDITIONAL_PROOF)hold("CONDITIONAL_REVIEW_REQUEST_SCOPE");
  return;
 }
 if(reviewPresent||laterPresent)hold("CONDITIONAL_REVIEW_REQUEST_SCOPE");
 const ks=permitKeys(q.permits,s),conditional=isConditionalPage(q.permits);
 if(proofPresent!==(conditional&&q.op.startsWith("issue"))||proofPresent&&(!q.conditionalSourceProof||typeof q.conditionalSourceProof!=="object"||Array.isArray(q.conditionalSourceProof)||Buffer.byteLength(JSON.stringify(q.conditionalSourceProof))>MAX_CONDITIONAL_PROOF))hold("CONDITIONAL_INSTRUCTION_SCOPE");
 if(q.op.startsWith("publish"))checkWires(q.wires,ks);else if(q.wires.length)hold("SIGNER_NO_CALLER_WIRE");
}
function checkStandaloneRows(rows:unknown,kind:"reviews"|"wire",allowed?:readonly string[]){
 const signed=(w:any)=>exact(w,["bodyBase64","signatureBase64"])&&typeof w.bodyBase64==="string"&&w.bodyBase64.length>=100&&w.bodyBase64.length<=32768&&
   typeof w.signatureBase64==="string"&&/^[A-Za-z0-9+/]{86}==$/.test(w.signatureBase64);
 const reviews=(w:P6StandaloneT6IndependentReviews)=>exact(w,["sourceFreezeWire","missingT24Wire"])&&signed(w.sourceFreezeWire)&&signed(w.missingT24Wire);
 if(!Array.isArray(rows)||rows.length>MAX_PAGE||new Set(rows.map(r=>r?.taskPacketSha256)).size!==rows.length||
    rows.some(r=>!exact(r,["taskPacketSha256",kind])||!sha(r.taskPacketSha256)||(allowed&&!allowed.includes(r.taskPacketSha256))||
      (kind==="reviews"?!reviews(r.reviews):!exact(r.wire,["preWire","independentReviews"])||!signed((r.wire as P6StandaloneT6PreReviewWire).preWire)||!reviews(r.wire.independentReviews))))
  hold("STANDALONE_WIRE_SET");
}
function validateResponse(raw:unknown,q:P7LocalPreRequest):OK{
 const x=raw as Response;
 if(!x||x.schema!=="v39.phase7.local-pre-handoff-response.v1"||x.requestSha256!==q.requestSha256||x.ok!==true||
  !exact(x,["schema","requestSha256","ok","wires","committedCount",...(q.op==="issue_conditional_t24_review"?["conditionalReviewWire"]:q.op==="issue_conditional_later_review"?["conditionalLaterReviewWire",...(Object.hasOwn(x,"conditionalLaterReviewDiagnostics")?["conditionalLaterReviewDiagnostics"]:[])]:q.op==="issue_standalone_independent"||q.op==="issue_standalone_pre"?["standalone"]:[])]))return hold("REMOTE_HOLD_NO_REPLAY");
 if(q.op==="issue_standalone_independent"||q.op==="issue_standalone_pre"){
  const v=q.standalone,pre=q.op==="issue_standalone_pre",out=x.standalone;
  if(!v||!("page" in v)||x.committedCount!==0||!Array.isArray(x.wires)||x.wires.length||!out||
     !exact(out,[pre?"publications":"independent"]))return hold("STANDALONE_RESPONSE_SCOPE");
  if(pre){
   // The final independent lane read can positively censor elapsed peers
   // after the earlier review. Accept only its exact surviving subset;
   // foreign/duplicate/malformed rows still fail and no receipt is invented.
   if(!("publications" in out)||!v.independent)return hold("STANDALONE_RESPONSE_SCOPE");
   checkStandaloneRows(out.publications,"wire",v.independent.map(r=>r.taskPacketSha256));
  }else{
   if(!("independent" in out))return hold("STANDALONE_RESPONSE_SCOPE");
   checkStandaloneRows(out.independent,"reviews",v.page.tasks.filter((_,i)=>isP7StandaloneConditionalT6(q.permits[i])).map(t=>t.taskPacketSha256));
  }
 }else if(q.op==="publish_standalone_pre"){
  const v=q.standalone;
  if(!v||!("publications" in v)||!Array.isArray(x.wires)||x.wires.length||x.committedCount!==v.publications.length)return hold("STANDALONE_PUBLICATION_DENOMINATOR");
 }else if(q.op==="issue_conditional_t24_review"){
  const w=x.conditionalReviewWire,v=q.conditionalT24Review;
  if(!v||x.committedCount!==0||!Array.isArray(x.wires)||x.wires.length||w===undefined)return hold("CONDITIONAL_REVIEW_RESPONSE_SCOPE");
  if(w!==null&&(!exact(w,["page","signatureBase64"])||!(/^[A-Za-z0-9+/]{86}==$/).test(w.signatureBase64)||
   !w.page||w.page.schema!=="v39.phase5.conditional-pre-external-review-page.v1"||w.page.horizon!=="T-24h"||
   w.page.sourceGithubRunId!==v.anchor.sourceGithubRunId||w.page.populationQueryId!==v.anchor.populationQueryId||
   w.page.responseSha256!==v.anchor.responseSha256||w.page.queryDigestSha256!==q.scope.queryDigestSha256||
   w.page.runDayIndex!==q.scope.runDayIndex||w.page.manifestSha256!==q.scope.manifestSha256||w.page.rightsSha256!==q.scope.rightsSha256||
   !Array.isArray(w.page.reviews)||w.page.reviews.length<1||w.page.reviews.length>v.flightInstanceIds.length||
   new Set(w.page.reviews.map(r=>r.flightInstanceId)).size!==w.page.reviews.length||
   w.page.reviews.some((r,i)=>!v.flightInstanceIds.includes(r.flightInstanceId)||
    (i>0&&v.flightInstanceIds.indexOf(w.page.reviews[i-1].flightInstanceId)>=v.flightInstanceIds.indexOf(r.flightInstanceId)))))hold("CONDITIONAL_REVIEW_RESPONSE_SCOPE");
 }else if(q.op==="issue_conditional_later_review"){
  const v=q.conditionalLaterReview,w=x.conditionalLaterReviewWire;
  if(!v||x.committedCount!==0||!Array.isArray(x.wires)||x.wires.length||w===undefined)return hold("CONDITIONAL_LATER_RESPONSE_SCOPE");
  if(w!==null&&(!exact(w,["page","signatureBase64"])||!(/^[A-Za-z0-9+/]{86}==$/).test(w.signatureBase64)||
   !w.page||w.page.schema!=="v39.phase5.conditional-pre-external-review-page.v1"||w.page.horizon!==v.horizon||
   w.page.sourceGithubRunId!==v.anchor.sourceGithubRunId||w.page.populationQueryId!==v.anchor.populationQueryId||w.page.responseSha256!==v.anchor.responseSha256||
   w.page.queryDigestSha256!==q.scope.queryDigestSha256||w.page.runDayIndex!==q.scope.runDayIndex||w.page.manifestSha256!==q.scope.manifestSha256||w.page.rightsSha256!==q.scope.rightsSha256||
   !Array.isArray(w.page.reviews)||w.page.reviews.length<1||w.page.reviews.length>v.flightInstanceIds.length||
   new Set(w.page.reviews.map(r=>r.flightInstanceId)).size!==w.page.reviews.length||
   w.page.reviews.some(r=>!v.flightInstanceIds.includes(r.flightInstanceId))))hold("CONDITIONAL_LATER_RESPONSE_SCOPE");
 }else if(q.op.startsWith("issue")){
  checkWires(x.wires,permitKeys(q.permits,q.scope));if(x.committedCount!==0)hold("ISSUER_WROTE");
 }else if(q.op.startsWith("publish")){
  if(!Array.isArray(x.wires)||x.wires.length!==0||x.committedCount!==q.permits.length)hold("PUBLICATION_DENOMINATOR");
 }else if(!Array.isArray(x.wires)||x.wires.length!==0||x.committedCount!==0)hold("CONTROL_RESPONSE");
 return x;
}
export function readP7BoundedLocalFrame(socket:Socket,timeoutMs:number):Promise<unknown>{
 return new Promise((resolve,reject)=>{
  let parts:Buffer[]=[],size=0,finished=false;
  const timer=setTimeout(()=>finish(new Error("HOLD_P7_LOCAL_PRE_HANDOFF_TIMEOUT_NO_REPLAY")),timeoutMs);
  function cleanup(){clearTimeout(timer);socket.off("data",data);socket.off("error",err);socket.off("end",end);socket.off("close",end);parts=[];}
  function finish(e?:Error,v?:unknown){if(finished)return;finished=true;cleanup();if(e)reject(e);else resolve(v);}
  function err(){finish(new Error("HOLD_P7_LOCAL_PRE_HANDOFF_SOCKET_NO_REPLAY"));}
  function end(){finish(new Error("HOLD_P7_LOCAL_PRE_HANDOFF_TRUNCATED_NO_REPLAY"));}
  function data(b:Buffer){size+=b.length;if(size>MAX_FRAME){err();return;}const idx=b.indexOf(10);
   if(idx>=0&&idx!==b.length-1){err();return;}
   parts.push(b);if(idx<0)return;
   try{const value=JSON.parse(Buffer.concat(parts,size).toString("utf8"));socket.pause();finish(undefined,value);}catch{err();}
  }
  socket.on("data",data);socket.once("error",err);socket.once("end",end);socket.once("close",end);socket.resume();
 });
}
export async function callP7LocalPreRole(path:string,q:P7LocalPreRequest,timeoutMs=240000){
 if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>240000)hold("TIME_BOUND");
 const socket=createConnection({path});socket.on("error",()=>{}); // never print route/bytes
 try{
  const reading=readP7BoundedLocalFrame(socket,timeoutMs);
  socket.write(frame(q));
  return validateResponse(await reading,q);
 }finally{socket.destroy();}
}
export async function listenP7LocalPreRole(input:{path:string;role:P7LocalPreRole;scope:P7LocalPreScope;handler:(q:P7LocalPreRequest)=>Promise<Payload>;onFatal?:()=>void;maxLifetimeMs?:number}){
 const {path,role,scope,handler}=input;scopeValid(scope);
 if(!Object.hasOwn(ops,role)||typeof handler!=="function")hold("ROLE");
 const seen=new Set<string>(),seenConditionalPermits=new Set<string>();let busy=false,closed=false;const sockets=new Set<Socket>();
 let resolveClosed!:()=>void;const closedPromise=new Promise<void>(resolve=>{resolveClosed=resolve});

 const server=createServer({allowHalfOpen:true},socket=>{
  sockets.add(socket);socket.on("error",()=>{});socket.once("close",()=>sockets.delete(socket));
  if(busy||closed){socket.destroy();return;}busy=true;
  let req:P7LocalPreRequest|undefined;
  void (async()=>{
   try{
    const raw=await readP7BoundedLocalFrame(socket,15000);validateP7LocalPreRequest(raw,scope,role);req=raw;
    let payload:Payload={wires:[],committedCount:0};
    if(req.op!=="ready"&&req.op!=="stop"){
     if(seen.size>=MAX_REQUESTS||seen.has(req.requestSha256))hold("DUPLICATE_OR_MAX_REQUESTS_NO_REPLAY");
     if(req.op==="issue_conditional_t24_review"||req.op==="issue_conditional_later_review"){
      const ids=req.op==="issue_conditional_later_review"?req.conditionalLaterReview!.flightInstanceIds:req.conditionalT24Review!.flightInstanceIds;
      const keys=ids.map(id=>req!.op+":"+id);
      if(keys.some(k=>seenConditionalPermits.has(k)))hold("DUPLICATE_CONDITIONAL_PERMIT_NO_REPLAY");
      for(const k of keys)seenConditionalPermits.add(k);
     }else if(isConditionalPage(req.permits)){
      const keys=req.permits.map(p=>req!.op+":"+key(p));
      if(keys.some(k=>seenConditionalPermits.has(k)))hold("DUPLICATE_CONDITIONAL_PERMIT_NO_REPLAY");
      for(const k of keys)seenConditionalPermits.add(k);
     }
     seen.add(req.requestSha256);
     // The caller has a 240s bound. A timed-out publisher is an ambiguous
     // outcome: terminate this endpoint, never accept another request.
     let deadline:ReturnType<typeof setTimeout>|undefined;
     try{payload=await Promise.race([handler(req),new Promise<Payload>((_,reject)=>{deadline=setTimeout(()=>reject(new Error("WORKER_DEADLINE")),230000);})]);}
     catch(e){if((e as Error)?.message==="WORKER_DEADLINE"){void close().finally(()=>input.onFatal?.());return;}throw e;}
     finally{if(deadline)clearTimeout(deadline);}

    }
    const response:OK={schema:"v39.phase7.local-pre-handoff-response.v1",requestSha256:req.requestSha256,ok:true,...payload};
    validateResponse(response,req);
    if(req.op==="stop"){socket.end(frame(response),()=>{void close()});}
    else socket.end(frame(response));
   }catch{
    if(req)socket.end(frame({schema:"v39.phase7.local-pre-handoff-response.v1",requestSha256:req.requestSha256,ok:false}));
    else socket.destroy();
   }finally{busy=false;}
  })();
 });
 server.maxConnections=2;
 const close=async()=>{
  if(closed)return;closed=true;clearTimeout(lifetime);
  for(const s of sockets)s.destroy();
  await new Promise<void>(resolve=>server.close(()=>resolve()));
  try{if(lstatSync(path).isSocket())unlinkSync(path);}catch{}
  resolveClosed();
 };
 let lifetime:ReturnType<typeof setTimeout>;
 await new Promise<void>((resolve,reject)=>{server.once("error",reject);server.listen(path,()=>{server.off("error",reject);resolve();});});
 chmodSync(path,0o600);
 lifetime=setTimeout(()=>{void close().finally(()=>input.onFatal?.());},input.maxLifetimeMs??150*60000);
 server.on("error",()=>{void close().finally(()=>input.onFatal?.());});
 return {close,closed:closedPromise};
}
/** Existing private runner scratch directory, not a storage channel. No
 * permits/wires/credentials in files. Socket paths contain only GH run id. */
export function p7LocalPreSocketPaths(env:NodeJS.ProcessEnv,create:boolean){
 const scope=readP7LocalPreScope(env),tmp=env.RUNNER_TEMP??"";
 if(!tmp||realpathSync(tmp)!==tmp)hold("RUNNER_DIRECTORY");
 const dir=join(tmp,"p7-pre-"+scope.runId);
 if(create){try{mkdirSync(dir,{mode:0o700});}catch(e){if((e as NodeJS.ErrnoException).code!=="EEXIST")throw e;}}
 const st=lstatSync(dir);
 if(!st.isDirectory()||st.isSymbolicLink()||st.uid!==process.getuid?.()||(st.mode&0o077)!==0||realpathSync(dir)!==dir)hold("PRIVATE_SOCKET_DIRECTORY");
 const roles={lane:join(dir,"lane.sock"),proof:join(dir,"proof.sock"),publisher:join(dir,"publisher.sock")};
 if(Object.values(roles).some(p=>Buffer.byteLength(p)>100))hold("SOCKET_PATH_BOUND");
 return {scope,dir,roles};
}
// Diagnostic-only projection; not an independent signature or admission decision.
const laterCustodyReasons=["T24_PERSISTED_AND_SEPARATE_RECEIPT_MATCH_REVIEW_REQUIRED","T24_ABSENT_AFTER_CUTOFF_SEPARATE_MISSINGNESS_REVIEW_REQUIRED","T24_NOT_YET_DUE_NO_MISSINGNESS_CLAIM","T24_EXISTS_PRIVATE_RECEIPT_UNAVAILABLE","T24_PARTIAL_OR_AMBIGUOUS_NO_REPLAY","T24_RECEIPT_OR_NATIVE_ANCHOR_MISMATCH","T24_PRIVATE_CUSTODY_INVALID_OR_EXPIRED_UNRESOLVED","T24_SIGNED_WITNESS_BINDING_UNAVAILABLE","POST_T24_WITNESS_WINDOW_ELAPSED_UNRESOLVED","LATER_REVIEW_LEAD_MISSED_CENSOR","CONDITIONAL_CURRENT_SOURCE_MEMBER_NOT_MATCHED"];
const laterHeldReasons=["sourceOrTimingNotEligible","outsideReviewWindow","sourceOrPolicyExpiry","missingT24WithoutStandalone","standaloneT24NotYetDue","otherWitnessHold"];
export function projectP7ConditionalLaterDiagnostics(value:unknown,requested:number,reviewed:number):P5ConditionalLaterReviewDiagnostics|null{
 const screenPresent=!!value&&typeof value==="object"&&Object.hasOwn(value,"sourceTimingScreen");
 if(!exact(value,["requestedCount","reviewedCount","custodyCounts","heldCounts",...(screenPresent?["sourceTimingScreen"]:[])]))return null;
 const d=value as P5ConditionalLaterReviewDiagnostics;
 if(!Number.isSafeInteger(requested)||requested<1||requested>MAX_PAGE||!Number.isSafeInteger(reviewed)||reviewed<0||reviewed>requested||d.requestedCount!==requested||d.reviewedCount!==reviewed)return null;
 const bounded=(o:unknown,allowed:string[],total:number,all:boolean)=>{
  if(!o||typeof o!=="object"||Array.isArray(o))return false;
  const entries=Object.entries(o);
  return (!all||entries.length===allowed.length)&&entries.every(([k,v])=>allowed.includes(k)&&typeof v==="number"&&Number.isSafeInteger(v)&&v>=0&&v<=requested)&&entries.reduce((n,[,v])=>n+Number(v),0)===total;
 };
 if(!bounded(d.custodyCounts,laterCustodyReasons,requested,false)||!bounded(d.heldCounts,laterHeldReasons,requested-reviewed,true))return null;
 const screen=d.sourceTimingScreen;
 if(screenPresent){
  const fields=["screenedCount","boundAfterCutoff","cutoffAtOrAfterExpiry","stalenessExceeded","cutoffElapsed",
   "leadOnlyHoldCount","eligibleAtCurrentLead","eligibleAt900","eligibleAt600","eligibleAt300"] as const;
  if(!screen||!exact(screen,["currentLeadSeconds",...fields])||
   !Number.isSafeInteger(screen.currentLeadSeconds)||(screen.currentLeadSeconds!==300&&screen.currentLeadSeconds<900)||screen.currentLeadSeconds>3600||
   !fields.every(k=>Number.isSafeInteger(screen[k])&&screen[k]>=0&&screen[k]<=2500))return null;
  const fixed=screen.boundAfterCutoff+screen.cutoffAtOrAfterExpiry+screen.stalenessExceeded+screen.cutoffElapsed;
  if(fixed+screen.leadOnlyHoldCount+screen.eligibleAtCurrentLead!==screen.screenedCount||
   (screen.currentLeadSeconds===300?screen.eligibleAtCurrentLead!==screen.eligibleAt300:
     screen.eligibleAtCurrentLead>screen.eligibleAt900||(screen.currentLeadSeconds===900&&screen.eligibleAtCurrentLead!==screen.eligibleAt900))||
   screen.eligibleAt900>screen.eligibleAt600||screen.eligibleAt600>screen.eligibleAt300||
   screen.eligibleAt300>screen.screenedCount-fixed)return null;
 }
 return {requestedCount:requested,reviewedCount:reviewed,custodyCounts:{...d.custodyCounts},heldCounts:{...d.heldCounts},
  ...(screenPresent&&screen?{sourceTimingScreen:{...screen}}:{})};
}
export function openP7LocalPrivatePreHandoff(input:{scope:P7LocalPreScope;paths:Record<P7LocalPreRole,string>;readStored:(p:readonly P5Stage14SingleFlightPrePermit[])=>Promise<Map<string,P7Wire>>;readConditionalInstructionProof?:(p:Readonly<P5Stage14SingleFlightPrePermit>)=>Promise<unknown>;readConditionalT24ReviewInstructionProof?:(a:P7ConditionalT24ReviewRequest["anchor"])=>Promise<unknown>;readConditionalLaterReviewInstructionProof?:(request:P7ConditionalLaterReviewRequest)=>Promise<unknown>;onConditionalLaterReviewDiagnostics?:(d:P5ConditionalLaterReviewDiagnostics)=>void;call?:typeof callP7LocalPreRole}){
 const {scope,paths,readStored}=input,call=input.call??callP7LocalPreRole;
 scopeValid(scope);
 return {async readConditionalT24Review(request:P7ConditionalT24ReviewRequest){
  if(!input.readConditionalT24ReviewInstructionProof)return hold("CONDITIONAL_REVIEW_INSTRUCTION_SCOPE");
  const proof=await input.readConditionalT24ReviewInstructionProof(request.anchor);
  const q=makeP7LocalPreRequest(scope,"issue_conditional_t24_review",[],[],proof,request);
  const got=await call(paths.lane,q);
  return validateResponse(got,q).conditionalReviewWire??null;
 },async readConditionalLaterReview(request:P7ConditionalLaterReviewRequest){
  if(!input.readConditionalLaterReviewInstructionProof)return hold("CONDITIONAL_LATER_REVIEW_INSTRUCTION_SCOPE");
  const proof=await input.readConditionalLaterReviewInstructionProof(request);
  const q=makeP7LocalPreRequest(scope,"issue_conditional_later_review",[],[],proof,undefined,request);
  const got=await call(paths.lane,q);
  const response=validateResponse(got,q),wire=response.conditionalLaterReviewWire!;
  const summary=projectP7ConditionalLaterDiagnostics(response.conditionalLaterReviewDiagnostics,request.flightInstanceIds.length,wire?.page.reviews.length??0);
  // Missing or invalid diagnostic counts must never veto a valid signed review.
  // Observability must not discard a validated review or provoke a replay.
   if(summary){try{input.onConditionalLaterReviewDiagnostics?.(summary);}catch{/* optional diagnostic sink only */}}
  return wire;
 },async publishStandaloneT6PreReviews(permits:readonly P5Stage14SingleFlightPrePermit[],page:P5StandaloneT6FinalPage){
  if(!permits.some(isP7StandaloneConditionalT6))return {committedCount:0};
  if(!input.readConditionalInstructionProof)hold("CONDITIONAL_INSTRUCTION_SCOPE");
  const proof=await input.readConditionalInstructionProof!(permits[0]);
  const independentRequest=makeP7LocalPreRequest(scope,"issue_standalone_independent",permits,[],proof,undefined,undefined,{page});
  const independentResponse=validateResponse(await call(paths.proof,independentRequest),independentRequest).standalone;
  if(!independentResponse||!("independent" in independentResponse))return hold("STANDALONE_RESPONSE_SCOPE");
  if(!independentResponse.independent.length)return {committedCount:0};
  const laneRequest=makeP7LocalPreRequest(scope,"issue_standalone_pre",permits,[],proof,undefined,undefined,{page,independent:independentResponse.independent});
  const laneResponse=validateResponse(await call(paths.lane,laneRequest),laneRequest).standalone;
  if(!laneResponse||!("publications" in laneResponse))return hold("STANDALONE_RESPONSE_SCOPE");
  // A positively authenticated empty final result is not a write attempt.
  // No empty publisher call, success claim for a receipt, or replay.
  if(!laneResponse.publications.length)return {committedCount:0};
  const publishRequest=makeP7LocalPreRequest(scope,"publish_standalone_pre",[],[],undefined,undefined,undefined,{publications:laneResponse.publications});
  const delivered=validateResponse(await call(paths.publisher,publishRequest),publishRequest);
  return {committedCount:delivered.committedCount};
 },async readExactPermitProofs(permits:readonly P5Stage14SingleFlightPrePermit[]){
  const ks=permitKeys(permits,scope);
  // All four operations block on the exact immutable original preview.
  // Any failure or unknown commit stops the sequence and the native
  // publisher; it must never regenerate the preview or replay SOURCE.
  const conditional=isConditionalPage(permits);
  if(conditional&&!input.readConditionalInstructionProof)hold("CONDITIONAL_INSTRUCTION_SCOPE");
  const proof=conditional?await input.readConditionalInstructionProof!(permits[0]):undefined;
  const issueLane=await call(paths.lane,makeP7LocalPreRequest(scope,"issue_lane",permits,[],proof));
  await call(paths.publisher,makeP7LocalPreRequest(scope,"publish_lane",permits,issueLane.wires));
  const issueProof=await call(paths.proof,makeP7LocalPreRequest(scope,"issue_proof",permits,[],proof));
  await call(paths.publisher,makeP7LocalPreRequest(scope,"publish_proof",permits,issueProof.wires));
  const stored=await readStored(permits);
  if(!(stored instanceof Map)||stored.size!==ks.length||ks.some((k,i)=>JSON.stringify(stored.get(k))!==JSON.stringify(issueProof.wires[i].wire)))hold("FINAL_INDEPENDENT_READBACK_DRIFT");
  return stored;
 }};
}

/** Exact launcher shared by production and a no-secret GitHub cross-step
 * process rehearsal. Child stays under the runner's orphan-cleanup ID.
 * Production caller first projects its approved role-only credentials. */
export async function launchP7DetachedPreRole(input:{scriptPath:string;role:P7LocalPreRole;path:string;scope:P7LocalPreScope;env:NodeJS.ProcessEnv;cwd:string}){
 const {scriptPath,role,path,scope,env,cwd}=input;scopeValid(scope);
 if(!Object.hasOwn(ops,role)||!env.RUNNER_TRACKING_ID||!scriptPath.endsWith(".ts")||!scriptPath.startsWith(cwd+"/")||realpathSync(scriptPath)!==scriptPath)hold("LAUNCH_SCOPE");
 const child=spawn(process.execPath,["--import","tsx",scriptPath,"serve",role],{env,cwd,detached:true,stdio:"ignore"});
 let exited=false;child.once("exit",()=>{exited=true});child.once("error",()=>{exited=true});
 try{
  const until=Date.now()+60000;
  while(Date.now()<until&&!exited){
   let s;try{s=lstatSync(path)}catch(err){if((err as NodeJS.ErrnoException).code!=="ENOENT")throw err;}
   if(s){
    if(!s.isSocket()||s.uid!==process.getuid?.()||(s.mode&0o077)!==0)hold("SOCKET_PERMISSION");
    await callP7LocalPreRole(path,makeP7LocalPreRequest(scope,"ready"),5000);
    child.unref();return;
   }
   await new Promise(resolve=>setTimeout(resolve,200));
  }
  hold("ROLE_STARTUP_UNVERIFIED");
 }catch(err){try{child.kill("SIGTERM")}catch{}throw err}
}
