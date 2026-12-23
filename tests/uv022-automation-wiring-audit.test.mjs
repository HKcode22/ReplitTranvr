import {test} from "node:test";
import assert from "node:assert/strict";
import {checkAutomationWiringContract} from "../scripts/uv022-automation-wiring-audit.mjs";
const make=()=>({
 schema:"travnr.phase6b.uv022.autonomous-cycle-wiring.v1",
 releaseBranch:"phase6b/uv022-clean-restart",
 authorization:"READ_ONLY_OPERATIONAL_WIRING_NOT_SIGNED_STUDY_OR_PAID_GO",
 architecture:{primaryInstalledAndArmed:false,backupClockWorkflowsMayNotBeDisabled:true,
  directProviderAccessFromControllers:false,workflowTrigger:"workflow_dispatch",
  primaryIntentRuntime:"scripts/primary.mjs",existingProtectedWorkflow:".github/workflows/owner.yml",
  registeredManualWorkflow:".github/workflows/phase6-private-transport-two-login-readonly-manual.yml",
  registeredManualWorkflowId:418997269,
  legacyScheduledControllerMustRemainDisabled:true,oldControllerWorkflowId:417935834,
  offlineBranchOnlyWorkflow:".github/workflows/uv022-offline.yml",
  offlineBranchOnlyWorkflowId:454313106},
 cycles:[{name:"CYCLE_1",parentDays:31,trainingDays:20,validationDays:5,testingDays:6,
  indexPath:"config/index.json"},{name:"CYCLE_2",state:"NO_INDEPENDENTLY_SIGNED_SUCCESSOR_YET",
  autoActivated:false,requiresNewSignedManifest:true,requiresNewRightsAndBudgetReview:true,
  requiresDistinctRunDayAndManifestNamespace:true,requiresExplicitCutover:true,
  planningGuide:"config/c2.md",proposalParser:"scripts/proposal.mjs"}],
 lanes:["SOURCE","PREPARE","T24_WITNESS","T6_AND_T90_PRE","POST_ACQUIRE",
  "POST_REVIEW_AND_PUBLISH","POST_SETTLEMENT","PRIMARY_RETENTION_INVENTORY",
  "PRIVATE_AND_SOURCE_EXPIRY"].map(name=>({name,implementation:"src/"+name+".mjs",
    trigger:"SIGNED_DUE_ONLY",paid:name==="SOURCE"||name==="POST_ACQUIRE"})),
 backupManagedClockJobs:[{lane:"PRIMARY_BACKSTOP",jobId:8890475,minuteUTC:[4,19,34,49],
  managedBy:"HKcode22/TravnrClockRelay",state:"RUNNING_AT_CRON_SERVICE_NOT_VERIFIED_BY_THIS_FILE"},
  {lane:"ROLLING_ROOT",jobId:8890476,minuteUTC:[8,18,28,38,48,58],
  managedBy:"HKcode22/TravnrClockRelay",state:"RUNNING_AT_CRON_SERVICE_NOT_VERIFIED_BY_THIS_FILE"}]
});
test("nine source-to-retention lanes and two existing backup Cron jobs are explicitly mapped",()=>{
 const x=checkAutomationWiringContract(make());
 assert.equal(x.lanes,9);assert.equal(x.cronBackupJobs,2);
 assert.equal(x.primaryInstalled,false);assert.equal(x.cycle2Signed,false);
 assert.equal(x.paidGo,false);
});
test("do not mistake an unsigned Cycle2 plan for an activated collection cycle",()=>{
 const x=make();x.cycles[1].autoActivated=true;
 assert.throws(()=>checkAutomationWiringContract(x),/CYCLE_TRANSITION/);
});
test("must never mark the backup Cron jobs disabled by contract",()=>{
 const x=make();x.architecture.backupClockWorkflowsMayNotBeDisabled=false;
 assert.throws(()=>checkAutomationWiringContract(x),/TOP_LEVEL/);
});
test("retention lane and POST publisher cannot be silently removed",()=>{
 const x=make();x.lanes=x.lanes.filter(l=>l.name!=="PRIVATE_AND_SOURCE_EXPIRY");
 assert.throws(()=>checkAutomationWiringContract(x),/UNWIRED_LANE/);
});
test("do not invent different managed Cron IDs or cadences",()=>{
 const x=make();x.backupManagedClockJobs[1].minuteUTC=[2,12,22,32,42,52];
 assert.throws(()=>checkAutomationWiringContract(x),/CRON_BACKUP_TOPOLOGY/);
});
test("disappearing worker file is a hard structural hold",()=>{
 const x=make();
 assert.throws(()=>checkAutomationWiringContract(x,{fileExists:p=>p!=="src/SOURCE.mjs"}),/UNWIRED_LANE/);
});

test("S109 missing registered manual-only UV022 workflow is not a complete topology",()=>{
 const x=make();x.architecture.registeredManualWorkflowId=417935834;
 assert.throws(()=>checkAutomationWiringContract(x),/TOP_LEVEL_OR_LIVE_AUTHORITY_CLAIM/);
});
test("S109 the old scheduled controller must explicitly remain disabled",()=>{
 const x=make();x.architecture.legacyScheduledControllerMustRemainDisabled=false;
 assert.throws(()=>checkAutomationWiringContract(x),/TOP_LEVEL_OR_LIVE_AUTHORITY_CLAIM/);
});
