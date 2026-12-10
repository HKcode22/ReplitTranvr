// Actual bounded keyless ADSB.lol transport + durable quota adapter.
// No default DB login, source authority, roster, writer, scheduler or automatic
// activation. Caller must independently commission the exact custody ports.
import {runAdsbStudyAreaPollV39} from "./phase6AdsbStudyFlightCollection_v39.mjs";
import {normalizeGate05AdsbLolOfflineV39} from "./gate05ZeroCostAdsbEvidence_v39.ts";

const SHA=/^[a-f0-9]{64}$/;
const MIN=15*60*1000,DAY=24*60*60*1000;
const err=()=>{throw Error("ADSB_RUNTIME_PORT_OR_TRANSPORT_HOLD");};
const one=r=>r&&Array.isArray(r.rows)&&r.rows.length===1?r.rows[0]:err();
const args=k=>[k.manifestSha256,k.reviewSha256,k.areaId,k.slotStartUtc,k.chargeDayUtc,k.dailyMax];
const isTrue=(r)=>one(r).ok===true;
const validReceipt=x=>typeof x==="string"&&SHA.test(x);
function exactPointUrl(raw){
 if(typeof raw!=="string"||raw.length>160)err();
 const u=new URL(raw),parts=u.pathname.split("/");
 if(u.protocol!=="https:"||u.host!=="api.adsb.lol"||u.username||u.password||u.port||u.search||u.hash||
    parts.length!==6||parts[1]!=="v2"||parts[2]!=="point")err();
 const [lat,lon,radius]=parts.slice(3).map(Number);
 if(![lat,lon,radius].every(Number.isFinite)||Math.abs(lat)>90||Math.abs(lon)>180||radius<=0||radius>250||
    raw!=="https://api.adsb.lol/v2/point/"+lat+"/"+lon+"/"+radius)err();
 return raw;
}
// Honor provider Retry-After; missing/unparseable metadata => conservative
// 24h hold, not IP rotation/retry. An unrepresentable duration remains held.
export function adsbRetryNotBeforeV39(header,clockUtc){
 const now=Date.parse(clockUtc);
 if(typeof clockUtc!=="string"||!Number.isFinite(now)||new Date(now).toISOString()!==clockUtc)err();
 let at=now+DAY;
 if(typeof header==="string"&&header.length<=128){
  const h=header.trim();
  if(/^[0-9]+$/.test(h)){
   const seconds=Number(h);if(!Number.isSafeInteger(seconds))err();
   at=now+seconds*1000;
  }else if(/^[A-Z][a-z]{2}, \d{2} [A-Z][a-z]{2} \d{4} \d\d:\d\d:\d\d GMT$/.test(h)){
   const parsed=Date.parse(h);
   if(Number.isFinite(parsed)&&new Date(parsed).toUTCString()===h)at=parsed;
  }
 }
 at=Math.max(at,now+MIN);
 if(!Number.isSafeInteger(at)||at>8640000000000000)err();
 return new Date(at).toISOString();
}
export function createAdsbStudyLedgerPortsV39(writer,reader){
 if(!writer||!reader||writer===reader||typeof writer.query!=="function"||typeof reader.query!=="function")err();
 // Each query must be its own committed statement on an independently
 // commissioned restricted connection; no caller-owned open transaction.
 return {
  async reserveOnce(k){
   const x=one(await writer.query("SELECT * FROM phase6_private.adsb_study_reserve_v39($1,$2,$3,$4,$5,$6)",args(k)));
   if(x.status!=="NEW_RESERVED")return {status:x.status};
   if(!validReceipt(x.receipt_sha256)||!Number.isSafeInteger(x.day_attempt_number)||x.day_attempt_number<1||x.day_attempt_number>k.dailyMax)err();
   return {...k,status:x.status,receiptSha256:x.receipt_sha256,dayAttemptNumber:x.day_attempt_number};
  },
  async verifyStillAdmitted(k,receipt){
   if(!validReceipt(receipt))return false;
   return isTrue(await reader.query("SELECT phase6_private.adsb_study_verify_reservation_v39($1,$2,$3,$4,$5,$6,$7) ok",[...args(k),receipt]));
  },
  async finishOnce(k,receipt,result,retry){
   if(!validReceipt(receipt))return false;
   const p=[...args(k),receipt,result,retry];
   if(!isTrue(await writer.query("SELECT phase6_private.adsb_study_finish_v39($1,$2,$3,$4,$5,$6,$7,$8,$9) ok",p)))return false;
   return isTrue(await reader.query("SELECT phase6_private.adsb_study_verify_finished_v39($1,$2,$3,$4,$5,$6,$7,$8,$9) ok",p));
  }
 };
}
/** Bind the actual normalizer, fixed transport, and request ledger. The
 * separately reviewed custody port supplies authentic source/roster/rights
 * and commits scoped observations with its independent readback. */
export async function runAdsbStudyRuntimeAreaV39({custody,ledger,fetchImpl=globalThis.fetch,apiKey}={},areaId){
 const cp=["readAuthenticatedScope","readScopedOriginalRoster","clockUtc","verifyStillAdmitted","commitScopedCandidatesOnce","verifyScopedCommit"];
 const lp=["reserveOnce","verifyStillAdmitted","finishOnce"];
 const safe=(status,extra={})=>({status,publicGetAttempts:0,paidProviderCalls:0,preWrites:0,actualEtaCertified:false,physicalOutcomeCertified:false,...extra});
 if(!custody||!ledger||!cp.every(k=>typeof custody[k]==="function")||!lp.every(k=>typeof ledger[k]==="function")||typeof fetchImpl!=="function"||(apiKey!==undefined&&(typeof apiKey!=="string"||!/^[A-Za-z0-9._~+\/=-]{8,512}$/.test(apiKey))))return safe("ADSB_RUNTIME_NOT_COMMISSIONED");
 let reserved=null,attempted=false,httpStatus=null,retryHeader=null;
 const ports={
  readAuthenticatedScope:()=>custody.readAuthenticatedScope(),
  readScopedOriginalRoster:s=>custody.readScopedOriginalRoster(s),
  clockUtc:()=>custody.clockUtc(),
  async reserveOnce(k){
   const x=await ledger.reserveOnce(k);
   if(x?.status==="NEW_RESERVED"&&validReceipt(x.receiptSha256)&&Object.keys(k).every(name=>x[name]===k[name]))
    reserved={key:{...k},receipt:x.receiptSha256};
   return x;
  },
  async verifyStillAdmitted(k,receipt){
   return (await custody.verifyStillAdmitted(k,receipt))===true&&(await ledger.verifyStillAdmitted(k,receipt))===true;
  },
  async get(url,opts){
   if(attempted||!reserved||opts?.method!=="GET"||opts?.redirect!=="error"||!(opts.signal instanceof AbortSignal))err();
   const exact=exactPointUrl(url);attempted=true;
   const response=await fetchImpl(exact,{method:"GET",redirect:"error",cache:"no-store",headers:{accept:"application/json",...(apiKey===undefined?{}:{"x-api-key":apiKey})},signal:opts.signal});
   if(!response||!Number.isInteger(response.status)||response.status<100||response.status>599||response.redirected===true||(response.url&&response.url!==exact))err();
   httpStatus=response.status;retryHeader=response.headers?.get("retry-after")??null;
   if(httpStatus!==200&&response.body?.cancel)await response.body.cancel().catch(()=>{});
   return response;
  },
  normalizeExistingGate05:(body,at,options)=>normalizeGate05AdsbLolOfflineV39(body,at,options),
  commitScopedCandidatesOnce:(k,receipt,rows)=>custody.commitScopedCandidatesOnce(k,receipt,rows),
  verifyScopedCommit:(k,receipt,count)=>custody.verifyScopedCommit(k,receipt,count)
 };
 const result=await runAdsbStudyAreaPollV39(ports,areaId);
 if(!reserved)return result;
 try{
  let disposition="NO_GET",retry=null;
  if(attempted){
   if(httpStatus===null){disposition="TRANSPORT_UNKNOWN";retry=adsbRetryNotBeforeV39(null,await custody.clockUtc());}
   else if(httpStatus===429||(httpStatus===503&&retryHeader!==null)){disposition="HTTP_BACKOFF";retry=adsbRetryNotBeforeV39(retryHeader,await custody.clockUtc());}
   else disposition="HTTP_RESPONSE";
  }
  if((await ledger.finishOnce(reserved.key,reserved.receipt,disposition,retry))!==true)err();
  return {...result,requestLedgerOutcome:disposition,requestLedgerReadbackVerified:true,sharedBackoffCommitted:retry!==null};
 }catch{
  // Retain the original core's actual candidate readback count, if any.
  // Do not misrepresent unknown request-ledger settlement as a safe retry.
  return safe("ADSB_REQUEST_LEDGER_FINISH_UNKNOWN_NO_REPLAY",{
   publicGetAttempts:result.publicGetAttempts,candidateRowsVerified:result.candidateRowsVerified??0,
   requestLedgerReadbackVerified:false,sharedBackoffCommitted:false});
 }
}
