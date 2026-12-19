import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import {validateCanonicalRegisterBaseline} from "../scripts/uv022-governance-register-baseline.mjs";

const root="CURRENT_GOVERNANCE";
const manifest=JSON.parse(readFileSync(join(root,"MANIFEST.json"),"utf8"));
const expected={
 "TIERS/RECOVERY_REGISTER.md":"HISTORY/ORIGINAL_SOURCE_TIERS_RECOVERY_REGISTER.md",
 "TIERS/WHY_HOW_CAUSAL_REGISTER.md":"HISTORY/ORIGINAL_SOURCE_TIERS_WHY_HOW_CAUSAL_REGISTER.md",
 "TIERS/SIMPLIFICATION_REGISTER.md":"HISTORY/ORIGINAL_SOURCE_TIERS_SIMPLIFICATION_REGISTER.md",
 "TIERS/REPAIR_RELEASE_REGISTER.md":"HISTORY/ORIGINAL_SOURCE_TIERS_REPAIR_RELEASE_REGISTER.md"
};
const gitBlobSha1=bytes=>createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");

test("UV022 governance: only current canonical tier registers may evolve from exact historical seeds",()=>{
 const declared=manifest.files.filter(e=>e.canonicalRegister===true);
 assert.deepEqual(Object.fromEntries(declared.map(e=>[e.path,e.canonicalBaselinePath])),expected);
 for(const [path,baselinePath] of Object.entries(expected)){
  const entry=manifest.files.find(e=>e.path===path);
  const baseline=manifest.files.find(e=>e.path===baselinePath);
  assert.equal(validateCanonicalRegisterBaseline(entry,manifest.files),baselinePath);
  assert.equal(gitBlobSha1(readFileSync(join(root,path))),entry.blobSha1,"current register revision is pinned");
  assert.equal(gitBlobSha1(readFileSync(join(root,baselinePath))),entry.originalSourceBlobSha1,"historical seed remains byte-pinned");
 }
});

test("UV022 governance: mutable-register policy rejects arbitrary paths, missing declarations, and seed drift",()=>{
 const registered=manifest.files.find(e=>e.path==="TIERS/RECOVERY_REGISTER.md");
 assert.throws(()=>validateCanonicalRegisterBaseline({...registered,canonicalBaselinePath:"HISTORY/OTHER.md"},manifest.files),/MUTABLE_REGISTER_SCOPE/);
 assert.throws(()=>validateCanonicalRegisterBaseline({...registered,path:"PHASE_6B.md"},manifest.files),/MUTABLE_REGISTER_SCOPE/);
 assert.throws(()=>validateCanonicalRegisterBaseline({...registered,canonicalRegister:undefined,canonicalBaselinePath:undefined},manifest.files),/MUTABLE_REGISTER_DECLARATION/);
 assert.throws(()=>validateCanonicalRegisterBaseline({...registered,originalSourceBlobSha1:"a".repeat(40)},manifest.files),/MUTABLE_REGISTER_BASELINE/);
 const ordinary=manifest.files.find(e=>e.path==="PHASE_6B.md");
 assert.equal(validateCanonicalRegisterBaseline(ordinary,manifest.files),null);
});
