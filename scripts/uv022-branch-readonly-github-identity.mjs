import {RELEASE_BRANCH} from "./uv022-release-branch.mjs";
import {protectedUv022WorkflowRefApproved} from "./uv022-branch-workflow-identity.mjs";
// S082: Authorize only a READ-ONLY already-reviewed role-plan/catalog
// observer in an Actions detached checkout. NEVER use this as actor GO,
// signed approval, a paid credential boundary, or generic branch routing.
// Actual GitHub checkout is pinned by exact GITHUB_SHA; git branch
// --show-current is often empty in Actions, including the disarmed
// protected existing-actors diagnostic.
const BR=RELEASE_BRANCH;
const JOB="protected-branch-existing-actors-readonly";
const REPO="HKcode22/ReplitTranvr";
const WORKFLOW=REPO+"/.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml@refs/heads/"+BR;
const SHA=x=>typeof x==="string"&&/^[0-9a-f]{40}$/.test(x);
const run=x=>typeof x==="string"&&/^[1-9][0-9]{4,24}$/.test(x);
export const readOnlyGitHubIdentityKeys=Object.freeze([
 "GITHUB_ACTIONS","GITHUB_REPOSITORY","GITHUB_REF","GITHUB_WORKFLOW_REF",
 "GITHUB_EVENT_NAME","GITHUB_JOB","GITHUB_RUN_ID","GITHUB_RUN_ATTEMPT","GITHUB_SHA",
 "UV022_EXISTING_ACTORS_CONFIRM"
]);
export function attestExistingActorsDetachedReadOnly({localBranch,localSha,env}={}){
 if(localBranch!==""||!SHA(localSha)||!env||typeof env!=="object")return false;
 return env.GITHUB_ACTIONS==="true"&&env.GITHUB_REPOSITORY===REPO&&
 env.GITHUB_REF==="refs/heads/"+BR&&protectedUv022WorkflowRefApproved(env,WORKFLOW)&&
 env.GITHUB_EVENT_NAME==="workflow_dispatch"&&env.GITHUB_JOB===JOB&&
 run(env.GITHUB_RUN_ID)&&env.GITHUB_RUN_ATTEMPT==="1"&&
 env.GITHUB_SHA===localSha&&
 env.UV022_EXISTING_ACTORS_CONFIRM==="UV022_AUDIT_EXISTING_ACTORS_NO_PAID"&&
 env.ADB_AUTO_COLLECT==="0"&&env.V39_PHASE6_PROCESS_ARMED==="0"&&
 env.NODE_TLS_REJECT_UNAUTHORIZED!=="0"&&
 !["DATABASE_URL","V39_DATABASE_RUNTIME_URL","AERODATABOX_API_KEY",
   "AERODATABOX_WEBHOOK_SECRET","RAPIDAPI_KEY","GH_TOKEN","GITHUB_TOKEN"].some(k=>!!env[k]);
}
