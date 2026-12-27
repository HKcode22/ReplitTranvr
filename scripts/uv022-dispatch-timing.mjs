// How far ahead of its own clock each worker looks. Not cycle facts.
// The relay only wakes about every ten minutes, while a source request is
// valid for one minute and PRE for a few minutes: a worker must therefore
// pick work up early and wait, or keep watching.
import {readFileSync,readdirSync} from "node:fs";
import {join} from "node:path";
import {fileURLToPath} from "node:url";

export const ROOT=join(fileURLToPath(new URL(".",import.meta.url)),"..");
const need=(x,c)=>{if(!x)throw Error("UV022_DISPATCH_TIMING_"+c)};
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;

export function loadDispatchTiming(root=ROOT){
 const t=JSON.parse(readFileSync(join(root,"config/phase6b/dispatch-timing.json"),"utf8"));
 // The database refuses a prearm more than two hours early. A lead under
 // fifteen minutes can fall between two relay wakes.
 need(t.schema==="travnr.uv022.dispatch-timing.v1"&&int(t.sourceLeadSeconds,900,3600)&&
  int(t.sessionSeconds,0,1800)&&int(t.tickSeconds,5,120)&&int(t.maxConsecutiveFailures,1,60),"SETTINGS");
 return Object.freeze(t);
}
// Planned request times of every committed cycle.
export function plannedRequestTimes(root=ROOT){
 const base=join(root,"config/phase6b"),out=[];
 for(const dir of readdirSync(base).filter(n=>/^cycle-[0-9]+$/.test(n)))
  for(const f of readdirSync(join(base,dir)).filter(n=>/^phase6-source-day-.*\.json$/.test(n)))
   for(const t of JSON.parse(readFileSync(join(base,dir,f),"utf8")).templates??[]){
    const at=Date.parse(t.scheduledRequestUtc);need(Number.isFinite(at),"PLAN_TIME");out.push(at);
   }
 return out;
}
// Flights of one request have cutoffs for up to a day after it.
export const collectionActive=(now,times)=>times.some(at=>at>=now-24*3600000&&at<=now+3600000);
