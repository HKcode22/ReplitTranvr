import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {v0116GithubEnv} from "../scripts/v39_phase5b_v0116_owner_once_v39.mjs";

const forbidden=["DATABASE_URL","V39_DATABASE_RUNTIME_URL","P5_V39_PRE_DATABASE_URL","P6_PHASE7_PRE_READBACK_DATABASE_URL",
 "P6_PHASE7_POST_OUTCOME_ISSUER_PRIVATE_KEY_BASE64","P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64","AERODATABOX_API_KEY",
 "RAPIDAPI_KEY","AERODATABOX_WEBHOOK_SECRET","NODE_OPTIONS","NODE_PATH","BASH_ENV"];
test("V0116 metadata and pause-verifier subprocesses receive only scoped OS/GitHub authority",()=>{
 const source=Object.fromEntries(forbidden.map(k=>[k,"private-value"]));
 const actual=v0116GithubEnv({...source,PATH:"/bin",HOME:"/owner",GH_TOKEN:"fixture-github-token",GH_HOST:"other.invalid",LANG:"C",ADB_AUTO_COLLECT:"1"});
 for(const k of forbidden)assert(!Object.hasOwn(actual,k));
 assert.equal(actual.GH_TOKEN,"fixture-github-token");assert.equal(actual.GH_HOST,"github.com");
 assert.equal(actual.ADB_AUTO_COLLECT,"0");assert.equal(actual.V39_PHASE6_PROCESS_ARMED,"0");assert.equal(actual.V39_PHASE6_OWNER_APPROVED,"0");
});
test("actual installer CLI strips ambient reader/signing/runtime hooks before its first gh process",()=>{
 const dir=mkdtempSync(join(tmpdir(),"p5b-v0116-env-")),bin=join(dir,"bin"),trace=join(dir,"child.json");mkdirSync(bin);
 const mock="#!"+process.execPath+"\n"+String.raw`
const fs=require('node:fs'),path=require('node:path');
const keys=`+JSON.stringify(forbidden)+String.raw`;
fs.writeFileSync(path.join(process.env.HOME,'child.json'),JSON.stringify({keys:keys.filter(k=>Object.hasOwn(process.env,k)),args:process.argv.slice(2),flags:[process.env.ADB_AUTO_COLLECT,process.env.V39_PHASE6_PROCESS_ARMED,process.env.V39_PHASE6_OWNER_APPROVED]}));
process.stdout.write('wrong-owner\n');
`;
 writeFileSync(join(bin,"gh"),mock,{mode:0o700});
 const script=new URL("../scripts/v39_phase5b_v0116_owner_once_v39.mjs",import.meta.url).pathname;
 const env={PATH:bin+":"+process.env.PATH,HOME:dir,LANG:"C",DATABASE_URL:"postgres://private@invalid/neondb",
  P6_PHASE7_POST_OUTCOME_ISSUER_PRIVATE_KEY_BASE64:"fixture-private-signing",P6_PHASE7_PRE_READBACK_DATABASE_URL:"fixture-private-reader",
  NODE_OPTIONS:"--no-warnings",NODE_PATH:"/private-not-used",ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",V39_PHASE6_OWNER_APPROVED:"0"};
 try{
  const r=spawnSync(process.execPath,[script,"INSTALL_V0116_ONCE","a".repeat(40),"b".repeat(40),join(dir,"pause.sh"),dir],{env,encoding:"utf8",timeout:10000});
  assert.equal(r.status,2,r.stdout+r.stderr);assert.match(r.stderr,/HOLD_P5B_V0116_OWNER/);
  const child=JSON.parse(readFileSync(trace,"utf8"));assert.deepEqual(child.keys,[]);assert.deepEqual(child.flags,["0","0","0"]);
  assert(child.args.includes("github.com"));assert(!r.stdout.includes("fixture-private"));assert(!r.stderr.includes("fixture-private"));
 }finally{rmSync(dir,{recursive:true,force:true});}
});
