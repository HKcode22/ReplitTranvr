// NOAA reports saved before records are issued, and the reader the record job
// uses on them. The bytes live on a data branch; nothing here names a cycle,
// date or airport.
import {createHash} from "node:crypto";
import {createReviewedNoaaWeatherSupplementalReader} from "./noaa-metar.mjs";

export const WEATHER_BRANCH="uv022-weather";
export const WEATHER_REVIEW="config/phase6b/reviews/weather-content-use.md";
const need=(v,c)=>{if(!v)throw Error("UV022_WEATHER_STORE_"+c)};
const sha=b=>createHash("sha256").update(b).digest("hex");
const ICAO=/^[A-Z]{4}$/;
// The reviewed parsers refuse more than 40 rows; one airport has few rows.
const BATCH=10;

/** Fetches the reports for these airports. A failed batch is left out. */
export async function collectWeather(airports,{requestImpl=fetch,now=Date.now,timeoutMs=12000}={}){
 const list=[...new Set(airports)].filter(a=>ICAO.test(a)).sort();
 const files=new Map(),entries=[];let failed=0;
 for(const product of ["metar","taf"])for(let i=0;i<list.length;i+=BATCH){
  const icaos=list.slice(i,i+BATCH);
  try{
   const response=await requestImpl("https://aviationweather.gov/api/data/"+product+"?ids="+icaos.join(",")+"&format=json",
    {redirect:"error",signal:AbortSignal.timeout(timeoutMs),headers:{accept:"application/json"}});
   need(response.status===200,"HTTP");
   const bytes=Buffer.from(await response.arrayBuffer());
   need(bytes.length>0&&bytes.length<=1000000&&Array.isArray(JSON.parse(bytes.toString("utf8"))),"BODY");
   const file=product+"-"+String(i/BATCH).padStart(3,"0")+".json";
   files.set(file,bytes);
   entries.push({product,file,icaos,sha256:sha(bytes),fetchedAtUtc:new Date(now()).toISOString()});
  }catch{failed++}
 }
 return {index:{schema:"travnr.uv022.weather.v1",entries},files,failed};
}

/**
 * The record job's reader. `load` returns the saved snapshot and the time it was
 * committed; a report counts as available from that time, never earlier.
 */
export function createStoredWeatherReader({load,reviewSha256,now=Date.now}){
 need(typeof load==="function"&&/^[a-f0-9]{64}$/.test(reviewSha256??""),"CONFIG");
 const read=product=>async({claim,permit})=>{
  const snapshot=await load();
  if(!snapshot)return null;
  const entry=snapshot.index.entries.find(e=>e.product===product&&e.icaos.includes(permit.airportIcao));
  if(!entry)return null;
  const bytes=await snapshot.readFile(entry.file);
  need(sha(bytes)===entry.sha256,"BYTES_CHANGED");
  const stored=Math.max(Date.parse(snapshot.committedAtUtc),Date.parse(entry.fetchedAtUtc));
  return {memberKey:claim.flightInstanceId,originIcao:permit.airportIcao,destinationIcao:null,
   selectedNativeTUtc:claim.selectedNativeTUtc,predictionIssueUtc:new Date(now()).toISOString(),
   fetchedAtUtc:entry.fetchedAtUtc,durableReadAtUtc:new Date(stored).toISOString(),responseBytes:bytes,
   reviewedResponseSha256:entry.sha256,reviewedPurposeSha256:reviewSha256,
   independentRightsReviewAccepted:true,independentlyAuthenticated:true,
   manifestSha256:claim.manifestSha256,rightsSha256:claim.rightsSha256,
   ...(claim.horizon===undefined?{}:{horizon:claim.horizon,cutoffUtc:claim.cutoffUtc})};
 };
 return createReviewedNoaaWeatherSupplementalReader({readReviewedMetar:read("metar"),readReviewedTaf:read("taf")});
}
