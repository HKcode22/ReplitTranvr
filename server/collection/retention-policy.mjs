// Rights classes for stored values, and the licensed store of exact provider
// values. The store works only when config/phase6b/retention-policy.json names a
// plan that allows extended caching AND the owner has approved that exact file.
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";

const FILE=new URL("../../config/phase6b/retention-policy.json",import.meta.url);
const need=(v,c)=>{if(!v)throw Error("UV022_RETENTION_POLICY_"+c)};

export function parsePolicy(bytes){
 const p=JSON.parse(bytes);
 need(p?.schema==="travnr.uv022.retention-policy.v1"&&p.classes&&p.sources&&p.tables&&typeof p.plan?.extendedCaching==="boolean","SHAPE");
 need(p.plan.subscriptionEndUtc===null||Number.isFinite(Date.parse(p.plan.subscriptionEndUtc)),"END");
 for(const s of Object.values(p.sources))need(p.classes[s.class],"SOURCE_CLASS");
 for(const c of Object.values(p.tables))need(p.classes[c],"TABLE_CLASS");
 return Object.freeze({...p,sha256:createHash("sha256").update(bytes).digest("hex")});
}
export const loadPolicy=()=>parsePolicy(readFileSync(FILE));

/** The plan itself allows keeping provider values now. */
export const planKeepsContents=(policy,now=Date.now())=>policy.plan.extendedCaching===true&&
 (policy.plan.subscriptionEndUtc===null||Date.parse(policy.plan.subscriptionEndUtc)>now);
export const licensedAllowed=(policy,approvedSha256,now=Date.now())=>planKeepsContents(policy,now)&&approvedSha256===policy.sha256;

const text=(v,n=64)=>typeof v==="string"&&v.trim()?v.trim().slice(0,n):null;
const clock=x=>{const t=typeof x?.utc==="string"?Date.parse(x.utc.replace(" ","T")):NaN;return Number.isFinite(t)?new Date(t).toISOString():null};
const code=(v,re)=>typeof v==="string"&&re.test(v)?v:null;

/** Exact values of one flight from the board row already bought. */
export function licensedObservation(row,{originIcao,destinationIcao}={}){
 const d=row?.departure??{},a=row?.arrival??{};
 return Object.freeze({origin_icao:code(originIcao,/^[A-Z]{4}$/),destination_icao:code(destinationIcao,/^[A-Z]{4}$/),
  airline_icao:code(row?.airline?.icao,/^[A-Z0-9]{3}$/),flight_number:text(row?.number,12),aircraft_model:text(row?.aircraft?.model),
  status:text(row?.status,32),scheduled_departure_utc:clock(d.scheduledTime),revised_departure_utc:clock(d.revisedTime),
  scheduled_arrival_utc:clock(a.scheduledTime),revised_arrival_utc:clock(a.revisedTime),
  departure_terminal:text(d.terminal,12),departure_gate:text(d.gate,12),departure_runway:text(d.runway,12)});
}
