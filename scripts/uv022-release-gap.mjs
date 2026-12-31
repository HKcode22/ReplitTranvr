// Signatures are bound to the released code. A release while a kept record still
// waits for its outcome would void it, so release only in a gap between days.
//   node scripts/uv022-release-gap.mjs            (exit 0 safe now, 3 wait)
import {readdirSync,readFileSync} from "node:fs";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {loadPausedHorizons} from "../server/collection/paused-horizons.mjs";
import {outcomeSettings} from "./uv022-outcome-request-compose.mjs";

const HOUR=3600000;
// A release itself takes about this long to check and pin.
export const RELEASE_HOURS=2;

// For each planned day: from its first request that can lead to a label until the
// last outcome can no longer be matched.
export function busyPeriods(root,{paused=loadPausedHorizons(),settleHours=outcomeSettings(root).settleHours}={}){
 const base=join(root,"config/phase6b"),periods=[];
 for(const cycle of readdirSync(base).filter(n=>/^cycle-\d{2}$/.test(n)))
  for(const file of readdirSync(join(base,cycle)).filter(n=>/^phase6-source-day-\d{2}\.json$/.test(n))){
   const templates=JSON.parse(readFileSync(join(base,cycle,file),"utf8")).templates
    // A 24-hour record never waits for an outcome, so a release cannot void one.
    .filter(t=>!paused.includes(t.horizon)&&t.horizon!=="T-24h");
   if(!templates.length)continue;
   periods.push({from:Math.min(...templates.map(t=>Date.parse(t.scheduledRequestUtc))),
    until:Math.max(...templates.map(t=>Date.parse(t.serviceWindowEndUtc)))+settleHours*HOUR});
  }
 return periods.sort((a,b)=>a.from-b.from);
}

// A 24-hour record is being written and witnessed from its request until its
// cutoff. A release in between would change the code under it.
export function captureWindows(root,{paused=loadPausedHorizons()}={}){
 const base=join(root,"config/phase6b"),windows=[];
 if(paused.includes("T-24h"))return windows;
 for(const cycle of readdirSync(base).filter(n=>/^cycle-\d{2}$/.test(n)))
  for(const file of readdirSync(join(base,cycle)).filter(n=>/^phase6-source-day-\d{2}\.json$/.test(n))){
   const templates=JSON.parse(readFileSync(join(base,cycle,file),"utf8")).templates.filter(t=>t.horizon==="T-24h");
   if(!templates.length)continue;
   windows.push({from:Math.min(...templates.map(t=>Date.parse(t.scheduledRequestUtc))),
    until:Math.max(...templates.map(t=>Date.parse(t.earliestPlannedCutoffUtc)))});
  }
 return windows.sort((a,b)=>a.from-b.from);
}

export function releaseGap(periods,nowMs,hours=RELEASE_HOURS){
 const clash=periods.find(p=>nowMs<p.until&&nowMs+hours*HOUR>p.from);
 if(!clash)return {safeNow:true,nextBusyUtc:periods.find(p=>p.from>nowMs)?.from??null};
 // Walk forward to the first gap long enough for a release.
 let at=clash.until;
 for(const p of periods)if(p.until>at&&p.from<at+hours*HOUR)at=p.until;
 return {safeNow:false,safeFromUtc:at};
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const root=process.cwd();
 const out=releaseGap([...busyPeriods(root),...captureWindows(root)].sort((a,b)=>a.from-b.from),Date.now());
 const iso=ms=>ms===null?null:new Date(ms).toISOString();
 console.log(JSON.stringify(out.safeNow?{safeNow:true,nextBusyUtc:iso(out.nextBusyUtc)}:{safeNow:false,safeFromUtc:iso(out.safeFromUtc)}));
 if(!out.safeNow)process.exitCode=3;
}
