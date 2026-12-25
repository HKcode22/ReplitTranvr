import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
const wf=readFileSync(".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","utf8");
const owner=readFileSync("AGENTS.md","utf8");
const clean=owner.startsWith("> **MANDATORY NEXT-GPT CONTINUATION HANDOFF");
const block=name=>{
 const start=wf.indexOf("      - name: "+name+"\n");
 assert(start>=0,name);
 const end=wf.indexOf("\n      - name:",start+1);
 return wf.slice(start,end<0?undefined:end);
};
const shell=s=>s.split("        run: |\n")[1].split("\n").map(l=>l.slice(10)).join("\n");
test("S075 named child refusal retains exact comparison, fails closed and discloses no value",{skip:!clean},()=>{
 for(const [name,label,key] of [
 ["Exact existing branch, authorized original day sources and no provider","PREPARE","P5_CD_GH_PRE_APPROVED_CODE_SHA"],
 ["Verify exact clean-branch actor and separate paid child before opening restricted reader","SOURCE_BATCH","V39_P5_APPROVED_CODE_SHA"],
 ["Reject wrong owner, STOP, foreign calendar, and any provider before SQL","PRE","P5_CD_GH_PRE_APPROVED_CODE_SHA"]]){
  const b=block(name), guards=b.split("\n").filter(l=>l.startsWith("          test "));
  assert(guards.length>=14);
  assert(guards.every(l=>l.includes("UV022_ADMISSION_HOLD_"+label+"_")&&l.endsWith("exit 2; }")));
  const pin=guards.find(l=>l.includes("test \"$"+key+"\" = \"$GITHUB_SHA\""));
  assert(pin);
  for(const matches of [true,false]){
   const env={GITHUB_SHA:"test-head",[key]:matches?"test-head":"DO_NOT_DISCLOSE"};
   const r=spawnSync("bash",["-c","set -Eeuo pipefail\n"+pin.trim()+"\necho ADMITTED"],{env,encoding:"utf8"});
   assert.equal(r.status,matches?0:2);
   assert.equal(r.stdout.trim(),matches?"ADMITTED":"UV022_ADMISSION_HOLD_"+label+"_APPROVED_CODE_PIN");
   assert.doesNotMatch(r.stdout+r.stderr,/DO_NOT_DISCLOSE/);
  }
 }
});
test("S075 protected observer checks all existing approval comparisons, never authorizes an actor",{skip:!clean},()=>{
 const b=block("Observe existing protected admission predicates without provider or database credentials");
 assert(!/DATABASE_URL|AERODATABOX_API_KEY|RAPIDAPI_KEY|ROLE_PLAN_BASE64/.test(b));
 const env={GITHUB_SHA:"new-sha",V39_P5_APPROVED_CODE_SHA:"023c47ac9577a798a79ba76f5ee8ba28ca6aa480",P5_CD_GH_PRE_APPROVED_CODE_SHA:"never-output-this",V39_P5_SOURCE_OWNER_APPROVED:"1",V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",V39_P5_SEVEN_REST_BUDGET_SIGNED:"1",V39_PHASE5_FREEZE_SIGNED:"1",V39_P5_SOURCE_DB_ROLE_REVIEWED:"1",V39_PHASE6_PROCESS_ARMED:"0",P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",P5_CD_GH_PRE_MODE:"PHASE6_APPROVED",P5_CD_GH_PRE_ARMED:"1",P5_CD_GH_PRE_STOP:"0",P5_CD_GH_PREPARE_ARMED:"1",P5_CD_GH_PREPARE_PRIVATE_DAY_APPROVED:"1",P6_PRIVATE_LATER_ENROLL_ENABLED:"1"};
 const r=spawnSync("bash",["-c",shell(b)],{env,encoding:"utf8"});
 assert.equal(r.status,0,r.stderr);
 assert.match(r.stdout,/SOURCE_CODE_PIN_CURRENT HOLD/);
 assert.match(r.stdout,/SOURCE_CODE_PIN_PREVIOUS_OBSERVED MATCH/);
 assert.match(r.stdout,/PRE_CODE_PIN_CURRENT HOLD/);
 assert.match(r.stdout,/PAID_PROCESS_ARM HOLD/);
 assert.match(r.stdout,/PRE_STOP_CLEAR MATCH/);
 assert.match(r.stdout,/UV022_EXISTING_ADMISSION_OBSERVED_NOT_PAID_GO/);
 assert.doesNotMatch(r.stdout+r.stderr,/never-output-this|new-sha|023c47ac9577a798a79ba76f5ee8ba28ca6aa480/);
});
