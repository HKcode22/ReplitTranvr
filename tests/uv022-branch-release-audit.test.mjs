import {test} from "node:test";
import assert from "node:assert/strict";
import {auditBranchWorkflow,inspectBranchRelease} from "../scripts/uv022-branch-release-audit.mjs";
const wf="name: UV022 branch-only manual execution (STOP DEFAULT)\non:\n  workflow_dispatch:\njobs:\n  protected-branch-signed-post-settlement:\n    runs-on: ubuntu-latest\n    steps:\n      - run: node scripts/a.mjs\n";
test("S158 branch workflow audit distinguishes presence from independent settlement and no scientific coverage claim",()=>{
 const a=auditBranchWorkflow(wf);assert.equal(a.jobCount,1);assert.equal(a.settlementIndependent,true);assert.equal(a.t24DedicatedJob,false);assert.equal(a.preAttestationDedicatedJob,false);
 assert.equal(auditBranchWorkflow(wf.replace("    runs-on:","    needs: paid\n    runs-on:")).settlementIndependent,false);
 assert.throws(()=>auditBranchWorkflow(wf.replace("  workflow_dispatch:","  schedule:")),/WORKFLOW_IDENTITY/);
 const tracked=["scripts/a.mjs","server/b.mjs","tests/c.mjs"];
 const read=p=>p.endsWith(".yml")?wf:p==="scripts/a.mjs"?'import {x} from "../server/b.mjs";':p==="tests/c.mjs"?'import "../server/missing.mjs";':"";
 const x=inspectBranchRelease({root:"/fixture",tracked,read,exists:p=>tracked.includes(p)});
 assert.deepEqual(x.missingLiteralRelativeImports,[{file:"tests/c.mjs",specifier:"../server/missing.mjs"}]);assert.equal(x.paidGo,false);assert.equal(x.scientificAcceptance,false);
 assert.throws(()=>inspectBranchRelease({root:"/fixture",tracked,read,exists:()=>false}),/WORKFLOW_SCRIPT_MISSING/);
});
