#!/usr/bin/env node
// Runs one existing --once worker repeatedly while a cycle is collecting.
// Every tick is a fresh process with all of that worker's own checks; this
// wrapper grants nothing. Outside a cycle it runs exactly one tick.
import {spawnSync} from "node:child_process";
import {setTimeout as sleep} from "node:timers/promises";
import {pathToFileURL} from "node:url";
import {loadDispatchTiming,plannedRequestTimes,collectionActive} from "./uv022-dispatch-timing.mjs";

// Ticks apart after repeated failure: 4 x 30 s stays inside the writing window.
export const SLOWED=4;
// An unbroken run of failures may also be this session itself: one started
// during a release holds outdated approvals and can never succeed. It hands
// over after one wake interval, when a fresh run is already queued behind it.
export const HANDOVER_MS=11*60000;
export async function runSession({tick,timing,active,now=Date.now,wait=sleep}){
 const end=now()+(active?timing.sessionSeconds*1000:0);
 let ticks=0,failed=0,streak=0,since=0,last=0;
 for(;;){
  const code=await tick();ticks++;
  if(code===0)streak=0;else{if(!streak)since=now();failed++;streak++;last=code;}
  // One stuck item fails every tick while others still fall due, and records
  // have three minutes. So repeated failure slows the session, never ends it:
  // these workers buy nothing, and an uncertain write is never redone.
  const pause=timing.tickSeconds*1000*(streak>=timing.maxConsecutiveFailures?SLOWED:1);
  if(now()+pause>=end||streak>=timing.maxConsecutiveFailures&&now()-since>=HANDOVER_MS)break;
  await wait(pause);
 }
 return Object.freeze({ticks,failed,exitCode:last});
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const args=process.argv.slice(2);
 if(args[0]!=="--"||!/^scripts\/uv022-[a-z0-9-]+\.mjs$/.test(args[1]??"")){
  console.error("UV022_SESSION_LOOP_USAGE");process.exit(2);
 }
 const r=await runSession({timing:loadDispatchTiming(),active:collectionActive(Date.now(),plannedRequestTimes()),
  // Each tick loads modules the way this process was started.
  tick:()=>spawnSync(process.execPath,[...process.execArgv,...args.slice(1)],{stdio:"inherit"}).status??2});
 console.log(JSON.stringify({status:"UV022_SESSION_DONE",ticks:r.ticks,failed:r.failed}));
 process.exitCode=r.exitCode;
}
