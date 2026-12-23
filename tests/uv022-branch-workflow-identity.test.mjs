import {test} from "node:test";
import assert from "node:assert/strict";
import {
 UV022_LEGACY_WORKFLOW_REF,UV022_MANUAL_WORKFLOW_REF,
 protectedUv022WorkflowRefApproved,registeredUv022ManualDispatchPath
} from "../scripts/uv022-branch-workflow-identity.mjs";
const ref="refs/heads/phase6b/uv022-clean-restart";
test("only the registered manual-only and frozen original workflow host refs are accepted",()=>{
 for(const workflow of [UV022_LEGACY_WORKFLOW_REF,UV022_MANUAL_WORKFLOW_REF]){
  assert.equal(protectedUv022WorkflowRefApproved({
   GITHUB_REF:ref,GITHUB_WORKFLOW_REF:workflow},UV022_LEGACY_WORKFLOW_REF),true);
 }
 assert.equal(registeredUv022ManualDispatchPath(),"phase6-private-transport-two-login-readonly-manual.yml");
});
test("no main, pilot, arbitrary workflow, wrong expected host or repo",()=>{
 for(const wrong of [
  {GITHUB_REF:"refs/heads/main",GITHUB_WORKFLOW_REF:UV022_MANUAL_WORKFLOW_REF},
  {GITHUB_REF:"refs/heads/pilot",GITHUB_WORKFLOW_REF:UV022_MANUAL_WORKFLOW_REF},
  {GITHUB_REF:ref,GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/other.yml@"+ref},
  {GITHUB_REF:ref,GITHUB_WORKFLOW_REF:UV022_MANUAL_WORKFLOW_REF.replace("HKcode22/ReplitTranvr","other/repo")}
 ]){
  assert.equal(protectedUv022WorkflowRefApproved(wrong,UV022_LEGACY_WORKFLOW_REF),false);
 }
 assert.equal(protectedUv022WorkflowRefApproved({GITHUB_REF:ref,GITHUB_WORKFLOW_REF:UV022_MANUAL_WORKFLOW_REF},UV022_MANUAL_WORKFLOW_REF),false);
});
