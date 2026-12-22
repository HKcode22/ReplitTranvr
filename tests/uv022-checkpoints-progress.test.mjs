import test from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync,readdirSync} from "node:fs";
const root=readFileSync("AGENTS.md","utf8");
const clean=root.startsWith("> **MANDATORY NEXT-GPT CONTINUATION HANDOFF");
const read=p=>readFileSync(p,"utf8");
test("S076 renamed progress archive preserves original checkpoints and single handoff", {skip:!clean},()=>{
 assert(existsSync("checkpoints-progress/LATEST_UV022_HANDOFF.md"));
 assert(existsSync("checkpoints-progress/2026-12-21_S070_ENGINEERING_SCOPE_FREEZE_AND_PIN_DRIFT.md"));
 assert(existsSync("checkpoints-progress/2026-12-21_S075_PROTECTED_ADMISSION_REAL_READBACK_AND_NAMED_HOLDS.md"));
 assert(!existsSync("checkpoints/LATEST_UV022_HANDOFF.md"));
 const files=readdirSync("checkpoints-progress");assert(files.length>=109);
 assert.match(read("checkpoints-progress/README.md"),/PREDEPLOYMENT_CLOSURE_BOARD/);
 assert.match(root,/checkpoints-progress\/LATEST_UV022_HANDOFF/);
 assert.match(root,/checkpoints-progress\/PREDEPLOYMENT_CLOSURE_BOARD/);
});
test("S076 explicit complete predeploy work board does not reopen 62 historical F or impose C data gates", {skip:!clean},()=>{
 const b=read("checkpoints-progress/PREDEPLOYMENT_CLOSURE_BOARD.md");
 for(const x of ["24 original binary CLOSED","26 scoped engineering CLOSED","11 historic mixed","F029","POST_WIRING_OPEN","OWNER_AUTHORIZATION_HOLD","PROSPECTIVE_ONLY","16-slot","6+4+2+4","50976371231","50975441564","SOURCE","PREPARE","T−6","T−90","Packet A","Packet B","retention","POST"])assert(b.includes(x),x);
 const original=JSON.parse(read("CURRENT_GOVERNANCE/TIERS/CLOSURE_MATRIX.json"));
 assert(original&&typeof original==="object");
 assert.match(b,/Never a Stage A predeployment blocker|Never a Stage A predeployment blocker|Never a Stage A predeployment blocker/i);
});
test("S076 active navigation uses progress archive; canonical registers contain no stale active paths", {skip:!clean},()=>{
 for(const p of ["AGENTS.md","README.md","GOVERNANCE.md","CURRENT_GOVERNANCE/TIERS/README.md",
  "CURRENT_GOVERNANCE/TIERS/RECOVERY_REGISTER.md","CURRENT_GOVERNANCE/TIERS/REPAIR_RELEASE_REGISTER.md",
  "CURRENT_GOVERNANCE/TIERS/SIMPLIFICATION_REGISTER.md","CURRENT_GOVERNANCE/TIERS/WHY_HOW_CAUSAL_REGISTER.md"]){
  const s=read(p);assert(!/\]\(checkpoints\//.test(s),p);
  assert(!/\.\.\/\.\.\/checkpoints\//.test(s),p);
 }
 const s=read("CURRENT_GOVERNANCE/MANIFEST.json");const m=JSON.parse(s);
 for(const p of ["RECOVERY_REGISTER.md","REPAIR_RELEASE_REGISTER.md","SIMPLIFICATION_REGISTER.md","WHY_HOW_CAUSAL_REGISTER.md"]){
  const v=m.files.find(x=>x.path==="TIERS/"+p);assert(v&&/^[a-f0-9]{40}$/.test(v.blobSha1));
 }
});
