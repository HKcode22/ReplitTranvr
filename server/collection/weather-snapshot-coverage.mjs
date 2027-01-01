export const SNAPSHOT_EVERY_MS=25*60000;
export function snapshotIsRecent(latest,now=Date.now()){
 const at=Date.parse(latest?.committedAtUtc);
 return Number.isFinite(now)&&Number.isFinite(at)&&at<=now&&now-at<SNAPSHOT_EVERY_MS;
}
// Coverage is of fetched product/airport batches, not usable observations.
// A 200 empty response may be an honest missing observation.
export function snapshotCoversAirports(latest,airports,now=Date.now()){
 if(!snapshotIsRecent(latest,now)||!Array.isArray(airports)||!airports.length||airports.some(a=>typeof a!=="string"||! /^[A-Z]{4}$/.test(a))||latest.index?.schema!=="travnr.uv022.weather.v1"||!Array.isArray(latest.index.entries))return false;
 const covered=new Set();
 for(const e of latest.index.entries){
  const fetched=Date.parse(e?.fetchedAtUtc);
  if(!["metar","taf"].includes(e?.product)||!Array.isArray(e.icaos)||!Number.isFinite(fetched)||fetched>now||now-fetched>=SNAPSHOT_EVERY_MS||! /^[a-f0-9]{64}$/.test(e.sha256??"")||!new RegExp("^"+e.product+"-[0-9]{3}\\.json$").test(e.file??""))continue;
  for(const a of e.icaos)if(typeof a==="string"&&/^[A-Z]{4}$/.test(a))covered.add(e.product+"|"+a);
 }
 return airports.every(a=>covered.has("metar|"+a)&&covered.has("taf|"+a));
}
