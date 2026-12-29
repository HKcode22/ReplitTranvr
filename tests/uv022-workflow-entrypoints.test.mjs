import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";

// Loads every script the protected workflows run, with the same node flags the
// job passes. A job that cannot load its own code fails only in production
// otherwise: tests run with a TypeScript loader the job may not have.
// The complete-main overlay keeps main's workflows, so this runs on the branch tree.
const skip=import.meta.url.includes("/.uv022-main/")&&"complete-main overlay keeps main's workflows";
const workflows=skip?[]:[".github/workflows/phase6-private-transport-two-login-readonly-manual.yml",
 ".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml"];
const commands=new Map();
for(const file of workflows)for(const line of readFileSync(file,"utf8").split("\n")){
 const m=/^\s*(?:run:\s*)?node( --import tsx)? (?:scripts\/uv022-session-loop\.mjs -- )?(scripts\/uv022-[a-z0-9-]+\.mjs)\b/.exec(line);
 if(m)commands.set((m[1]?"tsx ":"plain ")+m[2],{flags:m[1]?["--import","tsx"]:[],script:m[2]});
}

test("the workflows name the scripts this test loads",{skip},()=>{
 const scripts=[...commands.values()].map(c=>c.script);
 for(const name of ["branch-later-runtime","pre-attest-once","collection-yield","day-publication"])
  assert.ok(scripts.includes("scripts/uv022-"+name+".mjs"),name);
});
for(const [name,{flags,script}] of commands)test("loads as the job runs it: "+name,()=>{
 const r=spawnSync(process.execPath,[...flags,"--input-type=module","-e",
  "await import("+JSON.stringify("./"+script)+")"],{env:{PATH:process.env.PATH},encoding:"utf8",timeout:60000});
 // A script with no import guard may refuse for want of its settings. It must
 // never fail to load.
 assert.doesNotMatch(r.stderr,/ERR_MODULE_NOT_FOUND|ERR_UNKNOWN_FILE_EXTENSION|ERR_UNSUPPORTED|SyntaxError/);
 assert.ok(r.status===0||/^UV022_/.test(r.stderr),r.stderr.slice(0,600));
});
test("scripts started by those jobs load too",{skip},()=>{
 for(const script of ["scripts/uv022-pre-attest-execution.mjs"]){
  const r=spawnSync(process.execPath,["--input-type=module","-e","await import("+JSON.stringify("./"+script)+")"],
   {env:{PATH:process.env.PATH},encoding:"utf8",timeout:60000});
  assert.equal(r.status,0,r.stderr.slice(0,600));
 }
});
