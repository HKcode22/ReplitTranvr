// Protected nonpaid supply: signer and restricted publisher execute as
// distinct steps; the existing route binding is interpreted as an approved
// draft only by this explicit producer. Existing acquisition stays unchanged.
import {heldReason} from "./uv022-held-reason.mjs";
import {RELEASE_REF} from "./uv022-release-branch.mjs";
import {createHash,createPrivateKey,createPublicKey} from "node:crypto";
import {openSync,closeSync,writeFileSync,readFileSync,fstatSync,constants} from "node:fs";
import {join,isAbsolute} from "node:path";
import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";
import {UV022_MANUAL_WORKFLOW_REF} from "./uv022-branch-workflow-identity.mjs";
import {readBranchPinnedSignedSourceTrust} from "./uv022-branch-source-runtime.mjs";
import {projectPostArchiveTrust} from "./uv022-post-archive-scope.mjs";
import {issueApprovedDetachedPostInventory} from "./uv022-post-draft-issuer.mjs";
import {createProductionDetachedPostSupplyPublisher,createProductionDetachedPostSupplyReader,compileDetachedPostSupply} from "../server/collection/signed-day.mjs";
import {loadProtectedRolePlan,createProtectedRuntimePorts} from "../server/collection/protected-runtime.mjs";
const need=(v,c)=>{if(!v)throw Error("UV022_POST_SUPPLY_RUNTIME_"+c)};
const hash=x=>createHash("sha256").update(x).digest("hex");
const sha=(x,n)=>typeof x==="string"&&x.length===n&&/^[a-f0-9]+$/.test(x);
const fp=k=>hash(k.export({format:"der",type:"spki"}));
const signer="P6_PRIVATE_POST_REVIEWER_KEY_BASE64";
const confirm="UV022_PRODUCE_REVIEWED_POST_SUPPLY_NO_PROVIDER";
const audit="UV022_VERIFY_POST_REVIEWER_NO_PROVIDER";
const auto="UV022_RUN_SIGNED_POST_LIFECYCLE_AUTO";
const dbNames=["P6_PRIVATE_READER_DATABASE_URL","P6_PRIVATE_PUBLISHER_DATABASE_URL"];
const approvals=["V39_PHASE5_FREEZE_SIGNED","V39_PHASE5_SOURCE_RIGHTS_APPROVED","P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED","P6_PRIVATE_POST_STORED_REVIEW_APPROVED","P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED","V39_P5_SEVEN_REST_BUDGET_SIGNED","V39_P5_POST_OWNER_APPROVED","V39_P5_POST_INDEPENDENT_REST_ROLES_APPROVED"];
export function protectedPostSupplyHost(e,code,mode){
 const a=mode==="--audit",i=mode==="--issue",p=mode==="--publish";
 if(!e||!(a||i||p)||!sha(code,40)||e.GITHUB_ACTIONS!=="true"||e.GITHUB_REPOSITORY!=="HKcode22/ReplitTranvr"||e.GITHUB_REF!==RELEASE_REF||e.GITHUB_WORKFLOW_REF!==UV022_MANUAL_WORKFLOW_REF||e.GITHUB_JOB!=="protected-branch-post-supply"||e.GITHUB_EVENT_NAME!=="workflow_dispatch"||e.GITHUB_RUN_ATTEMPT!=="1"||!/^[1-9][0-9]{4,24}$/.test(e.GITHUB_RUN_ID??"")||e.GITHUB_SHA!==code||(a?e.UV022_POST_SUPPLY_CONFIRM!==audit:![confirm,auto].includes(e.UV022_POST_SUPPLY_CONFIRM))||e.ADB_AUTO_COLLECT!=="0"||e.V39_PHASE6_PROCESS_ARMED!=="0"||e.NODE_TLS_REJECT_UNAUTHORIZED==="0"||["AERODATABOX_API_KEY","AERODATABOX_WEBHOOK_SECRET","RAPIDAPI_KEY","GH_TOKEN","GITHUB_TOKEN"].some(k=>e[k]))return false;
 if(Object.entries(e).some(([k,v])=>v&&/(?:_PRIVATE_KEY_BASE64|_REVIEWER_KEY_BASE64)$/.test(k)&&!(k===signer&&(a||i))))return false;
 if(Object.entries(e).some(([k,v])=>v&&/(?:DATABASE_URL|DB_URL)$/.test(k)&&!(p&&dbNames.includes(k))))return false;
 if(!a&&(e.V39_P5_POST_APPROVED_CODE_SHA!==code||approvals.some(k=>e[k]!=="1")))return false;
 return p?!e[signer]&&dbNames.every(k=>!!e[k]):!!e[signer]&&dbNames.every(k=>!e[k]);
}
function bytes(x,max){need(typeof x==="string"&&x.length>=32&&x.length<=Math.ceil(max*4/3)+4,"BYTES");const b=Buffer.from(x,"base64");need(b.length>=24&&b.length<=max&&b.toString("base64")===x,"ENCODING");return b}
function reviewer(e,t){
 const z=JSON.parse(bytes(e.P6_PRIVATE_POST_REVIEWER_TRUST_BASE64,6000).toString("utf8"));
 need(z&&Object.keys(z).sort().join("|")==="independentPostReviewerPinsApproved|postReviewerFingerprintSha256|postReviewerPublicKeyPem"&&z.independentPostReviewerPinsApproved===true&&sha(z.postReviewerFingerprintSha256,64)&&![t.dayReviewerFingerprintSha256,t.queryReviewerFingerprintSha256].includes(z.postReviewerFingerprintSha256),"REVIEWER");
 const pub=createPublicKey(z.postReviewerPublicKeyPem);need(pub.asymmetricKeyType==="ed25519"&&fp(pub)===z.postReviewerFingerprintSha256,"PUBLIC_KEY");return z;
}
function privateKey(e,z){const b=bytes(e[signer],8192);try{const k=createPrivateKey(b);need(k.asymmetricKeyType==="ed25519"&&fp(createPublicKey(k))===z.postReviewerFingerprintSha256,"PRIVATE_KEY_MATCH");return k}finally{b.fill(0)}}
function file(e){need(typeof e.RUNNER_TEMP==="string"&&isAbsolute(e.RUNNER_TEMP),"TEMP");return join(e.RUNNER_TEMP,"uv022-post-supply-"+e.GITHUB_RUN_ID+".json")}
function save(e,raw){const fd=openSync(file(e),constants.O_CREAT|constants.O_EXCL|constants.O_WRONLY|constants.O_NOFOLLOW,0o600);try{writeFileSync(fd,raw)}finally{closeSync(fd)}}
function load(e){const fd=openSync(file(e),constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);try{const s=fstatSync(fd);need(s.isFile()&&s.uid===process.getuid()&&s.nlink===1&&(s.mode&0o777)===0o600&&s.size>=64&&s.size<=80000,"HANDOFF");return readFileSync(fd)}finally{closeSync(fd)}}
async function run(){
 const e=process.env,mode=process.argv[2],code=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",timeout:5000,stdio:["ignore","pipe","ignore"]}).trim();
 need(process.argv.length===3&&protectedPostSupplyHost(e,code,mode),"HOST");
 const source=readBranchPinnedSignedSourceTrust(e,code),z=reviewer(e,source);
 if(mode==="--audit"){
  privateKey(e,z);
  console.log(JSON.stringify({status:"POST_REVIEWER_KEY_MATCH_READ_ONLY_NO_GO",reviewerMatch:true,exactCodePinMatch:e.V39_P5_POST_APPROVED_CODE_SHA===code,providerCalls:0,databaseWrites:0,signaturesIssued:0,paidGo:false}));return;
 }
 const t=projectPostArchiveTrust(source,e,code),draftBytes=bytes(e.UV022_POST_REVIEWED_ROUTE_BASE64,80000),pin=e.UV022_POST_REVIEWED_ROUTE_SHA256;
 need(sha(pin,64)&&hash(draftBytes)===pin,"DRAFT_PIN");
 const common={draftBytes,expectedDraftSha256:pin,postReviewerTrust:z,githubRunId:e.GITHUB_RUN_ID};
 const automatic=e.UV022_POST_SUPPLY_CONFIRM===auto;
 const draft=JSON.parse(draftBytes.toString("utf8"));
 // Existing signed-input mode needs no producer. Consumers still verify its
 // native signatures independently. Never interpret it as draft authority.
 if(automatic&&["v39.uv022.detached-post-route-inventory.v1","v39.uv022.detached-post-current-run-review.v1"].includes(draft?.schema)){
  console.log(JSON.stringify({status:"POST_SUPPLY_EXISTING_SIGNED_INPUT_NO_ISSUANCE_NO_GO",providerCalls:0,databaseWrites:0,signaturesIssued:0,paidGo:false}));return;
 }
 if(mode==="--issue"){
  const result=issueApprovedDetachedPostInventory({...common,sourceTrust:t,postReviewerKey:privateKey(e,z),reviewedCodeSha:code,observedAtUtc:new Date().toISOString(),skipElapsed:automatic});
  save(e,result.privateInventoryBytes);console.log(JSON.stringify(result));return;
 }
 const raw=load(e),signed=JSON.parse(raw.toString("utf8"));
 need(signed?.schema==="v39.uv022.detached-post-route-inventory.v1"&&Array.isArray(signed.entries)&&(automatic?signed.entries.length<=draft.entries?.length:signed.entries.length===draft.entries?.length),"SIGNED_HANDOFF");
 const publisher=draft.entries[0]?.expectedPublisherSessionLogin,trust={...t,expectedPublisherSessionLogin:publisher},c={...common,trust};
 const compiled=compileDetachedPostSupply({...c,prospectiveOnly:true});
 // Validate all peers before the first write; an uncertain later write
 // remains no-replay and must be reconciled under the same signed identity.
 const selected=new Map(compiled.entries.map(x=>[x.requestSha256,x])),seen=new Set();
 for(const w of signed.entries){const id=w?.route?.requestSha256,ref=selected.get(id);need(ref&&!seen.has(id),"HANDOFF_MEMBER");compiled.authenticate("DETACHED_POST_PROSPECTIVE_SUPPLY",ref,w,Date.now());seen.add(id)}
 // An empty scheduled issuance is not a positive supply/readiness receipt.
 if(!seen.size){console.log(JSON.stringify({status:"NO_NEW_PROSPECTIVE_DRAFTS_NO_GO",providerCalls:0,databaseWrites:0,paidGo:false}));return;}
 const planBytes=bytes(e.UV022_PROTECTED_ROLE_PLAN_BASE64,262144),planPin=e.UV022_PROTECTED_ROLE_PLAN_SHA256;
 need(sha(planPin,64)&&hash(planBytes)===planPin,"ROLE_PIN");
 const plan=loadProtectedRolePlan(planBytes,planPin),roles=["DAY_READER","REVIEW_PUBLISHER"];
 need(plan.reviewedCodeSha===code&&plan.roles.DAY_READER?.databaseUrlEnv===dbNames[0]&&plan.roles.REVIEW_PUBLISHER?.databaseUrlEnv===dbNames[1]&&plan.roles.DAY_READER?.expectedLogin===t.expectedReaderSessionLogin&&plan.roles.REVIEW_PUBLISHER?.expectedLogin===publisher,"ROLE_SCOPE");
 const ports=createProtectedRuntimePorts({plan,actualCodeSha:code,env:Object.fromEntries(dbNames.map(k=>[k,e[k]]))}),ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),90000);
 const keys=Object.keys(e),values=keys.map(k=>e[k]),stable=()=>protectedPostSupplyHost(e,code,mode)&&Object.keys(e).length===keys.length&&keys.every((k,i)=>e[k]===values[i]);
 const admitted=async()=>!ctrl.signal.aborted&&stable()&&await ports.commission(roles)===true&&!ctrl.signal.aborted&&stable();
 try{
  need(await admitted(),"ROLE_COMMISSION");
  const publish=createProductionDetachedPostSupplyPublisher({...c,readerPool:ports.get("DAY_READER"),writerPool:ports.get("REVIEW_PUBLISHER"),assertCommissioned:admitted,signal:ctrl.signal});
  let verified=0;
  for(const w of signed.entries){need(await admitted(),"STOP");const o=await publish(w);need(o.verified===true&&o.providerCalls===0,"PUBLISH_HOLD_NO_REPLAY");verified++}
  const read=createProductionDetachedPostSupplyReader({...c,pool:ports.get("DAY_READER"),signal:ctrl.signal}),out=await read();
  const readback=JSON.parse(out.privateInventoryBytes.toString("utf8"));
  const observed=new Set(readback.entries.map(w=>w.route.requestSha256));
  need(await admitted()&&verified===seen.size&&[...seen].every(id=>observed.has(id)),"READBACK_HOLD");
  console.log(JSON.stringify({status:"POST_SUPPLY_PUBLISHED_READBACK_VERIFIED_NO_GO",verified,inventoryUnverified:out.unverified,providerCalls:0,paidGo:false,scientificAcceptance:false}));
 }finally{clearTimeout(timer);await ports.close()}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)run().catch(error=>{console.log(JSON.stringify(heldReason(error)));console.error("UV022_POST_SUPPLY_HELD_NO_PROVIDER_NO_REPLAY");process.exitCode=2});
