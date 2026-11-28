#!/usr/bin/env node
/** Three existing free reads, with complete counter diagnostics. A changing
 * balance remains a HOLD; no attribution, refill, provider mutation or retry.
 * The older immutable launch helper is retained for historical commands.
 */
import {pathToFileURL} from "node:url";

const hold=code=>{throw Error("HOLD_P6_FREE_ACCOUNT_AUDIT_"+code);};
const headerInt=(headers,name)=>{
 const value=headers.get(name);
 return typeof value==="string"&&/^[0-9]{1,12}$/.test(value)?Number(value):null;
};
const credits=body=>{
 const value=body?.balance??body;
 if(!value||typeof value!=="object"||Array.isArray(value)||!Number.isSafeInteger(value.creditsRemaining)||value.creditsRemaining<0)hold("BALANCE_SHAPE");
 return value.creditsRemaining;
};
const inventory=body=>{
 const rows=Array.isArray(body)?body:body?.subscriptions??body?.items;
 if(!Array.isArray(rows)||rows.length>500)hold("INVENTORY_SHAPE");
 const ids=new Set();
 for(const row of rows){
  if(!row||typeof row.id!=="string"||row.id.length<1||ids.has(row.id)||typeof row.isActive!=="boolean"||
   !["CreditBased","LifetimeBased"].includes(row.billingType))hold("INVENTORY_ROW");
  ids.add(row.id);
 }
 return {active:rows.filter(row=>row.isActive).length,total:rows.length};
};
const difference=(before,after)=>before===null||after===null?null:after-before;

export async function auditP6FreeAccount({request,now=Date.now,sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))}={}){
 if(typeof request!=="function"||typeof now!=="function"||typeof sleep!=="function")hold("PORTS");
 let lastClock,lastRequest=null,reads=0;
 const clock=()=>{const n=now();if(!Number.isSafeInteger(n)||n<0||lastClock!==undefined&&n<lastClock)hold("CLOCK");lastClock=n;return n;};
 const started=clock();
 const get=async path=>{
  if(!["/subscriptions/balance","/subscriptions/webhook"].includes(path))hold("ROUTE_NOT_FREE_READ");
  const delay=lastRequest===null?0:Math.max(0,lastRequest+2600-clock());
  if(delay)await sleep(delay);
  lastRequest=clock();if(lastRequest-started>60000)hold("STALE_READ");
  reads++;
  let response;try{response=await request(path);}catch{hold("REQUEST_UNVERIFIED_NO_RETRY");}
  const completed=clock();if(completed-started>60000)hold("STALE_READ");
  if(!response||typeof response.headers?.get!=="function")hold("RESPONSE_SHAPE");
  if(path==="/subscriptions/webhook"&&response.status===204)return {body:[],headers:response.headers,at:completed};
  if(response.status!==200)hold("PROVIDER_NON200");
  let body;try{body=await response.json();}catch{hold("INVALID_JSON");}
  const at=clock();if(at-started>60000)hold("STALE_READ");
  return {body,headers:response.headers,at};
 };
 const snapshot=response=>{
  const apiUnitsRemaining=headerInt(response.headers,"x-ratelimit-api-units-remaining");
  const apiUnitsLimit=headerInt(response.headers,"x-ratelimit-api-units-limit");
  if(apiUnitsRemaining===null||apiUnitsLimit===null||apiUnitsLimit<1||apiUnitsRemaining>apiUnitsLimit)hold("API_UNIT_HEADERS");
  return {observedAtUtc:new Date(response.at).toISOString(),apiUnitsLimit,apiUnitsRemaining,
   requestsRemaining:headerInt(response.headers,"x-ratelimit-requests-remaining"),alertCreditsRemaining:credits(response.body)};
 };
 const before=snapshot(await get("/subscriptions/balance"));
 const subscriptions=inventory((await get("/subscriptions/webhook")).body);
 const after=snapshot(await get("/subscriptions/balance"));
 const reasons=[];
 if(before.apiUnitsLimit!==after.apiUnitsLimit)reasons.push("API_UNIT_LIMIT_CHANGED");
 if(before.apiUnitsRemaining!==after.apiUnitsRemaining)reasons.push("API_UNITS_CHANGED");
 if(before.alertCreditsRemaining!==after.alertCreditsRemaining)reasons.push("ALERT_CREDITS_CHANGED");
 if(subscriptions.active)reasons.push("ACTIVE_SUBSCRIPTIONS");
 const balancesStable=before.apiUnitsLimit===after.apiUnitsLimit&&before.apiUnitsRemaining===after.apiUnitsRemaining&&before.alertCreditsRemaining===after.alertCreditsRemaining;
 return {schema:"v39.phase6.launch-free-account-audit.v1",
  status:reasons.length?"FREE_ACCOUNT_PREARM_HOLD":"FREE_ACCOUNT_PREARM_STABLE_ZERO_ACTIVE_SUBSCRIPTIONS_NO_PAID_PROVIDER",
  observedAtUtc:after.observedAtUtc,apiUnitsLimit:after.apiUnitsLimit,apiUnitsRemaining:after.apiUnitsRemaining,
  requestsRemaining:after.requestsRemaining,alertCreditsRemaining:after.alertCreditsRemaining,balancesStable,
  before,after,delta:{apiUnits:difference(before.apiUnitsRemaining,after.apiUnitsRemaining),
   requests:difference(before.requestsRemaining,after.requestsRemaining),alertCredits:difference(before.alertCreditsRemaining,after.alertCreditsRemaining)},
  holdReasons:reasons,attribution:"NOT_ESTABLISHED_BY_THREE_FREE_READS",elapsedMs:clock()-started,
  activeBillableSubscriptions:subscriptions.active,totalSubscriptionRecords:subscriptions.total,providerFreeReads:reads,
  providerPaidGets:0,providerMutations:0,sourceFidsCalls:0,databaseWrites:0,sourceContentsRetrieved:false,phase6PaidGo:false};
}

async function cli(){
 if(process.argv.length!==2||process.env.DATABASE_URL||process.env.V39_DATABASE_RUNTIME_URL||process.env.ADB_AUTO_COLLECT!=="0"||
  process.env.V39_PHASE6_PROCESS_ARMED!=="0"||process.env.V39_PHASE6_OWNER_APPROVED!=="0"||process.env.NODE_TLS_REJECT_UNAUTHORIZED==="0")hold("SCOPE");
 const key=process.env.AERODATABOX_API_KEY;if(typeof key!=="string"||key.length<8)hold("API_KEY_UNAVAILABLE");
 const host="aerodatabox.p.rapidapi.com";
 const request=path=>fetch("https://"+host+path,{method:"GET",headers:{"x-rapidapi-key":key,"x-rapidapi-host":host,accept:"application/json"},
  redirect:"error",signal:AbortSignal.timeout(12000)});
 const result=await auditP6FreeAccount({request});console.log(JSON.stringify(result));
 if(result.holdReasons.length)process.exitCode=2;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)cli().catch(error=>{
 console.error(/^HOLD_P6_FREE_ACCOUNT_AUDIT_[A-Z0-9_]+$/.test(error?.message??"")?error.message:"HOLD_P6_FREE_ACCOUNT_AUDIT_REDACTED");process.exitCode=2;
});
