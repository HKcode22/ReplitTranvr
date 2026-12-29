// Record inputs this system works out itself from material it already holds.
// Every reader of a record (lane receipt, field proof, writer, attestation)
// builds its material in one place, so each gets the same values from the same
// bytes. Nothing here names a cycle, date or airport.
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {compileReviewedDurableNoaaMetar} from "./noaa-metar.mjs";

export const DERIVED_FIELDS=Object.freeze(["airport_congestion_1h","origin_metar_visibility_m","origin_metar_wind_kt"]);
export const isDerivedField=f=>DERIVED_FIELDS.includes(f);
export const BOARD_CONGESTION_DEFINITION="uv022.airport-congestion-1h.v1: departures scheduled in the 60 minutes around the flight, inside the requested window, on the departure board of its own source response";
const WEATHER_BRANCH="uv022-weather",WEATHER_REVIEW=new URL("../../config/phase6b/reviews/weather-content-use.md",import.meta.url);
// A snapshot counts only when committed this long before the source response,
// so one still being pushed can never be seen by one reader and not another.
const SETTLE_MS=120000;
const HISTORY_DEPTH=300;
const hash=v=>createHash("sha256").update(v).digest("hex");

export function boardCongestionRows({count,memberKey,originIcao,bodySha256,availableAtUtc}){
 if(!Number.isSafeInteger(count)||count<0)return [];
 const field="airport_congestion_1h";
 return [Object.freeze({memberKey,field,value:count,source:"REVIEWED_HISTORIC_CONTEXT",
  sourceRecordId:hash(JSON.stringify([BOARD_CONGESTION_DEFINITION,bodySha256,memberKey])),
  observedAtUtc:availableAtUtc,availableAtUtc,rightsDisposition:"EXTERNALLY_REVIEWED_ALLOW",
  reviewedHistorySha256:hash(BOARD_CONGESTION_DEFINITION),airportIcao:originIcao,destinationIcao:null,
  validFromUtc:availableAtUtc,validToUtc:null})];
}

const git=(args,cwd)=>execFileSync("git",args,{cwd,stdio:["ignore","pipe","ignore"],timeout:30000,maxBuffer:4000000});

/**
 * Saved NOAA reports as they stood at a given moment. The data branch is only
 * ever added to, so the newest snapshot committed before that moment is the
 * same answer for every later reader.
 */
export function createWeatherAsOf({cwd=process.cwd(),remote="origin",branch=WEATHER_BRANCH,refreshMs=60000,now=Date.now}={}){
 let commits=[],fetched=-Infinity;
 // The newest saved report file for one airport, as it stood at the anchor.
 function snapshot(originIcao,anchor,product="metar"){
  const commit=commits.find(c=>Number.isFinite(c.at)&&c.at<=anchor-SETTLE_MS);
  if(!commit)return null;
  try{
   const show=file=>git(["show",commit.id+":"+file],cwd);
   const entry=JSON.parse(show("index.json").toString("utf8")).entries
    .find(e=>e.product===product&&e.icaos.includes(originIcao));
   if(!entry||entry.file!==product+"-"+/[0-9]{3}(?=\.json$)/.exec(entry.file)?.[0]+".json")return null;
   const bytes=show(entry.file);
   return hash(bytes)===entry.sha256?{commit,entry,bytes}:null;
  }catch{return null}
 }
 return Object.freeze({
  // The newest forecast issued and saved before the anchor.
  forecast({originIcao,anchorUtc}){
   const anchor=Date.parse(anchorUtc),found=snapshot(originIcao,anchor,"taf");
   if(!found||Math.max(found.commit.at,Date.parse(found.entry.fetchedAtUtc))>anchor)return null;
   try{
    const rows=JSON.parse(found.bytes.toString("utf8")).filter(r=>r?.icaoId===originIcao&&Date.parse(r.issueTime)<=anchor);
    const newest=Math.max(...rows.map(r=>Date.parse(r.issueTime))),matches=rows.filter(r=>Date.parse(r.issueTime)===newest);
    return matches.length===1?matches[0]:null;
   }catch{return null}
  },
  // The only network step. Called before any database transaction opens.
  refresh(){
   if(now()-fetched<refreshMs)return;
   try{
    git(["fetch","--quiet","--depth="+HISTORY_DEPTH,remote,branch],cwd);
    commits=git(["log","--format=%H %cI","FETCH_HEAD"],cwd).toString("utf8").trim().split("\n")
     .map(line=>{const [id,at]=line.split(" ");return {id,at:Date.parse(at)}});
    fetched=now();
   }catch{/* No reports yet, or unreachable: go on without weather, ask again. */}
  },
  // The one report the signed weather values come from, with all its fields.
  report({originIcao,anchorUtc}){
   const anchor=Date.parse(anchorUtc),found=snapshot(originIcao,anchor);
   if(!found)return null;
   try{
    const rows=JSON.parse(found.bytes.toString("utf8")).filter(r=>r?.icaoId===originIcao&&["METAR","SPECI"].includes(r.metarType)&&
     Number.isSafeInteger(r.obsTime)&&r.obsTime*1000<=anchor&&anchor-r.obsTime*1000<=21600000&&r.obsTime*1000<=Date.parse(found.entry.fetchedAtUtc));
    const newest=Math.max(...rows.map(r=>r.obsTime)),matches=rows.filter(r=>r.obsTime===newest);
    return matches.length===1&&Math.max(found.commit.at,Date.parse(found.entry.fetchedAtUtc))<=anchor?matches[0]:null;
   }catch{return null}
  },
  rows({memberKey,originIcao,selectedNativeTUtc,anchorUtc}){
   const found=snapshot(originIcao,Date.parse(anchorUtc));
   if(!found)return [];
   const {commit,entry,bytes}=found;
   try{
    const durable=Math.max(commit.at,Date.parse(entry.fetchedAtUtc));
    return compileReviewedDurableNoaaMetar({memberKey,originIcao,selectedNativeTUtc,predictionIssueUtc:anchorUtc,
     fetchedAtUtc:entry.fetchedAtUtc,durableReadAtUtc:new Date(durable).toISOString(),responseBytes:bytes,
     reviewedResponseSha256:entry.sha256,reviewedPurposeSha256:hash(readFileSync(WEATHER_REVIEW)),
     independentRightsReviewAccepted:true},{reportingCeiling:true}).observations;
   }catch{return []}
  }
 });
}

let shared=null;
/** True for an input this process works out itself, so no outside reader is
 * needed for it. Weather counts only in a job that has it switched on. */
export const suppliedHere=f=>f==="airport_congestion_1h"||DERIVED_FIELDS.includes(f)&&recordWeather()!==null;

/** The weather source for this process, or null unless the job turns it on. */
export function recordWeather(env=process.env){
 if(env.UV022_RECORD_WEATHER!=="1")return null;
 return shared??=createWeatherAsOf({remote:env.UV022_WEATHER_REMOTE||"origin"});
}
