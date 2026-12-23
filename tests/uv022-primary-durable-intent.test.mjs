import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,chmodSync,rmSync,readdirSync,readFileSync,writeFileSync,symlinkSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {claimDurableWakeSlot,verifyDurableIntentDirectory,runCycleOnePrimary} from "../scripts/uv022-primary-cycle-intent-scheduler.mjs";
const a="a".repeat(40),b="b".repeat(40);
const setup=()=>{const d=mkdtempSync(join(tmpdir(),"uv022-primary-ledger-"));chmodSync(d,0o700);return d};
const slot=()=>{const t=Date.now()-2000;return {id:"0123456789abcdef",type:"DUE",atMs:t,utc:new Date(t).toISOString()}};
test("S114 first primary physical-slot claim is atomic and restart cannot replay same code or new SHA",()=>{
 const directory=setup();
 try{
  const s=slot();
  assert.equal(claimDurableWakeSlot({directory,code:a,slot:s}),true);
  assert.equal(claimDurableWakeSlot({directory,code:a,slot:s}),false);
  // Code changes must NOT make previously attempted signed C1 instant new.
  assert.equal(claimDurableWakeSlot({directory,code:b,slot:s}),false);
  assert.equal(readdirSync(directory).length,1);
  const v=JSON.parse(readFileSync(join(directory,readdirSync(directory)[0]),"utf8"));
  assert.equal(v.code,a);assert.equal(v.slotId,s.id);
  assert.equal(v.paidGo,false);assert.equal(v.providerCalls,0);
  assert.equal(v.databaseWrites,0);
 }finally{rmSync(directory,{recursive:true,force:true})}
});
test("S114 independent future physical slots can be claimed without unlock or replay",()=>{
 const directory=setup();
 try{
  const s=slot();
  assert.equal(claimDurableWakeSlot({directory,code:a,slot:s}),true);
  const future={...s,id:"1111111111111111",type:"EARLY"};
  assert.equal(claimDurableWakeSlot({directory,code:a,slot:future}),true);
  assert.equal(readdirSync(directory).length,2);
 }finally{rmSync(directory,{recursive:true,force:true})}
});
test("S114 incomplete, damaged or forged prior marker never silently permits dispatch",()=>{
 const directory=setup();
 try{
  const s=slot();
  assert.equal(claimDurableWakeSlot({directory,code:a,slot:s}),true);
  const p=join(directory,readdirSync(directory)[0]);
  writeFileSync(p,"{\"paidGo\":true}\n",{mode:0o600});
  assert.throws(()=>claimDurableWakeSlot({directory,code:a,slot:s}),/DURABLE_PRIOR_UNVERIFIED/);
 }finally{rmSync(directory,{recursive:true,force:true})}
});
test("S114 missing, relative, group-accessible or symlink ledger refuses before GitHub I/O",()=>{
 const dir=setup(),s=slot(),linked=dir+"-symlink";
 try{
  assert.throws(()=>claimDurableWakeSlot({directory:"relative",code:a,slot:s}),/DURABLE_CLAIM_INVALID/);
  assert.throws(()=>claimDurableWakeSlot({directory:dir+"-absent",code:a,slot:s}),/DURABLE_LEDGER_UNAVAILABLE/);
  chmodSync(dir,0o750);
  assert.throws(()=>claimDurableWakeSlot({directory:dir,code:a,slot:s}),/DURABLE_LEDGER_INSECURE/);
  chmodSync(dir,0o700);
  symlinkSync(dir,linked);
  assert.throws(()=>claimDurableWakeSlot({directory:resolve(linked),code:a,slot:s}),/DURABLE_LEDGER_INSECURE/);
  assert.deepEqual(readdirSync(dir),[]);
 }finally{rmSync(linked,{force:true});rmSync(dir,{recursive:true,force:true})}
});
test("S114 elapsed windows, wrong slot UTC and unsafe code cannot be claimed",()=>{
 const directory=setup(),s=slot();
 try{
  assert.throws(()=>claimDurableWakeSlot({directory,code:"invalid",slot:s}),/DURABLE_CLAIM_INVALID/);
  assert.throws(()=>claimDurableWakeSlot({directory,code:a,slot:{...s,utc:"2026-01-01T00:00:00.000Z"}}),/DURABLE_CLAIM_INVALID/);
  assert.throws(()=>claimDurableWakeSlot({directory,code:a,slot:s,nowMs:s.atMs+120001}),/DURABLE_CLAIM_INVALID/);
  assert.deepEqual(readdirSync(directory),[]);
 }finally{rmSync(directory,{recursive:true,force:true})}
});
test("S114 disarmed primary never touches ledger, network or provider",async()=>{
 let fetchCalls=0;
 await assert.rejects(runCycleOnePrimary({env:{UV022_AUTO_INTENTS_ARMED:"0"},fetcher:async()=>{fetchCalls++}}),/STOP_DEFAULT/);
 assert.equal(fetchCalls,0);
});

test("S114 armed primary refuses missing durable ledger BEFORE reading plans or GitHub dispatch",async()=>{
 let calls=0;
 await assert.rejects(()=>runCycleOnePrimary({env:{
   UV022_AUTO_INTENTS_ARMED:"1",UV022_AUTO_APPROVED_BRANCH_SHA:a,
   UV022_AUTO_ACTIONS_TOKEN:"test_only_".repeat(5),
   UV022_AUTO_INTENT_LEDGER_DIR:"/absent/s114-no-operator-ledger"
 },fetcher:async()=>{calls++;throw Error("UNEXPECTED_NETWORK")}}),
 /DURABLE_LEDGER_UNAVAILABLE/);
 assert.equal(calls,0);
});
test("S114 exact private 0700 ledger is recognized and insecure 0750 is refused",()=>{
 const directory=setup();
 try{
  assert.equal(verifyDurableIntentDirectory(directory),true);
  chmodSync(directory,0o750);
  assert.throws(()=>verifyDurableIntentDirectory(directory),/DURABLE_LEDGER_INSECURE/);
 }finally{rmSync(directory,{recursive:true,force:true})}
});

test("S115 exact ledger preflight must inspect filesystem, never call itself recursively",()=>{
 const s=readFileSync("scripts/uv022-primary-cycle-intent-scheduler.mjs","utf8");
 const fn=s.split("export function verifyDurableIntentDirectory(directory){")[1]?.split("\n}\n")[0];
 assert.ok(fn,"missing exported private-ledger preflight");
 assert.match(fn,/lstatSync\(directory\)/);
 assert.match(fn,/realpathSync\(directory\)/);
 assert.doesNotMatch(fn,/verifyDurableIntentDirectory\(directory\)/);
});

test("G08 startup checks remote exact pin before heartbeat or slot claim; drift refuses",async()=>{
 const directory=setup(),calls=[],lines=[];
 try{
  await assert.rejects(()=>runCycleOnePrimary({env:{
   UV022_AUTO_INTENTS_ARMED:"1",UV022_AUTO_APPROVED_BRANCH_SHA:a,
   UV022_AUTO_ACTIONS_TOKEN:"test_only_".repeat(5),
   UV022_AUTO_INTENT_LEDGER_DIR:directory
  },fetcher:async(url,init)=>{calls.push(init.method);return {ok:true,json:async()=>({object:{sha:b}})}},
  emit:line=>lines.push(line)}),/BRANCH_SHA_DRIFT/);
  assert.deepEqual(calls,["GET"]);assert.deepEqual(lines,[]);
  assert.deepEqual(readdirSync(directory),[]);
 }finally{rmSync(directory,{recursive:true,force:true})}
});
test("G08 idle primary emits exact-pin startup and heartbeat without dispatch or paid claim",async()=>{
 const directory=setup(),calls=[],lines=[];let t=Date.UTC(2026,0,1),sleeps=0;
 try{
  await runCycleOnePrimary({env:{
   UV022_AUTO_INTENTS_ARMED:"1",UV022_AUTO_APPROVED_BRANCH_SHA:a,
   UV022_AUTO_ACTIONS_TOKEN:"test_only_".repeat(5),
   UV022_AUTO_INTENT_LEDGER_DIR:directory
  },fetcher:async(url,init)=>{calls.push(init.method);return {ok:true,json:async()=>({object:{sha:a}})}},
  now:()=>t,sleep:async()=>{t=++sleeps===1?t+300000:Date.UTC(2028,0,1)},
  emit:line=>lines.push(JSON.parse(line))});
  assert.deepEqual(calls,["GET","GET"]);
  assert.deepEqual(lines.map(x=>x.status),["PRIMARY_CYCLE1_STARTUP_PIN_VERIFIED_NOT_PAID","PRIMARY_CYCLE1_HEARTBEAT_PIN_VERIFIED_NOT_PAID","PRIMARY_CYCLE1_ENDED_OR_DISARMED_CYCLE2_NOT_CONFIGURED"]);
  assert.equal(lines[0].code,a);assert.equal(lines[1].code,a);
  assert.ok(lines[0].nextScheduledWakeUtc);
  assert.ok(lines.every(x=>x.paidGo===false&&x.providerCalls===0&&x.databaseWrites===0));
  assert.deepEqual(readdirSync(directory),[]);
 }finally{rmSync(directory,{recursive:true,force:true})}
});
test("G08 heartbeat refuses a changed branch pin without dispatch or replay",async()=>{
 const directory=setup(),calls=[],lines=[];let t=Date.UTC(2026,0,1);
 try{
  await assert.rejects(()=>runCycleOnePrimary({env:{
   UV022_AUTO_INTENTS_ARMED:"1",UV022_AUTO_APPROVED_BRANCH_SHA:a,
   UV022_AUTO_ACTIONS_TOKEN:"test_only_".repeat(5),
   UV022_AUTO_INTENT_LEDGER_DIR:directory
  },fetcher:async(url,init)=>{calls.push(init.method);const sha=calls.length===1?a:b;return {ok:true,json:async()=>({object:{sha}})}},
  now:()=>t,sleep:async()=>{t+=300000},emit:line=>lines.push(JSON.parse(line))}),/BRANCH_SHA_DRIFT/);
  assert.deepEqual(calls,["GET","GET"]);assert.equal(lines.length,1);
  assert.deepEqual(readdirSync(directory),[]);
 }finally{rmSync(directory,{recursive:true,force:true})}
});
