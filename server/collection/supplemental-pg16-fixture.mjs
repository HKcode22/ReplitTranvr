// UV022 isolated PG16 contract adapter: turns actual *disposable* restricted
// SOURCE + independent READER function grants into existing optional producer
// callbacks. No connection string, production table, rights authorization,
// signer, scheduler, paid provider, fallback, retry or new role. The caller
// must supply two already isolated pools and a separately reviewed plan.
import {createHash} from "node:crypto";
const need=(ok,c)=>{if(!ok)throw Error("UV022_SUPPLEMENTAL_FIXTURE_"+c)};
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
function planSnapshot(x){
 need(x&&typeof x==="object"&&!Array.isArray(x)&&
  [Object.prototype,null].includes(Object.getPrototypeOf(x)),"PLAN");
 const ds=Object.getOwnPropertyDescriptors(x),keys=Reflect.ownKeys(ds);
 const adsb=ds.sourceKind?.value==="ADSB_LOL";
 const expected=adsb?
  ["sourceKind","aircraftIcaoHex","manifestSha256","rightsSha256",
   "requestSha256","reviewedODbLUseReviewSha256","reviewedPhysicalAircraftLinkSha256"]:
  ["sourceKind","airportIcao","manifestSha256","rightsSha256","requestSha256"];
 need(keys.length===expected.length&&keys.every(k=>
  typeof k==="string"&&expected.includes(k)&&ds[k].enumerable===true&&
  Object.hasOwn(ds[k],"value")),"PLAN_DATA");
 const p=Object.freeze(Object.fromEntries(keys.map(k=>[k,ds[k].value])));
 need(["NOAA_METAR","NOAA_TAF","ADSB_LOL"].includes(p.sourceKind)&&
  (adsb?/^[a-f0-9]{6}$/.test(p.aircraftIcaoHex):
   /^[A-Z]{4}$/.test(p.airportIcao))&&
  [p.manifestSha256,p.rightsSha256,p.requestSha256,
   ...(adsb?[p.reviewedODbLUseReviewSha256,p.reviewedPhysicalAircraftLinkSha256]:[])
  ].every(sha),"PLAN_SCOPE");
 return p;
}
const Q=Object.freeze({
 due:"SELECT * FROM uv022_test.read_due_supplemental_original($1,$2)",
 claim:"SELECT uv022_test.claim_supplemental_original($1) AS v",
 store:"SELECT uv022_test.store_supplemental_original($1,$2,$3,$4) AS v",
 read:"SELECT * FROM uv022_test.read_supplemental_original($1)"
});
export function createDisposableSupplementalPg16Ports({
 sourcePool,readerPool,studyId,reviewedPlan,authenticateReviewedPlan,
 requestImpl,intervalMs=1000
}){
 need(typeof sourcePool?.query==="function"&&typeof readerPool?.query==="function"&&
  sourcePool!==readerPool&&typeof authenticateReviewedPlan==="function"&&
  typeof requestImpl==="function"&&typeof studyId==="string"&&
  /^[a-z0-9-]{3,80}$/.test(studyId)&&Number.isSafeInteger(intervalMs)&&
  intervalMs>=100&&intervalMs<=2147483647,"ROLE_PORTS");
 const plan=planSnapshot(reviewedPlan),sourceRef=plan.airportIcao??plan.aircraftIcaoHex;
 return Object.freeze({
  intervalMs,
  requestImpl,
  authenticateReviewedPlan,
  async readReviewedPlan(){
   const result=await sourcePool.query(Q.due,[studyId,plan.sourceKind]);
   need(Array.isArray(result?.rows)&&Number.isSafeInteger(result.rowCount)&&
    result.rowCount===result.rows.length&&result.rowCount<=1,"DUE_RESULT");
   if(result.rowCount===0)return null;
   const d=result.rows[0];
   need(d&&d.request_sha256===plan.requestSha256&&
    d.manifest_sha256===plan.manifestSha256&&d.rights_sha256===plan.rightsSha256&&
    d.source_kind===plan.sourceKind&&d.source_ref===sourceRef,"DUE_SCOPE");
   return plan;
  },
  async admitOriginalOnce(p){
   need(p===plan||p?.requestSha256===plan.requestSha256&&
    p.manifestSha256===plan.manifestSha256&&
    p.rightsSha256===plan.rightsSha256,"ADMISSION_SCOPE");
   const r=await sourcePool.query(Q.claim,[plan.requestSha256]);
   need(r?.rowCount===1&&r.rows?.length===1,"ADMISSION_RESULT");
   return r.rows[0].v;
  },
  async persistExactOriginal({plan:p,responseBytes,responseSha256,fetchedAtUtc}){
   need(p?.requestSha256===plan.requestSha256&&
    Buffer.isBuffer(responseBytes)&&responseBytes.length>0&&
    sha(responseSha256)&&
    createHash("sha256").update(responseBytes).digest("hex")===responseSha256&&
    typeof fetchedAtUtc==="string"&&
    Number.isFinite(Date.parse(fetchedAtUtc)),"WRITE_SCOPE");
   const r=await sourcePool.query(Q.store,[plan.requestSha256,
    Buffer.from(responseBytes),responseSha256,fetchedAtUtc]);
   need(r?.rowCount===1&&r.rows?.length===1,"WRITE_RESULT");
   return Object.freeze({committed:r.rows[0].v==="COMMITTED"});
  },
  async readBackExactOriginal({plan:p,responseSha256}){
   need(p?.requestSha256===plan.requestSha256&&sha(responseSha256),"READ_SCOPE");
   const r=await readerPool.query(Q.read,[plan.requestSha256]);
   need(Array.isArray(r?.rows)&&r.rowCount===r.rows.length&&r.rowCount<=1,"READ_RESULT");
   if(r.rowCount===0)return null;
   const v=r.rows[0];
   need(v?.request_sha256===plan.requestSha256&&
    v.manifest_sha256===plan.manifestSha256&&v.rights_sha256===plan.rightsSha256&&
    v.response_sha256===responseSha256&&
    Buffer.isBuffer(v.response_bytes)&&
    v.bytes===v.response_bytes.length&&
    createHash("sha256").update(v.response_bytes).digest("hex")===responseSha256&&
    v.durable_read_at_utc instanceof Date&&
    Number.isFinite(v.durable_read_at_utc.getTime()),"READ_CUSTODY");
   return Object.freeze({responseSha256,
    requestSha256:plan.requestSha256,manifestSha256:plan.manifestSha256,
    rightsSha256:plan.rightsSha256,bytes:v.bytes,
    durableReadAtUtc:v.durable_read_at_utc.toISOString()});
  }
 });
}
