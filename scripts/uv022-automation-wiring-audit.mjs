// S106 exact, offline Phase 6B two-cycle/retention/backup wiring inventory.
// This is structural evidence only; never claims installed scheduler, paid
// authorization, independent Cron health, SQL roles, signed Cycle2 or results.
import {RELEASE_BRANCH} from "./uv022-release-branch.mjs";
import {readFileSync,existsSync} from "node:fs";
import {resolve,dirname} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import {auditCycleOneFromRepo} from "./uv022-cycle-plan-audit.mjs";
const HOLD=x=>{throw Error("UV022_CYCLE_WIRING_"+x)};
const FROZEN="READ_ONLY_OPERATIONAL_WIRING_NOT_SIGNED_STUDY_OR_PAID_GO";
const ID=/^[A-Z0-9_]+$/;
const EXPECTED_LANES=Object.freeze([
 "SOURCE","PREPARE","T24_WITNESS","T6_AND_T90_PRE",
 "POST_ACQUIRE","POST_REVIEW_AND_PUBLISH","POST_SETTLEMENT",
 "PRIMARY_RETENTION_INVENTORY","PRIVATE_AND_SOURCE_EXPIRY"
]);
const CRON=Object.freeze({PRIMARY_BACKSTOP:{id:8890475,minutes:[4,19,34,49]},
 ROLLING_ROOT:{id:8890476,minutes:[8,18,28,38,48,58]}});
function same(a,b){return JSON.stringify(a)===JSON.stringify(b)}
export function checkAutomationWiringContract(doc,{fileExists=()=>true,workflowText="workflow_dispatch:"}={}){
 if(doc?.schema!=="travnr.phase6b.uv022.autonomous-cycle-wiring.v1"||
    doc.releaseBranch!==RELEASE_BRANCH||doc.authorization!==FROZEN||
    doc.architecture?.primaryInstalledAndArmed!==false||
    doc.architecture?.backupClockWorkflowsMayNotBeDisabled!==true||
    doc.architecture?.directProviderAccessFromControllers!==false||
    doc.architecture?.workflowTrigger!=="workflow_dispatch"||
    doc.architecture?.registeredManualWorkflow!==".github/workflows/phase6-private-transport-two-login-readonly-manual.yml"||
    doc.architecture?.registeredManualWorkflowId!==418997269||
    doc.architecture?.legacyScheduledControllerMustRemainDisabled!==true||
    doc.architecture?.oldControllerWorkflowId!==417935834||
    doc.architecture?.offlineBranchOnlyWorkflow!==".github/workflows/uv022-offline.yml"||
    doc.architecture?.offlineBranchOnlyWorkflowId!==454313106||
    !String(workflowText).includes("workflow_dispatch:")||
    typeof fileExists!=="function")HOLD("TOP_LEVEL_OR_LIVE_AUTHORITY_CLAIM");
 if(!Array.isArray(doc.cycles)||doc.cycles.length!==2||doc.cycles[0]?.name!=="CYCLE_1"||
    doc.cycles[1]?.name!=="CYCLE_2"||doc.cycles[0].parentDays!==31||
    doc.cycles[0].trainingDays!==20||doc.cycles[0].validationDays!==5||
    doc.cycles[0].testingDays!==6||
    doc.cycles[1].state!=="NO_INDEPENDENTLY_SIGNED_SUCCESSOR_YET"||
    doc.cycles[1].autoActivated!==false||
    !["requiresNewSignedManifest","requiresNewRightsAndBudgetReview","requiresDistinctRunDayAndManifestNamespace","requiresExplicitCutover"].every(k=>doc.cycles[1][k]===true))
    HOLD("CYCLE_TRANSITION_OR_FALSE_APPROVAL");
 if(!Array.isArray(doc.lanes)||!same(doc.lanes.map(l=>l?.name),EXPECTED_LANES)||
    !doc.lanes.every(l=>ID.test(l.name)&&typeof l.implementation==="string"&&
      l.implementation.length>5&&
      typeof l.trigger==="string"&&typeof l.paid==="boolean"&&
      fileExists(l.implementation))||
    !fileExists(doc.cycles[0].indexPath)||!fileExists(doc.cycles[1].planningGuide)||
    !fileExists(doc.cycles[1].proposalParser)||
    !fileExists(doc.architecture.primaryIntentRuntime)||
    !fileExists(doc.architecture.existingProtectedWorkflow)||
    !fileExists(doc.architecture.registeredManualWorkflow)||
    !fileExists(doc.architecture.offlineBranchOnlyWorkflow))
    HOLD("UNWIRED_LANE");
 if(!Array.isArray(doc.backupManagedClockJobs)||doc.backupManagedClockJobs.length!==2||
    !doc.backupManagedClockJobs.every(p=>Object.hasOwn(CRON,p.lane)&&
      p.jobId===CRON[p.lane].id&&same(p.minuteUTC,CRON[p.lane].minutes)&&
      p.managedBy==="HKcode22/TravnrClockRelay"&&
      p.state==="RUNNING_AT_CRON_SERVICE_NOT_VERIFIED_BY_THIS_FILE")||
    new Set(doc.backupManagedClockJobs.map(x=>x.lane)).size!==2)
    HOLD("CRON_BACKUP_TOPOLOGY");
 return Object.freeze({status:"UV022_COMPLETE_CYCLE_AUTOMATION_CODE_MAP_VERIFIED_NOT_LIVE",
  cycles:2,cycle1OriginalDays:31,cycle2Signed:false,
  lanes:EXPECTED_LANES.length,cronBackupJobs:2,
  primaryInstalled:false,cronLiveVerified:false,retentionApplyInstalled:false,
  registeredManualWorkflowId:418997269,registeredManualOnly:true,legacyControllerMustRemainDisabled:true,
  providerCalls:0,databaseWrites:0,paidGo:false});
}
export function inspectWiringFromRepo(){
 const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
 const doc=JSON.parse(readFileSync(resolve(root,"config/phase6b/automation-lanes.json"),"utf8"));
 const wf=readFileSync(resolve(root,doc.architecture.existingProtectedWorkflow),"utf8");
 const manual=readFileSync(resolve(root,doc.architecture.registeredManualWorkflow),"utf8");
 if(!/^  workflow_dispatch:/m.test(manual)||/^  (schedule|push|pull_request):/m.test(manual)||
    !manual.includes("approved_main_sha:")||!manual.includes("UV022_BRANCH_ONLY_NO_MAIN_APPROVAL"))
  HOLD("MANUAL_WORKFLOW_EVENT_OR_REQUIRED_INERT_INPUT");
 const a=checkAutomationWiringContract(doc,{workflowText:wf,fileExists:p=>existsSync(resolve(root,p))});
 const frozen=auditCycleOneFromRepo();
 if(frozen.status!=="CYCLE1_FROZEN_SCHEDULE_BYTES_MATCH_REFERENCE_ONLY"||
    frozen.parentDays!==a.cycle1OriginalDays)HOLD("ORIGINAL_PLAN_PROVENANCE");
 return Object.freeze({...a,cycle1TemplateOpportunities:frozen.totalTemplates,
  cycle1FirstPlannedUtc:frozen.days[0].firstScheduledRequestUtc,
  cycle1LastPlannedUtc:frozen.days.at(-1).lastScheduledRequestUtc,
  note:"No claim of enabled GitHub/cron, live SOURCE/POST, retention apply or Cycle2 signatures."});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{console.log(JSON.stringify(inspectWiringFromRepo()));}
 catch(err){console.error(err?.message?.startsWith("UV022_CYCLE_WIRING_")?err.message:"UV022_CYCLE_WIRING_UNVERIFIED");process.exitCode=2;}
}
