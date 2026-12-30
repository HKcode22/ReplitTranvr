import test from "node:test";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {cpSync,mkdtempSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {clearLocalCut} from "../scripts/uv022-outcome-request-compose.mjs";

const repo=new URL("..",import.meta.url).pathname;
// The builder needs the TypeScript loader, as the staging job runs it.
const run=(script,env={})=>execFileSync(process.execPath,["--import","tsx","--input-type=module","-e",script],
 {cwd:repo,encoding:"utf8",env:{...process.env,...env},stdio:["ignore","pipe","pipe"],maxBuffer:1<<26});

test("cycle 3 is built by rule from cycle 2 and switches on only under a matching standing approval",()=>{
 const root=mkdtempSync(join(tmpdir(),"uv022-successor-"));
 try{
  for(const dir of ["config","CURRENT_GOVERNANCE","scripts","server"])cpSync(join(repo,dir),join(root,dir),{recursive:true});
  const out=JSON.parse(run(`
   import {createHash,generateKeyPairSync,createPublicKey} from "node:crypto";
   const root=process.env.ROOT;
   const successor=await import("./scripts/uv022-cycle-successor.mjs");
   const stage=await import("./scripts/uv022-cycle-stage.mjs");
   const sign=await import("./scripts/uv022-owner-standing-authorization-sign.mjs");
   const {verifyCalendarApproval}=await import("./server/collection/cycle-switch.mjs");
   const {roundTimeMs}=await import("./server/collection/cycle-seed-beacon.mjs");
   const frozenAt=Date.parse("2027-02-19T12:00:00.000Z");
   const {readFileSync}=await import("node:fs");
   const earlier=JSON.parse(readFileSync(root+"/config/phase6b/cycle-02/frame-readback-2027-01-06.json","utf8"));
   const readFrame=async geometry=>({...earlier,geometrySha256:createHash("sha256").update(JSON.stringify(geometry)).digest("hex"),observedAtUtc:new Date(frozenAt).toISOString()});
   const previousSettingsPath="config/phase6b/cycle-02/stage-settings.json";
   let changedFrame="";
   try{await successor.freeze({root,cycle:3,previousSettingsPath,nowMs:frozenAt,readFrame:async g=>({...await readFrame(g),frameSha256:"0".repeat(64)})});}catch(e){changedFrame=e.message}
   const frozen=await successor.freeze({root,cycle:3,previousSettingsPath,nowMs:frozenAt,readFrame});
   const signature="ab".repeat(48),randomness=createHash("sha256").update(Buffer.from(signature,"hex")).digest("hex");
   const fetchJson=async url=>({round:Number(url.split("/").pop()),signature,randomness});
   let tooEarly="";
   try{await successor.complete({root,cycle:3,remainingUnits:58000,fetchJson,nowMs:frozenAt});}catch(e){tooEarly=e.message}
   const done=await successor.complete({root,cycle:3,remainingUnits:58000,fetchJson,nowMs:roundTimeMs(frozen.seedRound)+1000});
   const built=stage.buildStage({root,settingsPath:"config/phase6b/cycle-03/stage-settings.json",codeSha40:"a".repeat(40)});
   const checked=stage.checkStage(built);
   const {privateKey}=generateKeyPairSync("ed25519");
   const keyPem=privateKey.export({type:"pkcs8",format:"pem"});
   const fingerprint=createHash("sha256").update(createPublicKey(privateKey).export({type:"spki",format:"der"})).digest("hex");
   const signedAt=Date.parse("2027-01-02T00:00:00.000Z"),now=Date.parse("2027-02-20T00:00:00.000Z");
   const approve=(over={})=>{const r=sign.signStandingAuthorization({keyPem,body:sign.buildStandingBody(root,signedAt,over)});return JSON.stringify(r.wire)};
   const tryIt=(text,standing=built.standing,input=built.input)=>{try{return verifyCalendarApproval(text,input,fingerprint,standing,now).admit===true?"ADMIT":"?"}catch(e){return e.message}};
   console.log(JSON.stringify({frozen,done,tooEarly,changedFrame,days:built.input.calendarDays.length,checked:!!checked,cycle:built.settings.cycle,
    first:built.input.calendarDays[0].startUtc,planned:built.standing.plannedUnits,
    admit:tryIt(approve()),
    capped:tryIt(approve({perCycleUnitCap:1000})),
    otherCode:tryIt(approve({generatorSha256:"0".repeat(64)})),
    cycle2:tryIt(approve(),null)}));
  `,{ROOT:root}));
  assert.equal(out.changedFrame,"UV022_SUCCESSOR_AIRPORT_FRAME_CHANGED");
  assert.equal(out.tooEarly,"UV022_CYCLE_SEED_BEACON_ROUND_NOT_YET_PUBLISHED");
  assert.equal(out.days,31);
  assert.equal(out.cycle,3);
  assert.equal(out.checked,true);
  assert.equal(out.frozen.firstRunDateUtc,"2027-02-27");
  assert.ok(Date.parse(out.first)>Date.parse("2027-02-27T00:00:00Z")-1);
  // Inside the 14-day limit of the standing approval, and after packets held 7 days are due.
  assert.ok(Date.parse(out.first)-Date.parse("2027-02-14T04:00:00Z")<=336*3600000);
  assert.ok(out.planned>0&&out.planned<=45000);
  assert.equal(out.admit,"ADMIT");
  assert.match(out.capped,/STANDING_APPROVAL_REFUSED_PLAN_EXCEEDS_UNIT_CAP/);
  assert.match(out.otherCode,/STANDING_APPROVAL_REFUSED_GENERATOR_CODE_CHANGED/);
  assert.match(out.cycle2,/A_STANDING_APPROVAL_DOES_NOT_COVER_THIS_CYCLE/);
  // A changed seed record no longer reproduces, so nothing can be staged from it.
  const path=join(root,"config/phase6b/cycle-03/prospective-seed.json"),seed=JSON.parse(readFileSync(path,"utf8"));
  writeFileSync(path,JSON.stringify({...seed,crossoverSeed:"0".repeat(64)}));
  assert.throws(()=>run(`
   const stage=await import("./scripts/uv022-cycle-stage.mjs");
   stage.buildStage({root:process.env.ROOT,settingsPath:"config/phase6b/cycle-03/stage-settings.json",codeSha40:"a".repeat(40)});
  `,{ROOT:root}),/UV022_SUCCESSOR_SEED_DOES_NOT_REPRODUCE/);
 }finally{rmSync(root,{recursive:true,force:true})}
});

test("Cycle 3's one-piece windows end at clear local times; only a split window in Chile on run day 25 would not",()=>{
 const days=JSON.parse(run(`
  import {readFileSync} from "node:fs";
  import {lastServiceEnd,successorGeometry} from "./scripts/uv022-cycle-successor.mjs";
  const previous=JSON.parse(readFileSync("config/phase6b/cycle-02/date-geometry-2027-01-02.json","utf8"));
  console.log(JSON.stringify(successorGeometry({root:process.cwd(),cycle:3,predecessorLastServiceEndUtc:lastServiceEnd(previous)}).days));`)),hour=3600000;
 const zones=["America/Los_Angeles","America/Santiago","Pacific/Easter","America/Asuncion","Africa/Casablanca","Africa/Cairo","Europe/Paris","Asia/Jerusalem","Australia/Sydney","Pacific/Auckland"];
 const unclear=hours=>days.flatMap(d=>zones.flatMap(z=>hours.map(h=>Date.parse(d.conservativeStartUtc)+h*hour).filter(t=>clearLocalCut(t,z)!==t).map(()=>d.runDayIndex+" "+z)));
 assert.deepEqual(unclear([0,4,6]),[]);
 assert.deepEqual([...new Set(unclear([2,3,5]))],["25 America/Santiago","25 Pacific/Easter"]);
});
