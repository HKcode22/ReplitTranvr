// S080: Current-run detached POST review handoff without minting a signer.
// The review is signed independently BEFORE this GitHub workflow starts.
// This module only binds that approved physical request to the allocated
// GitHub RUN_ID, preserving identical signed bytes and one physical digest.
// Neither publisher nor paid consumer can substitute a stale recovery run.
import {createHash} from "node:crypto";
import {inspectDetachedPostReviewForCustody,existingPostRequestSha} from "../server/collection/production.mjs";

const error=x=>{throw Error("UV022_POST_CURRENT_RUN_"+x)};
const need=(v,c)=>{if(!v)error(c)};
const sha40=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
const sha64=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const runId=x=>typeof x==="string"&&/^[1-9][0-9]{4,24}$/.test(x);
const hash=x=>createHash("sha256").update(x).digest("hex");
const exact=(x,keys)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype&&
 Object.keys(x).sort().join("|")===keys.slice().sort().join("|");
const keys=["schema","reviewedCodeSha","manifestSha256","rightsSha256","runDayIndex",
 "route","wire","routeTrust","expectedPublisherSessionLogin"];
export const currentRunRoutePackageKeys=Object.freeze([...keys]);
function readCurrentRunSignedPostPackage(e,code,sourceTrust,observedAtUtc){
 need(e&&sha40(code)&&e.GITHUB_SHA===code&&runId(e.GITHUB_RUN_ID)&&e.GITHUB_REF==="refs/heads/phase6b/uv022-clean-restart"&&
  e.GITHUB_REPOSITORY==="HKcode22/ReplitTranvr"&&e.GITHUB_EVENT_NAME==="workflow_dispatch"&&e.GITHUB_RUN_ATTEMPT==="1","HOST");
 const encoded=e.UV022_POST_REVIEWED_ROUTE_BASE64,digest=e.UV022_POST_REVIEWED_ROUTE_SHA256;
 need(typeof encoded==="string"&&encoded.length>=32&&encoded.length<65536&&
 /^[A-Za-z0-9+/]+={0,2}$/.test(encoded)&&sha64(digest),"PACKAGE");
 const bytes=Buffer.from(encoded,"base64");
 need(bytes.length>=128&&bytes.length<=32768&&bytes.toString("base64")===encoded&&hash(bytes)===digest,"PACKAGE_DIGEST");
 let reviewed;try{reviewed=JSON.parse(bytes.toString("utf8"))}catch{error("JSON")}
 need(exact(reviewed,keys)&&reviewed.schema==="v39.uv022.detached-post-current-run-review.v1"&&
 reviewed.reviewedCodeSha===code&&reviewed.manifestSha256===sourceTrust?.manifestSha256&&
 reviewed.rightsSha256===sourceTrust?.rightsSha256&&
 Number.isInteger(reviewed.runDayIndex)&&reviewed.runDayIndex>=1&&reviewed.runDayIndex<=31&&
 /^phase6_private_publisher_login_[a-z0-9_]{6,50}$/.test(reviewed.expectedPublisherSessionLogin??"")&&
 reviewed.expectedPublisherSessionLogin!==sourceTrust.expectedReaderSessionLogin,"SCOPE");
 const p=reviewed.routeTrust?.pins,r=reviewed.route,w=reviewed.wire;
 need(p?.independentDetachedGeometryReviewApproved===true&&
 p.expectedManifestSha256===sourceTrust.manifestSha256&&
 p.expectedReviewedCodeSha===code&&
 p.expectedSourceRightsSha256===sourceTrust.rightsSha256&&
 sha64(p.expectedReviewerFingerprintSha256)&&
 ![sourceTrust.dayReviewerFingerprintSha256,sourceTrust.queryReviewerFingerprintSha256].includes(p.expectedReviewerFingerprintSha256)&&
 sha64(r?.requestSha256)&&r.requestSha256===w?.review?.requestSha256&&
 r.manifestSha256===sourceTrust.manifestSha256&&
 r.requestSha256===existingPostRequestSha({
  manifestSha256:r.manifestSha256,providerContractSha256:r.reviewedProviderContractSha256,
  airportIcao:r.airportIcao,plannedSourceFromUtc:r.plannedSourceFromUtc,
  plannedSourceToUtc:r.plannedSourceToUtc,fromLocal:r.fromLocal,toLocal:r.toLocal,
  airportIanaTimezone:r.airportIanaTimezone,dispatchStartUtc:r.postDispatchEarliestUtc,
  dispatchEndUtc:r.postDispatchHardLatestUtc
 }),"PHYSICAL_SCOPE");
 const input={route:r,wire:w,githubRunId:e.GITHUB_RUN_ID};
 // This check is a local hold, NOT independent database clock approval;
 // original stored publisher and paid consumer repeat signature/expiry/
 // geometry/rights checks against their respective restricted DB clocks.
 const proof=inspectDetachedPostReviewForCustody(input,reviewed.routeTrust,observedAtUtc);
 need(proof.status==="DETACHED_POST_CUSTODY_REVIEW_VERIFIED_NO_GO","SIGNED_REVIEW_OR_CUTOFF");
 const reference={runDayIndex:reviewed.runDayIndex,requestSha256:r.requestSha256,
  githubRunId:e.GITHUB_RUN_ID,trust:reviewed.routeTrust};
 return Object.freeze({
  reference:Object.freeze(structuredClone(reference)),
  input:Object.freeze(structuredClone(input)),
  publisherTrust:Object.freeze({...structuredClone(sourceTrust),
   expectedPublisherSessionLogin:reviewed.expectedPublisherSessionLogin}),
  reviewedPackageSha256:digest,providerCalls:0,paidGo:false,
  withinSignedDispatchWindow:proof.withinSignedDispatchWindow,dispatchWindowClosed:proof.dispatchWindowClosed,custodyExpiresAtUtc:proof.validUntilUtc
 });
}
// Preserve the original strict paid-path boundary; only read-only preflight
// and actual same-run custody may inspect a closed, still-valid route.
export function readCurrentRunSignedPostReview(e,code,sourceTrust,observedAtUtc=new Date().toISOString()){
 const p=readCurrentRunSignedPostPackage(e,code,sourceTrust,observedAtUtc);
 need(p.withinSignedDispatchWindow===true,"SIGNED_REVIEW_OR_CUTOFF");
 return Object.freeze({reference:p.reference,input:p.input,publisherTrust:p.publisherTrust,reviewedPackageSha256:p.reviewedPackageSha256,providerCalls:0,paidGo:false});
}
export function inspectCurrentRunSignedPostLifecycle(e,code,trust,observedAtUtc=new Date().toISOString()){
 const p=readCurrentRunSignedPostPackage(e,code,trust,observedAtUtc);
 return Object.freeze({status:p.withinSignedDispatchWindow===true?"REVIEWED_POST_DUE_INTENT_ONLY":p.dispatchWindowClosed===true?"REVIEWED_POST_WINDOW_CLOSED_NO_REPLAY":"REVIEWED_POST_NOT_DUE",due:p.withinSignedDispatchWindow===true,providerCalls:0,databaseWrites:0,paidGo:false});
}
// Locator only. Existing archive/capture reader MUST prove actual custody.
export function readCurrentRunSignedPostRecoveryReference(e,code,trust,observedAtUtc=new Date().toISOString()){
 const p=readCurrentRunSignedPostPackage(e,code,trust,observedAtUtc);
 need(p.withinSignedDispatchWindow===true||p.dispatchWindowClosed===true,"RECOVERY_BEFORE_DISPATCH");
 return structuredClone(p.reference);
}

// G10 bounded independently reviewed route inventory. Reuse the existing
// route package/digest; this is planning only, not a reservation or GET.
// The caller must obtain excluded physical identities from a separately
// authenticated durable terminal census, never a local "attempted" flag.
// A finite package is not a complete continuous reviewer feed.
// Reject every ambiguous physical identity, not unrelated signed peers.
export function isolatePostInventoryMembers(entries){
 need(Array.isArray(entries)&&entries.length>=1&&entries.length<=20,"INVENTORY_SCOPE");
 const counts=new Map();
 for(const item of entries){
  const request=item?.route?.requestSha256;
  if(sha64(request))counts.set(request,(counts.get(request)??0)+1);
 }
 return entries.map(item=>!!(exact(item,keys)&&sha64(item.route?.requestSha256)&&counts.get(item.route.requestSha256)===1));
}

export function inspectReviewedPostRouteInventory(e,code,sourceTrust,observedAtUtc,excludedPhysicalRequests=[]){
 need(e&&sha40(code)&&e.GITHUB_SHA===code&&runId(e.GITHUB_RUN_ID)&&e.GITHUB_REF==="refs/heads/phase6b/uv022-clean-restart"&&
  e.GITHUB_REPOSITORY==="HKcode22/ReplitTranvr"&&e.GITHUB_EVENT_NAME==="workflow_dispatch"&&e.GITHUB_RUN_ATTEMPT==="1","HOST");
 const enc=e.UV022_POST_REVIEWED_ROUTE_BASE64,pin=e.UV022_POST_REVIEWED_ROUTE_SHA256;
 need(typeof enc==="string"&&enc.length>=32&&enc.length<=110000&&/^[A-Za-z0-9+/]+={0,2}$/.test(enc)&&sha64(pin),"INVENTORY_PIN");
 const b=Buffer.from(enc,"base64");
 need(b.length<=80000&&b.toString("base64")===enc&&hash(b)===pin,"INVENTORY_DIGEST");
 const obj=JSON.parse(b.toString("utf8"));
 const entries=obj?.schema==="v39.uv022.detached-post-route-inventory.v1"?
  (need(exact(obj,["schema","entries"])&&Array.isArray(obj.entries)&&obj.entries.length>=1&&obj.entries.length<=20,"INVENTORY_SCOPE"),obj.entries):[obj];
 const at=Date.parse(observedAtUtc);
 need(typeof observedAtUtc==="string"&&Number.isFinite(at)&&new Date(at).toISOString()===observedAtUtc&&Array.isArray(excludedPhysicalRequests)&&excludedPhysicalRequests.length<=384&&excludedPhysicalRequests.every(sha64)&&new Set(excludedPhysicalRequests).size===excludedPhysicalRequests.length,"INVENTORY_CLOCK_OR_EXCLUSIONS");
 const excluded=new Set(excludedPhysicalRequests),eligible=isolatePostInventoryMembers(entries),due=[],recoverable=[];
 let future=0,expired=0,terminal=0,unverified=0;
 for(const [index,item] of entries.entries()){
  if(!eligible[index]){unverified++;continue}
  const request=item.route.requestSha256;
  const raw=Buffer.from(JSON.stringify(item));
  const one={...e,UV022_POST_REVIEWED_ROUTE_BASE64:raw.toString("base64"),UV022_POST_REVIEWED_ROUTE_SHA256:hash(raw)};
  let p;
  try{p=readCurrentRunSignedPostPackage(one,code,sourceTrust,observedAtUtc);}
  catch{
   // No expired or malformed signature becomes authority. Count all
   // unverifiable entries separately; a peer cannot erase this evidence.
   const reviewAt=item.wire?.review?.reviewedAtUtc,validUntil=item.wire?.review?.validUntilUtc;
   // Authenticate the historical signature at its own signed clock only
   // to classify expired metadata. Never expose a live reference from it.
   if(Number.isFinite(Date.parse(validUntil))&&at>=Date.parse(validUntil)){
    try{need(Date.parse(reviewAt)<Date.parse(validUntil),"INVENTORY_HISTORICAL_CLOCK");
     readCurrentRunSignedPostPackage(one,code,sourceTrust,reviewAt);expired++;
    }catch{unverified++}
   }else unverified++;
   continue;
  }
  const entry=Object.freeze({index,reference:p.reference,input:p.input,publisherTrust:p.publisherTrust,
   reviewedPackageSha256:p.reviewedPackageSha256,custodyExpiresAtUtc:p.custodyExpiresAtUtc});
  if(p.dispatchWindowClosed){recoverable.push(entry);continue}
  if(!p.withinSignedDispatchWindow){future++;continue}
  if(excluded.has(request)){terminal++;continue}
  due.push(entry);
 }
 due.sort((a,b)=>a.input.route.postDispatchHardLatestUtc.localeCompare(b.input.route.postDispatchHardLatestUtc)||a.reference.runDayIndex-b.reference.runDayIndex||a.index-b.index);
 const out={status:unverified?"POST_ROUTE_INVENTORY_PARTIAL_NO_GO":"POST_ROUTE_INVENTORY_READ_ONLY_NO_GO",selected:entries.length,due:due.length,recoverable:recoverable.length,future,expired,terminal,unverified,providerCalls:0,databaseWrites:0,paidGo:false};
 need(out.selected===out.due+out.recoverable+future+expired+terminal+unverified,"INVENTORY_ACCOUNTING");
 // These are only private candidate route inputs. A current-run locator
 // is NOT evidence of custody from a prior acquisition run.
 return Object.freeze(Object.defineProperties(out,{privateDue:{value:Object.freeze(due),enumerable:false},privateClosed:{value:Object.freeze(recoverable),enumerable:false}}));
}

// Read-only orchestration over authentic still-live signed inventory.
// Protected callers use the native restricted SQL census, never a guessed run.
export async function discoverReviewedPostRecoveryReferences({env,code,trust,observedAtUtc,readCensus,assertCommissioned,signal}){
 need(typeof readCensus==="function"&&typeof assertCommissioned==="function"&&typeof signal?.aborted==="boolean","RECOVERY_CENSUS_SCOPE");
 const admitted=async()=>!signal.aborted&&await assertCommissioned()===true&&!signal.aborted;
 need(await admitted(),"RECOVERY_CENSUS_HELD");
 const page=inspectReviewedPostRouteInventory(env,code,trust,observedAtUtc);
 const candidates=[...page.privateDue,...page.privateClosed].sort((a,b)=>a.custodyExpiresAtUtc.localeCompare(b.custodyExpiresAtUtc)||a.input.route.postDispatchHardLatestUtc.localeCompare(b.input.route.postDispatchHardLatestUtc));
 const closed=new Set(page.privateClosed.map(x=>x.reference.requestSha256)),refs=[];
 const out={selected:page.selected,future:page.future,expired:page.expired,unverified:page.unverified,reserved:0,reviewBound:0,notReserved:0,missingClosed:0,providerCalls:0,databaseWrites:0,paidGo:false};
 for(const x of candidates){
  need(await admitted(),"RECOVERY_CENSUS_HELD");
  let z;
  try{z=await readCensus({input:structuredClone(x.input),trust:structuredClone(x.reference.trust)})}catch{out.unverified++;continue}
  need(await admitted(),"RECOVERY_CENSUS_HELD");
  if(z?.providerCalls!==0||z.databaseWrites!==0||z.paidGo!==false){out.unverified++;continue}
  const past=closed.has(x.reference.requestSha256);
  if(z.status==="POST_CENSUS_RESERVED_NO_REPLAY"&&runId(z.privateOriginalRunId)&&Object.getOwnPropertyDescriptor(z,"privateOriginalRunId")?.enumerable===false){
   refs.push({...structuredClone(x.reference),githubRunId:z.privateOriginalRunId});out.reserved++;
  }else if(z.status==="POST_CENSUS_REVIEW_BOUND_UNRESERVED_NO_REPLAY"&&runId(z.privateOriginalRunId)&&Object.getOwnPropertyDescriptor(z,"privateOriginalRunId")?.enumerable===false){
   out.reviewBound++;if(past)out.missingClosed++;
  }else if(z.status==="POST_CENSUS_NO_REVIEWED_LEDGER_ROW"){
   out.notReserved++;if(past)out.missingClosed++;
  }else out.unverified++;
 }
 need(out.selected===out.future+out.expired+out.unverified+out.reserved+out.reviewBound+out.notReserved,"RECOVERY_CENSUS_ACCOUNTING");
 return Object.freeze(Object.defineProperty(out,"privateReferences",{value:Object.freeze(refs),enumerable:false}));
}

// Read-only candidate selection for the existing one-GET lane. The independently
// reviewed package and native durable census are prerequisites; this is not
// a reservation, a route publication, an approval, or a guarantee of admission.
// Do not select a reviewed-only original: its prior run is already bound.
export async function selectUnboundReviewedPostCandidate({env,code,trust,observedAtUtc,readCensus,assertCommissioned,signal,acceptCandidate=()=>true}){
 need(typeof readCensus==="function"&&typeof assertCommissioned==="function"&&typeof acceptCandidate==="function"&&typeof signal?.aborted==="boolean","ACQUIRE_CENSUS_SCOPE");
 const admitted=async()=>{try{return !signal.aborted&&await assertCommissioned()===true&&!signal.aborted}catch{return false}};
 need(await admitted(),"ACQUIRE_CENSUS_HELD");
 const page=inspectReviewedPostRouteInventory(env,code,trust,observedAtUtc);
 const out={status:"POST_ACQUIRE_CANDIDATE_NONE_NO_GO",due:page.due,inspected:0,bound:0,unknown:0,selected:0,inventoryUnverified:page.unverified,providerCalls:0,databaseWrites:0,paidGo:false};
 let candidate=null;
 for(const x of page.privateDue){
  need(await admitted(),"ACQUIRE_CENSUS_HELD");
  out.inspected++;
  if(acceptCandidate(x)!==true){out.unknown++;continue}
  let z;try{z=await readCensus({input:structuredClone(x.input),trust:structuredClone(x.reference.trust)})}catch{out.unknown++;continue}
  need(await admitted(),"ACQUIRE_CENSUS_HELD");
  if(z?.providerCalls!==0||z.databaseWrites!==0||z.paidGo!==false){out.unknown++;continue}
  if(z.status==="POST_CENSUS_NO_REVIEWED_LEDGER_ROW"&&z.privateOriginalRunId===undefined){
   candidate=structuredClone(x);out.selected=1;out.status="POST_ACQUIRE_CANDIDATE_UNBOUND_NO_GO";break;
  }
  if(["POST_CENSUS_RESERVED_NO_REPLAY","POST_CENSUS_REVIEW_BOUND_UNRESERVED_NO_REPLAY"].includes(z.status)&&runId(z.privateOriginalRunId)&&Object.getOwnPropertyDescriptor(z,"privateOriginalRunId")?.enumerable===false)out.bound++;
  else out.unknown++;
 }
 need(await admitted()&&out.inspected===out.selected+out.bound+out.unknown,"ACQUIRE_CENSUS_ACCOUNTING");
 return Object.freeze(Object.defineProperty({...out,uninspected:out.due-out.inspected},"privateCandidate",{value:candidate,enumerable:false}));
}
