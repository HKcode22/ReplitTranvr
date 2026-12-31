// How many provider units the signed day plans need in each billing month, so a
// shared key is not used up unseen. Reads committed files only; no request.
// The `pilot` branch can share the key: its client stops itself at 1,200 units a
// day (AERODATABOX_DAILY_UNIT_CAP), so that worst case is shown as well.
//   node scripts/uv022-unit-forecast.mjs <quota> <first reset, UTC> [outcome units a day] [pilot units a day]
import {readFileSync,readdirSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";

export const PILOT_DAILY_UNIT_CAP=1200;
export function unitForecast({plans,paused=[],outcomePerDay=40,otherPerDay=PILOT_DAILY_UNIT_CAP,quota,firstResetUtc}){
 const first=new Date(firstResetUtc);
 if(!Number.isFinite(first.getTime())||!(quota>0)||!(otherPerDay>=0))throw Error("UV022_FORECAST_INPUT");
 const month=n=>{const d=new Date(first);d.setUTCMonth(d.getUTCMonth()+n);return d.getTime()};
 const periods=new Map();
 const add=(atMs,kind,units)=>{
  let n=0;while(atMs>=month(n))n++;
  while(atMs<month(n-1))n--;
  const key=new Date(month(n-1)).toISOString();
  const p=periods.get(key)??{fromUtc:key,toUtc:new Date(month(n)).toISOString(),collection:0,outcomes:0};
  p[kind]+=units;periods.set(key,p);
 };
 const outcomeDays=new Set();
 for(const plan of plans)for(const t of plan.templates){
  if(paused.includes(t.horizon))continue;
  add(Date.parse(t.scheduledRequestUtc),"collection",t.apiUnitsPerAttempt*t.maxAttempts);
  outcomeDays.add(t.budgetDayUtc);
 }
 // Outcome requests follow the service day.
 for(const day of outcomeDays)add(Date.parse(day+"T12:00:00.000Z")+86400000,"outcomes",outcomePerDay);
 return [...periods.values()].sort((a,b)=>a.fromUtc.localeCompare(b.fromUtc))
  .map(p=>{const needed=p.collection+p.outcomes,otherWorstCase=otherPerDay*Math.round((Date.parse(p.toUtc)-Date.parse(p.fromUtc))/86400000);
   return {...p,needed,leftForOthers:quota-needed,otherWorstCase,spareInWorstCase:quota-needed-otherWorstCase};});
}

export function readPlans(folder){
 return readdirSync(folder).filter(f=>/^phase6-source-day-\d+\.json$/.test(f)).sort()
  .map(f=>JSON.parse(readFileSync(resolve(folder,f),"utf8")));
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const [quota,firstResetUtc,outcome,other]=process.argv.slice(2);
 console.log(JSON.stringify(unitForecast({plans:readPlans("config/phase6b/cycle-02"),
  paused:JSON.parse(readFileSync("config/phase6b/paused-horizons.json","utf8")).paused,
  quota:Number(quota),firstResetUtc,outcomePerDay:outcome===undefined?40:Number(outcome),
  otherPerDay:other===undefined?PILOT_DAILY_UNIT_CAP:Number(other)}),null,1));
}
