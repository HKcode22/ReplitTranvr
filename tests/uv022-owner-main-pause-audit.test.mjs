import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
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
