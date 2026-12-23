import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
const p="scripts/uv022-owner-verify-main-pilot-pause-readonly.sh";
const s=readFileSync(p,"utf8");
test("S116 complete-owner inventory is valid Bash and contains NO GitHub/DB/provider writes",()=>{
 const b=spawnSync("bash",["-n",p],{encoding:"utf8",timeout:5000});
 assert.equal(b.status,0,b.stderr);
 for(const forbidden of [
  /\bgh\s+variable\s+set\b/,/\bgh\s+secret\s+set\b/,
  /\bgh\s+workflow\s+run\b/,/\bgh\s+run\s+(?:cancel|rerun)\b/,
  /\bgh\s+api\s+-X\s+(?:POST|PUT|PATCH|DELETE)\b/,
  /\bpsql\b/,/\bDATABASE_URL\b/,/\bAERODATABOX_API_KEY\b/,
  /\bcron-admin\.yml\b/
 ])assert.doesNotMatch(s,forbidden);
 assert.match(s,/G01_AUDIT_MAIN_PAID_STOPPED_PILOT_AND_UV022_CI_ACTIVE=TRUE/);
});
test("S116 all registered 270+ workflows and all 75 pilot files, no selective small sample",()=>{
 for(const token of [
  "repos/$R/actions/workflows?per_page=100",
  "repos/$R/contents/.github/workflows?ref=pilot",
  "PILOT_ACTIVE", "PILOT_CURRENT_HEAD_HAS_NO_SUCCESS",
  "UNEXPECTED_REGISTERED_ACTIVE_OR_MISSING_EXCEPTION",
  "MAIN_PENDING_OR_ACTIVE_", "repos/$R/git/ref/heads/main"
 ])assert.ok(s.includes(token),token);
 assert.match(s,/--paginate/);
 assert.match(s,/-ge 270/);
 assert.match(s,/-ge 50/);
});
test("S116 only audited narrow nonpilot exceptions; no old paid auto-root exceptions",()=>{
 assert.match(s,/454313106/);
 assert.match(s,/418997269/);
 assert.match(s,/420741885/);
 for(const id of ["413126485","413002093","417935834","418975799","419615536"])
  assert.ok(s.includes(id));
 assert.match(s,/ORIGINAL_PAID_OR_AUTONOMOUS_NOT_DISABLED/);
 assert.match(s,/REGISTERED_MANUAL_ORIGINAL_MAIN_NOT_INERT/);
 assert.match(s,/PILOT_CURRENT_HEAD_HAS_NO_SUCCESS/);
});

test("S117 G01 actual Node heredoc validates both manual-only workflow definitions and cannot parse Bash HOLD",()=>{
 const match=s.match(/if node - "\$TMP\/manual-main" "\$TMP\/manual-uv022" <<'CHECK_MANUAL'[\s\S]*?\nfi/);
 assert.ok(match,"the actual validator needs a real heredoc terminator followed by then/else/fi");
 const dir=mkdtempSync(join(tmpdir(),"uv022-g01-heredoc-"));
 const run=(a,b)=>{
  writeFileSync(join(dir,"manual-main"),a);writeFileSync(join(dir,"manual-uv022"),b);
  const script=["set -Eeuo pipefail",
   "TMP="+JSON.stringify(dir),
   'hold(){ printf "G01_AUDIT_HOLD_%s\\n" "$1"; exit 2; }',
   match[0],
   "echo REAL_G01_MANUAL_VALIDATOR_PASS"].join("\n");
  return spawnSync("bash",["-c",script],{encoding:"utf8",timeout:5000});
 };
 const main="name: Phase6 main-only real READ ONLY\non:\n  workflow_dispatch:\n    inputs:\n      confirm:\n        required: true\n";
 const branch="name: UV022 branch-only\non:\n  workflow_dispatch:\n    inputs:\n      approved_main_sha:\n        default: UV022_BRANCH_ONLY_NO_MAIN_APPROVAL\n      confirm:\n        description: UV022_NONPAID_BRANCH_PROBE_NO_GO\n";
 try{
  const good=run(main,branch);
  assert.equal(good.status,0,good.stderr+" "+good.stdout);
  assert.match(good.stdout,/REAL_G01_MANUAL_VALIDATOR_PASS/);
  const hostile=run(main.replace("  workflow_dispatch:","  schedule:\n  workflow_dispatch:"),branch);
  assert.notEqual(hostile.status,0,"main native schedule MUST fail");
  assert.match(hostile.stdout,/G01_AUDIT_HOLD_REGISTERED_MANUAL_ORIGINAL_MAIN_NOT_INERT/);
  const missing=run(main,branch.replace("UV022_BRANCH_ONLY_NO_MAIN_APPROVAL","unapproved"));
  assert.notEqual(missing.status,0,"inert main value is mandatory");
  assert.match(missing.stdout,/G01_AUDIT_HOLD_REGISTERED_MANUAL_ORIGINAL_MAIN_NOT_INERT/);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
test("S117 big 1216-line UV022 YAML matches manual-only events despite pipefail; native schedule and missing dispatch HOLD",()=>{
 const q=readFileSync("scripts/uv022-owner-enable-manual-protected-probe.sh","utf8");
 assert.doesNotMatch(q,/printf '%s\\n' "\$source" \| grep -q/,"SIGPIPE on large workflow must not cause a false HOLD");
 const m=q.match(/for source in "\$mainfile" "\$branchfile"; do[\s\S]*?\n \{ echo 'HOLD_BRANCH_INERT_INPUT_MISSING';exit 2; \}/);
 assert.ok(m,"use literal production manual event checks");
 const dir=mkdtempSync(join(tmpdir(),"uv022-g07-pipefail-"));
 const run=(main,branch)=>{
  writeFileSync(join(dir,"main"),main);writeFileSync(join(dir,"branch"),branch);
  const script=["set -Eeuo pipefail",
   'mainfile="$(cat '+JSON.stringify(join(dir,"main"))+')"',
   'branchfile="$(cat '+JSON.stringify(join(dir,"branch"))+')"',
   m[0],"echo REAL_G07_MANUAL_EVENT_PASS"].join("\n");
  return spawnSync("bash",["-c",script],{encoding:"utf8",timeout:5000});
 };
 const small="name: main\non:\n  workflow_dispatch:\n    inputs:\n";
 const huge="name: uv022\non:\n  workflow_dispatch:\n    inputs:\n      approved_main_sha:\n        default: UV022_BRANCH_ONLY_NO_MAIN_APPROVAL\n"+
   Array.from({length:1250},(_,i)=>"    # synthetic-line-"+i+" "+"x".repeat(160)).join("\n")+"\n";
 try{
  const good=run(small,huge);
  assert.equal(good.status,0,good.stderr+" "+good.stdout);
  assert.match(good.stdout,/REAL_G07_MANUAL_EVENT_PASS/);
  const hostile=run(small,huge.replace("  workflow_dispatch:","  schedule:\n  workflow_dispatch:"));
  assert.notEqual(hostile.status,0);
  assert.match(hostile.stdout,/HOLD_MAIN_AUTOMATION_EVENT_CONFLICT/);
  const absent=run(small,huge.replace("  workflow_dispatch:","  push:"));
  assert.notEqual(absent.status,0);
  assert.match(absent.stdout,/HOLD_NO_MANUAL_DISPATCH/);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
