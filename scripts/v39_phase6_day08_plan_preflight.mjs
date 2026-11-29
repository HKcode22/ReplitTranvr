#!/usr/bin/env node
/** Read-only integrity check for the reviewed Day8 schedule.
 * This validates only frozen planning bytes. It is not a signed draw, a
 * commissioned identity check, SOURCE admission, PRE/Packet B proof, or paid GO.
 */
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";

export const DAY8_PLAN_PATH="data-collection/phase5/planning/phase6-source-day-08.json";
export const DAY8_PLAN_SHA256="5827f74d34db031728ad29b2ea1a98dd548affc82aeb234a4b2993ace5a16dfb";
const HORIZONS=Object.freeze(["T-24h","T-6h","T-90m"]);
const SLOTS=Object.freeze(["HUB","MID_A","MID_B","REGIONAL"]);
const OFFSETS_MS=Object.freeze({"T-24h":24*60*60_000,"T-6h":6*60*60_000,"T-90m":90*60_000});
const hold=reason=>{throw Error("HOLD_DAY8_PREFLIGHT_"+reason);};
const sha256=bytes=>createHash("sha256").update(bytes).digest("hex");
function utc(value){
 const n=Date.parse(value);
 if(typeof value!=="string"||!Number.isFinite(n)||new Date(n).toISOString()!==value)hold("UTC_TIMESTAMP");
 return n;
}

/** Validate byte identity, scope, every 15-minute cutoff, and the bounded
 * original first window. The result deliberately grants no runtime authority.
 */
export function inspectDay8Plan(bytes=readFileSync(DAY8_PLAN_PATH)){
 if(!Buffer.isBuffer(bytes)||bytes.length<100||bytes.length>500_000||sha256(bytes)!==DAY8_PLAN_SHA256)hold("EXACT_REVIEWED_PLAN_BYTES");
 let plan;try{plan=JSON.parse(bytes.toString("utf8"));}catch{hold("PLAN_JSON");}
 const start="2026-12-03T04:00:00.000Z",startMs=utc(start);
 if(plan?.schema!=="v39.phase6.reviewed-future-day-source-plan.v1"||plan.runDayIndex!==8||
    plan.expectedServiceStartUtc!==start||plan.expectedDrawType!=="PAIR_REPLAY"||
    !Array.isArray(plan.templates)||plan.templates.length!==192)hold("DAY8_SCOPE");

 const schedule=[],windowStarts=[startMs,startMs+3*60*60_000];
 for(const horizon of HORIZONS){
  const rows=plan.templates.filter(row=>row.horizon===horizon);
  if(rows.length!==64)hold("HORIZON_DENOMINATOR_"+horizon);
  const byWindow=new Map();
  for(const row of rows){
   if(row.runDayIndex!==8||!SLOTS.includes(row.slot)||row.providerQueryDirection!=="Departure"||
      !windowStarts.includes(utc(row.serviceWindowStartUtc))||utc(row.serviceWindowEndUtc)!==utc(row.serviceWindowStartUtc)+2*60*60_000||
      row.maxAttempts!==1||row.apiUnitsPerAttempt!==2||row.maxResponseAndPersistSeconds!==180)hold("QUERY_SCOPE_"+horizon);
   const windowStart=utc(row.serviceWindowStartUtc),dispatch=utc(row.scheduledRequestUtc),cutoff=utc(row.earliestPlannedCutoffUtc);
   const byDispatch=byWindow.get(windowStart)??new Map();
   const slots=byDispatch.get(dispatch)??[];slots.push(row);byDispatch.set(dispatch,slots);byWindow.set(windowStart,byDispatch);
  }
  if(byWindow.size!==2||windowStarts.some(value=>!byWindow.has(value)))hold("PAIRED_SERVICE_WINDOWS_"+horizon);
  for(const [windowIndex,windowStart] of windowStarts.entries()){
   const dispatches=byWindow.get(windowStart);
   if(dispatches.size!==8)hold("SCHEDULE_GRID_"+horizon);
   for(let sequence=0;sequence<8;sequence++){
    const cutoff=windowStart-OFFSETS_MS[horizon]+sequence*15*60_000,dispatch=cutoff-15*60_000;
    const scheduled=dispatches.get(dispatch);
    if(!scheduled||scheduled.length!==4)hold("SCHEDULE_GRID_"+horizon);
    const ordered=scheduled.slice().sort((a,b)=>SLOTS.indexOf(a.slot)-SLOTS.indexOf(b.slot));
    if(ordered.some((row,index)=>row.slot!==SLOTS[index]||row.scheduledRequestUtc!==new Date(dispatch).toISOString()||
      row.earliestPlannedCutoffUtc!==new Date(cutoff).toISOString()||
      row.queryKey!==`p6.d8.${row.slot}.${horizon}.s${windowIndex+1}.p1.r${sequence+1}`))hold("SCHEDULE_GRID_"+horizon);
   }
  }
  const first=(startMs-OFFSETS_MS[horizon])-15*60_000;
  const firstRows=byWindow.get(startMs).get(first).slice().sort((a,b)=>SLOTS.indexOf(a.slot)-SLOTS.indexOf(b.slot));
  const firstCutoff=new Date(startMs-OFFSETS_MS[horizon]).toISOString();
  schedule.push({horizon,templateCount:rows.length,firstDispatchUtc:new Date(first).toISOString(),firstCutoffUtc:firstCutoff,
   firstQueryKeys:firstRows.map(row=>row.queryKey),serviceWindows:windowStarts.map(value=>new Date(value).toISOString()),
   prearmOpensUtc:new Date(first-90*60_000).toISOString(),prearmClosesUtc:new Date(first-15*60_000).toISOString(),
   maximumFirstWindowChildDispatches:4,maximumFirstWindowApiUnits:8});
 }
 return Object.freeze({schema:"v39.phase6.day08-plan-preflight.v1",status:"EXACT_DAY8_SCHEDULE_PREFLIGHT_ONLY_NO_SOURCE_NO_PAID_GO",
  planSha256:DAY8_PLAN_SHA256,runDayIndex:8,expectedServiceStartUtc:start,expectedDrawType:plan.expectedDrawType,
  templateCount:plan.templates.length,horizons:schedule,maximumFirstWindowSourceQueries:12,maximumFirstWindowSourceApiUnits:24,
  boundedPostApiUnits:8,maximumCombinedApiUnits:32,signedDrawVerified:false,identityEligibilityVerified:false,
  sourceAdmissions:0,packetBRowsVerified:0,phase6PaidGo:false});
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{console.log(JSON.stringify(inspectDay8Plan(),null,2));}
 catch(error){console.error(error instanceof Error?error.message:"HOLD_DAY8_PREFLIGHT_UNKNOWN");process.exitCode=2;}
}
