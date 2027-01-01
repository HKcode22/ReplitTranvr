// S109: exact two registered GitHub workflow host identities for the ONE
// UV022 clean restart branch. Legacy path remains disabled because main has
// an unrelated schedule. The only activatable UV022 path on main is the
// strictly manual-only registered workflow. This grants no paid GO/role.
import {RELEASE_BRANCH} from "./uv022-release-branch.mjs";
export const UV022_RELEASE_BRANCH=RELEASE_BRANCH;
export const UV022_LEGACY_WORKFLOW="phase6-autonomous-gh-controller-heartbeat-no-provider.yml";
export const UV022_MANUAL_WORKFLOW="phase6-private-transport-two-login-readonly-manual.yml";
export const UV022_INERT_MAIN_APPROVAL_INPUT="UV022_BRANCH_ONLY_NO_MAIN_APPROVAL";
const ROOT="HKcode22/ReplitTranvr/.github/workflows/";
const REF="@refs/heads/"+UV022_RELEASE_BRANCH;
export const UV022_LEGACY_WORKFLOW_REF=ROOT+UV022_LEGACY_WORKFLOW+REF;
export const UV022_MANUAL_WORKFLOW_REF=ROOT+UV022_MANUAL_WORKFLOW+REF;
export function protectedUv022WorkflowRefApproved(env,expectedLegacyRef){
 if(env===null||typeof env!=="object"||
    expectedLegacyRef!==UV022_LEGACY_WORKFLOW_REF||
    env.GITHUB_REF!=="refs/heads/"+UV022_RELEASE_BRANCH||
    typeof env.GITHUB_WORKFLOW_REF!=="string")return false;
 return env.GITHUB_WORKFLOW_REF===UV022_LEGACY_WORKFLOW_REF||
   env.GITHUB_WORKFLOW_REF===UV022_MANUAL_WORKFLOW_REF;
}
// Returning the registered manual-only path is only an outbound dispatch
// target. It does NOT invoke GitHub or activate this workflow.
export const registeredUv022ManualDispatchPath=()=>UV022_MANUAL_WORKFLOW;
