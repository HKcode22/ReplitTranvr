import {test} from "node:test";
import assert from "node:assert/strict";
import {auditBranchWorkflow,inspectBranchRelease,inspectRuntimeFileInventory} from "../scripts/uv022-branch-release-audit.mjs";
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

test("G17 runtime inventory enumerates and hashes every tracked file, with native syntax categories",()=>{
 const files=["scripts/nested/worker.mjs","scripts/nested/compiler.ts","server/collection/types.d.mts","scripts/owner.sh",".github/workflows/existing.yml","scripts/.gitkeep","scripts/future.bin","tests/not-runtime.mjs"];
 const raw=path=>path.endsWith(".yml")?wf:path.endsWith(".gitkeep")?"":"fixture";
 const checked=[];
 const x=inspectRuntimeFileInventory({files,read:raw,verifyFile:()=>true,checkSyntax:(p,k)=>checked.push([p,k])});
 assert.equal(x.fileCount,7);assert.equal(x.syntaxChecked,4);assert.equal(x.workflowStructureChecked,1);
 assert.deepEqual(x.unclassified,["scripts/future.bin"]);assert.equal(x.scientificAcceptance,false);
 assert.equal(x.files.find(r=>r.path==="scripts/.gitkeep").bytes,0);
 assert.deepEqual(x.files.map(r=>r.path),files.filter(p=>!p.startsWith("tests/")).sort());
 assert.equal(x.inventorySha256,inspectRuntimeFileInventory({files:[...files].reverse(),read:raw}).inventorySha256);
 assert.notEqual(x.inventorySha256,inspectRuntimeFileInventory({files,read:p=>p==="scripts/owner.sh"?"different":raw(p)}).inventorySha256);
 assert.throws(()=>inspectRuntimeFileInventory({files,read:raw,verifyFile:p=>!p.endsWith("worker.mjs")}),/RUNTIME_TRACKED_FILE/);
 assert.throws(()=>inspectRuntimeFileInventory({files:["scripts/../outside.mjs"],read:raw}),/RUNTIME_TRACKED_FILE/);
 assert.throws(()=>inspectRuntimeFileInventory({files:["scripts/a.mjs","scripts/a.mjs"],read:raw}),/RUNTIME_DUPLICATE_PATH/);
 assert.throws(()=>inspectRuntimeFileInventory({files:[".github/workflows/bad.yml"],read:()=>""}),/WORKFLOW_STRUCTURE/);
});
