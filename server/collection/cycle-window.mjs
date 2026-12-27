// Is any configured cycle close enough to need collection jobs? Read from the
// committed cycle settings, so a new cycle needs a new settings file and no
// code change. If anything cannot be read, the answer is "open": a setup
// mistake must never silently stop collection.
import {readFileSync,readdirSync} from "node:fs";
import {join} from "node:path";

const HOUR=3600000;
// Overridable per cycle with wakeLeadHours / wakeTailHours in its settings.
export const DEFAULT_LEAD_HOURS=96,DEFAULT_TAIL_HOURS=96;
const hours=(v,fallback)=>v===undefined?fallback:Number.isFinite(v)&&v>=0&&v<=24*60?v:NaN;

export function readCycleWindows(root=".",{read=readFileSync,list=readdirSync}={}){
 const base=join(root,"config","phase6b"),windows=[],unreadable=[];
 let names;
 try{names=list(base).filter(n=>/^cycle-\d{2,}$/.test(n))}catch{return {windows,unreadable:[base]}}
 for(const name of names){
  let text;
  // A folder without stage settings is not a cycle that can be staged.
  try{text=String(read(join(base,name,"stage-settings.json"),"utf8"))}
  catch(e){if(e?.code!=="ENOENT")unreadable.push(name);continue}
  try{
   const settings=JSON.parse(text),days=JSON.parse(String(read(join(root,settings.geometry),"utf8"))).days;
   const starts=days.map(d=>Date.parse(d.conservativeStartUtc)),ends=days.map(d=>Date.parse(d.conservativeEndUtc));
   const fromMs=Math.min(...starts)-hours(settings.wakeLeadHours,DEFAULT_LEAD_HOURS)*HOUR,
    toMs=Math.max(...ends)+hours(settings.wakeTailHours,DEFAULT_TAIL_HOURS)*HOUR;
   if(!Number.isFinite(fromMs)||!Number.isFinite(toMs)||toMs<=fromMs)throw Error("WINDOW");
   windows.push({cycle:settings.cycle,fromMs,toMs});
  }catch{unreadable.push(name)}
 }
 return {windows,unreadable};
}

export function collectionWindow({windows,unreadable},now){
 if(unreadable.length||!windows.length)return {open:true,reason:"CYCLE_SETTINGS_UNREADABLE_OR_ABSENT",unreadable};
 const inside=windows.find(w=>now>=w.fromMs&&now<w.toMs);
 if(inside)return {open:true,reason:"INSIDE_CYCLE_WINDOW",cycle:inside.cycle};
 const next=windows.filter(w=>w.fromMs>now).sort((a,b)=>a.fromMs-b.fromMs)[0];
 return {open:false,reason:"BETWEEN_CYCLES",nextOpensUtc:next?new Date(next.fromMs).toISOString():null};
}
