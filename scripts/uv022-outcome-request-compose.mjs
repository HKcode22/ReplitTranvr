// Drafts the requests that fetch the outcome of one published day's 6-hour
// records. It signs, stores and sends nothing: the draft goes to the existing
// signer, publisher and validator. The same inputs always give the same bytes,
// so every job that needs the draft can rebuild it instead of storing it.
import {createHash,createPublicKey} from "node:crypto";
import {readFileSync,readdirSync} from "node:fs";
import {join} from "node:path";
import {existingPostRequestSha} from "../server/collection/production.mjs";

export const OUTCOME_REVIEW_PATH="config/phase6b/reviews/outcome-request.md";
export const OUTCOME_REVIEW_APPROVAL="UV022_OUTCOME_REVIEW_APPROVED_SHA256";
export const OUTCOME_SETTINGS_PATH="config/phase6b/outcome-requests.json";
const need=(v,c)=>{if(!v)throw Error("UV022_OUTCOME_COMPOSE_"+c)};
const hash=b=>createHash("sha256").update(b).digest("hex");
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const iso=ms=>new Date(ms).toISOString();

export const outcomeReviewSha256=(root=process.cwd())=>hash(readFileSync(join(root,OUTCOME_REVIEW_PATH)));

export function outcomeSettings(root=process.cwd()){
 const s=JSON.parse(readFileSync(join(root,OUTCOME_SETTINGS_PATH),"utf8"));
 const int=(k,low,high)=>Number.isSafeInteger(s[k])&&s[k]>=low&&s[k]<=high;
 need(s.schema==="travnr.uv022.outcome-requests.v1"&&s.horizon==="T-6h"&&int("minutesAfterWindowEnd",0,60)&&int("queryMinutes",30,120)&&
  int("dispatchWindowMinutes",5,30)&&int("reviewLeadHours",1,23)&&int("utcMidnightClearMinutes",0,120)&&
  int("timeoutMs",1000,60000)&&int("maxBodyBytes",1024,4194304)&&int("maxRows",1,10000)&&int("maxRangeMinutes",1,360)&&int("settleHours",3,6)&&
  // A signed request may be valid for a day at most: the lead before it is
  // sent, its sending window, and the hours its answer stays usable.
  s.reviewLeadHours+s.settleHours<=23,"SETTINGS");
 return s;
}

// One row per airport and window of a published day.
export const OUTCOME_WINDOWS_SQL=
 "SELECT DISTINCT airport_icao,airport_iana_timezone,service_window_start_utc,service_window_end_utc,provider_contract_sha256 "+
 "FROM clean.phase5_fids_allowed_query_v39 WHERE manifest_sha256=$1 AND run_day_index=$2 AND horizon=$3 "+
 "ORDER BY service_window_start_utc,airport_icao";

// Every published day's rows, so a job can tell which day it is working on.
export const OUTCOME_DAYS_SQL=
 "SELECT DISTINCT run_day_index,airport_icao,airport_iana_timezone,service_window_start_utc,service_window_end_utc,provider_contract_sha256 "+
 "FROM clean.phase5_fids_allowed_query_v39 WHERE manifest_sha256=$1 AND horizon=$2 "+
 "ORDER BY run_day_index,service_window_start_utc,airport_icao";

// The budget fingerprint this cycle was staged with, from its own stage settings.
export function stagedBudgetSha256(root,manifestSha256){
 const base=join(root,"config/phase6b");
 for(const name of readdirSync(base).filter(n=>/^cycle-\d+$/.test(n))){
  let settings;try{settings=JSON.parse(readFileSync(join(base,name,"stage-settings.json"),"utf8"))}catch{continue}
  if(settings.signedManifestSha256===manifestSha256)return settings.signedCostSha256;
 }
 return undefined;
}

// The day a job works on now: the earliest whose review has begun and whose
// last request still has settlement time left. Asking, sending and settling
// all get the same day, so they rebuild the same draft.
export function selectOutcomeDay(rows,nowMs,s){
 const days=new Map();
 for(const row of rows){
  const w=dispatchWindow(new Date(row.service_window_end_utc).getTime(),s),d=days.get(row.run_day_index)??{first:Infinity,last:0,rows:[]};
  d.first=Math.min(d.first,w.start);d.last=Math.max(d.last,w.start);d.rows.push(row);days.set(row.run_day_index,d);
 }
 for(const [runDayIndex,d] of [...days].sort((a,b)=>a[0]-b[0]))
  if(nowMs>=d.last-s.reviewLeadHours*3600000&&nowMs<=d.last+s.settleHours*3600000)return {runDayIndex,rows:d.rows};
 return null;
}

export function localMinute(ms,zone){
 const parts=new Intl.DateTimeFormat("en-CA",{timeZone:zone,calendar:"iso8601",numberingSystem:"latn",
  year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(ms);
 const at=k=>parts.find(p=>p.type===k)?.value;
 return at("year")+"-"+at("month")+"-"+at("day")+"T"+at("hour")+":"+at("minute");
}

// Start and end share a UTC day and keep clear of midnight on both sides.
export function dispatchWindow(windowEndMs,s){
 const length=s.dispatchWindowMinutes*60000,clear=s.utcMidnightClearMinutes*60000,day=86400000;
 let start=windowEndMs+s.minutesAfterWindowEnd*60000;
 const midnight=Math.floor(start/day)*day;
 if(start<midnight+clear)start=midnight+clear;
 else if(start+length>midnight+day-clear)start=midnight+day+clear;
 return {start,end:start+length};
}

// An outcome counts only if the answer arrives no more than two hours after the
// flight was due to leave, and no request can be sent before the flights it asks
// about. So each published window is asked about in parts, each sent as its part
// ends. The parts are shorter than two hours so that a request sent late, after
// the other airports', still reaches its earliest flight in time.
export const MAXIMUM_REQUESTS_A_DAY=20;
export function outcomeQueryParts(fromMs,toMs,minutes){
 const length=minutes*60000,parts=[];
 for(let from=fromMs;from<toMs;from+=length)parts.push({from,to:Math.min(from+length,toMs)});
 return parts;
}

// A request due near UTC midnight is pushed past it. Where that would reach a
// part's earliest flight more than two hours after it was due to leave, the part
// is cut so its earlier flights are asked about before midnight.
export function outcomeRequestParts(fromMs,toMs,minutes,s){
 const day=86400000,after=s.minutesAfterWindowEnd*60000,early=(s.utcMidnightClearMinutes+s.dispatchWindowMinutes)*60000+after;
 return outcomeQueryParts(fromMs,toMs,minutes).flatMap(part=>{
  const {start}=dispatchWindow(part.to,s);
  if(start<=part.to+after||start-7200000<=part.from)return [part];
  const cut=Math.floor(start/day)*day-early;
  return [{from:part.from,to:cut},{from:cut,to:part.to}];
 });
}

// When clocks go back, one local time names two moments, and the provider is asked
// in local time. A cut there moves to the nearest minute with one meaning, so no
// request starts or ends at an unclear time. The window's own ends never move.
export function clearLocalCut(ms,zone){
 const twin=(t,d)=>localMinute(t,zone)===localMinute(t+d,zone),shifts=[1800000,3600000];
 const first=t=>shifts.some(d=>twin(t,d)),second=t=>shifts.some(d=>twin(t,-d));
 if(first(ms)){do ms-=60000;while(first(ms));}
 else while(second(ms))ms+=60000;
 return ms;
}
export function clearLocalParts(parts,zone){
 if(parts.length<2)return parts;
 const start=parts[0].from,end=parts.at(-1).to;
 const cuts=[...new Set(parts.slice(1).map(p=>clearLocalCut(p.from,zone)))].filter(c=>c>start&&c<end).sort((a,b)=>a-b);
 return [start,...cuts].map((from,i)=>({from,to:cuts[i]??end}));
}

export function composeOutcomeDraft({env,rows,runDayIndex,code,trust,postReviewerTrust,publisherLogin,rightsNotAfterUtc,categoryBudgetSha256,observedAtUtc,root=process.cwd()}){
 const review=outcomeReviewSha256(root),s=outcomeSettings(root);
 need(env[OUTCOME_REVIEW_APPROVAL]===review,"REVIEW_NOT_APPROVED_BY_OWNER");
 need(/^[a-f0-9]{40}$/.test(code??"")&&trust?.reviewedCodeSha===code&&sha(trust.manifestSha256)&&sha(trust.rightsSha256),"TRUST");
 need(postReviewerTrust?.independentPostReviewerPinsApproved===true,"REVIEWER_TRUST");
 const pub=createPublicKey(postReviewerTrust.postReviewerPublicKeyPem);
 const reviewer=hash(pub.export({type:"spki",format:"der"}));
 need(reviewer===postReviewerTrust.postReviewerFingerprintSha256,"REVIEWER_KEY");
 need(sha(env.P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256),"CONDITIONAL_PROTOCOL");
 need(/^phase6_private_publisher_login_[a-z0-9_]{6,50}$/.test(publisherLogin??""),"PUBLISHER");
 need(Number.isInteger(runDayIndex)&&runDayIndex>=1&&runDayIndex<=31,"RUN_DAY");
 // The database reserves units only for the budget this cycle was staged with.
 need(sha(categoryBudgetSha256),"CATEGORY_BUDGET");
 const now=Date.parse(observedAtUtc),rights=Date.parse(rightsNotAfterUtc);
 need(Number.isFinite(now)&&Number.isFinite(rights),"CLOCK");
 const entries=[],skipped={notYetDue:0,beyondRights:0};
 // A day with too many parts for one inventory is asked about in longer ones.
 const split=minutes=>rows.flatMap(row=>{
  const from=new Date(row.service_window_start_utc).getTime(),to=new Date(row.service_window_end_utc).getTime();
  need(/^[A-Z]{4}$/.test(row.airport_icao??"")&&sha(row.provider_contract_sha256)&&from<to&&to-from<=s.maxRangeMinutes*60000,"ROW");
  return clearLocalParts(outcomeRequestParts(from,to,minutes,s),row.airport_iana_timezone).map(part=>({row,...part}));
 });
 const fine=split(s.queryMinutes),parts=fine.length<=MAXIMUM_REQUESTS_A_DAY?fine:split(120);
 for(const {row,from,to} of parts){
  const {start,end}=dispatchWindow(to,s),reviewed=start-s.reviewLeadHours*3600000;
  const rightsEnd=end+s.timeoutMs+60000+86400000+60000;
  // Only the start of the day's review may depend on the clock. A request whose
  // time has come stays in the draft, because the job that sends it rebuilds
  // these exact bytes then; the signer skips what it can no longer sign.
  if(now<reviewed){skipped.notYetDue++;continue}
  if(rightsEnd>rights){skipped.beyondRights++;continue}
  const zone=row.airport_iana_timezone;
  const route={schema:"v39.phase6.conditional-physical-post-route-projection.v1",manifestSha256:trust.manifestSha256,
   reviewedProviderContractSha256:row.provider_contract_sha256,requestSha256:null,airportIcao:row.airport_icao,
   plannedSourceFromUtc:iso(from),plannedSourceToUtc:iso(to),fromLocal:localMinute(from,zone),toLocal:localMinute(to,zone),
   airportIanaTimezone:zone,postDispatchEarliestUtc:iso(start),postDispatchHardLatestUtc:iso(end)};
  route.requestSha256=existingPostRequestSha({manifestSha256:route.manifestSha256,providerContractSha256:row.provider_contract_sha256,
   airportIcao:route.airportIcao,plannedSourceFromUtc:route.plannedSourceFromUtc,plannedSourceToUtc:route.plannedSourceToUtc,
   fromLocal:route.fromLocal,toLocal:route.toLocal,airportIanaTimezone:zone,dispatchStartUtc:route.postDispatchEarliestUtc,dispatchEndUtc:route.postDispatchHardLatestUtc});
  const sourceAccessNotAfterUtc=iso(start+60000);
  const usableUntil=end+s.settleHours*3600000+60000;
  const r={schema:"v39.phase6.detached-physical-post-review.v1",manifestSha256:trust.manifestSha256,reviewedCodeSha:code,
   requestSha256:route.requestSha256,conditionalPolicySha256:env.P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256,reviewedSourceRightsSha256:trust.rightsSha256,
   reviewedProviderPriceSha256:review,reviewedCategoryBudgetSha256:categoryBudgetSha256,detachedGeometryRightsReviewSha256:review,independentEligibilityReviewSha256:review,
   reviewerFingerprintSha256:reviewer,reviewedAtUtc:iso(reviewed),sourceAccessNotAfterUtc,validUntilUtc:iso(usableUntil),routeRetentionNotAfterUtc:iso(usableUntil+60000)};
  const routeTrust={pins:{independentDetachedGeometryReviewApproved:true,expectedManifestSha256:r.manifestSha256,expectedReviewedCodeSha:code,
    expectedConditionalPolicySha256:r.conditionalPolicySha256,expectedSourceRightsSha256:r.reviewedSourceRightsSha256,expectedProviderPriceSha256:review,
    expectedCategoryBudgetSha256:categoryBudgetSha256,expectedDetachedGeometryRightsReviewSha256:review,expectedIndependentEligibilityReviewSha256:review,
    expectedReviewerFingerprintSha256:reviewer,expectedSourceAccessNotAfterUtc:sourceAccessNotAfterUtc,policyValidFromUtc:iso(reviewed-60000),
    policyValidUntilUtc:iso(usableUntil+120000),maximumRouteRetentionNotAfterUtc:iso(reviewed+604800000)},
   limits:{timeoutMs:s.timeoutMs,maxBodyBytes:s.maxBodyBytes,maxRows:s.maxRows,maxRangeMinutes:s.maxRangeMinutes,rightsNotAfterUtc:iso(rightsEnd)},
   providerContractSha256:row.provider_contract_sha256,reviewerPublicKeyPem:postReviewerTrust.postReviewerPublicKeyPem};
  entries.push({schema:"v39.uv022.detached-post-current-run-review.v1",reviewedCodeSha:code,manifestSha256:r.manifestSha256,
   rightsSha256:r.reviewedSourceRightsSha256,runDayIndex,route,wire:{review:r},routeTrust,expectedPublisherSessionLogin:publisherLogin});
 }
 // A part of a day would give different bytes once the rest came due.
 if(skipped.notYetDue)entries.length=0;
 need(entries.length<=MAXIMUM_REQUESTS_A_DAY,"TOO_MANY_FOR_ONE_INVENTORY");
 const draftBytes=entries.length?Buffer.from(JSON.stringify({schema:"v39.uv022.detached-post-route-draft-inventory.v1",entries})):null;
 need(!draftBytes||draftBytes.length<=80000,"SIZE");
 return Object.freeze({count:entries.length,skipped:Object.freeze(skipped),draftSha256:draftBytes?hash(draftBytes):null,draftBytes,providerCalls:0,signaturesIssued:0});
}
