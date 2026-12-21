import {test} from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {
 approvedPrimaryInventoryHost,projectPrimaryRetentionInventory
} from "../scripts/uv022-primary-retention-inventory.mjs";
const sha="a".repeat(40),now=Date.parse("2026-12-21T02:20:00Z");
const base=()=>({
 GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
 GITHUB_REF:"refs/heads/phase6b/uv022-clean-restart",
 GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml@refs/heads/phase6b/uv022-clean-restart",
 GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"50722907050",
 GITHUB_SHA:sha,GITHUB_JOB:"protected-primary-retention-inventory-readonly",
 UV022_PRIMARY_RETENTION_INVENTORY_CONFIRM:"UV022_PRIMARY_RETENTION_INVENTORY_NO_PAID",
 ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",V39_PHASE6_OWNER_APPROVED:"0",
 DATABASE_URL:"",V39_DATABASE_RUNTIME_URL:"",AERODATABOX_API_KEY:"",
 AERODATABOX_WEBHOOK_SECRET:"",RAPIDAPI_KEY:"",GH_TOKEN:"",GITHUB_TOKEN:""
});
const receipt=()=>({status:"RETENTION_VERIFY_ONLY",dueCount:0,hardOverdue:0,
 foreignHardOverdue:0,deletionStopUnresolved:false,invalid:0,
 observedAtUtc:"2026-12-21T02:19:30Z",providerCalls:0,databaseWrites:0});
test("I427/T424: exact branch retention reader and no paid/provider/general DB credentials",()=>{
 assert.equal(approvedPrimaryInventoryHost(base(),sha),true);
 for(const [k,v] of [
  ["GITHUB_REF","refs/heads/main"],["GITHUB_WORKFLOW_REF","other"],
  ["GITHUB_RUN_ATTEMPT","2"],["GITHUB_JOB","protected-primary-retention-catalog-readonly"],
  ["UV022_PRIMARY_RETENTION_INVENTORY_CONFIRM","UV022_SOURCE_ROLE_CATALOG_NO_PAID"],
  ["V39_PHASE6_PROCESS_ARMED","1"],["ADB_AUTO_COLLECT","1"],
  ["AERODATABOX_API_KEY","secret"],["DATABASE_URL","postgresql://other"],
  ["GH_TOKEN","any"],["NODE_TLS_REJECT_UNAUTHORIZED","0"]
 ]){
  const x={...base(),[k]:v};assert.equal(approvedPrimaryInventoryHost(x,sha),false,k);
 }
 assert.equal(approvedPrimaryInventoryHost(base(),"b".repeat(40)),false);
});
test("I427/T424: fresh actual bounded primary retention distinguishes due, hard overdue and STOP",()=>{
 const a=projectPrimaryRetentionInventory(receipt(),now);
 assert.equal(a.status,"PRIMARY_RETENTION_FRESH_EMPTY_OBSERVED_NOT_PAID_GO");
 assert.equal(a.providerCalls,0);assert.equal(a.databaseWrites,0);
 assert.equal(a.sourceAuthorized,false);assert.equal(a.phase6PaidGo,false);
 assert.equal(projectPrimaryRetentionInventory({...receipt(),dueCount:5},now).status,
  "PRIMARY_RETENTION_DUE_WORK_OBSERVED_NO_GO");
 assert.equal(projectPrimaryRetentionInventory({...receipt(),dueCount:5,hardOverdue:4},now).status,
  "PRIMARY_RETENTION_HARD_OVERDUE_NO_GO");
 for(const x of [{deletionStopUnresolved:true},{invalid:1},{foreignHardOverdue:1}]){
  assert.equal(projectPrimaryRetentionInventory({...receipt(),...x},now).status,
   "PRIMARY_RETENTION_STOP_INVALID_OR_FOREIGN_DUE_NO_GO");
 }
});
test("I427/T424: malformed, future, stale or unauthorized primary receipts never look clean",()=>{
 const forbidden=[{dueCount:-1},{dueCount:1,hardOverdue:2},
  {dueCount:Infinity},{hardOverdue:1},{invalid:"0"},
  {databaseWrites:1},{providerCalls:1},{deletionStopUnresolved:"false"},
  {observedAtUtc:"2026-12-21T00:00:00Z"},
  {observedAtUtc:"2026-12-21T02:22:30Z"},
  {status:"NO_DUE_WORK"}];
 for(const x of forbidden)assert.throws(()=>projectPrimaryRetentionInventory({...receipt(),...x},now),/UV022_PRIMARY_RETENTION/);
 const inherited=Object.create(receipt());
 assert.throws(()=>projectPrimaryRetentionInventory(inherited,now));
 const accessor=Object.defineProperty(receipt(),"status",{enumerable:true,get(){throw Error("GETTER_EXECUTED")}});
 assert.throws(()=>projectPrimaryRetentionInventory(accessor,now),/UV022_PRIMARY_RETENTION/);
 const extras={...receipt(),originalId:"secret"};
 assert.throws(()=>projectPrimaryRetentionInventory(extras,now));
});
test("I427/T424: direct CLI refuses missing protected current role plan without PostgreSQL or paid request",()=>{
 const env={PATH:process.env.PATH,HOME:process.env.HOME,...base(),
  GITHUB_SHA:"b".repeat(40)};
 const r=spawnSync(process.execPath,["scripts/uv022-primary-retention-inventory.mjs","--once-readonly"],{
  cwd:process.cwd(),env,encoding:"utf8",timeout:6000});
 assert.equal(r.status,2);
 assert.equal(r.stdout,"");
 assert.match(r.stderr,/UV022_PRIMARY_RETENTION_READONLY_REFUSED_NO_GO/);
 assert.doesNotMatch(r.stderr,/postgres:|PASSWORD|API_KEY|secret/);
});

test("S046/T428: existing native source-specific expiry reader needs no duplicate owner role plan",()=>{
 const script=readFileSync("scripts/uv022-primary-retention-inventory.mjs","utf8");
 const workflow=readFileSync(".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","utf8");
 // Complete-main compatibility preserves original registered main
 // heartbeat, never installs a branch-only inventory workflow.
 const parts=workflow.split("\\n  protected-primary-retention-inventory-readonly:");
 if(parts.length===1){
  assert.match(workflow,/^name: Phase6 autonomous GitHub controller heartbeat \\(NO PROVIDER, NO GO\\)$/m);
  return;
 }
 assert.equal(parts.length,2);
 const job=parts[1].split("\\n  protected-branch-signed-source-one-get:")[0];
 assert.match(script,/createRestrictedRolePool\(/);
 assert.match(script,/actor:"RETENTION_READER"/);
 assert.match(script,/P5_PRIMARY_FIDS_EXPECTED_ENDPOINT_SHA256/);
 assert.match(script,/readProductionRetentionStatus\(\{lane:"primary",reader\}\)/);
 assert.doesNotMatch(script,/UV022_PROTECTED_ROLE_PLAN_(BASE64|SHA256)|loadProtectedRolePlan/);
 assert.match(job,/P5_PRIMARY_FIDS_EXPECTED_ENDPOINT_SHA256: \$\{\{ vars\.P5_PRIMARY_FIDS_EXPECTED_ENDPOINT_SHA256 \}\}/);
 assert.doesNotMatch(job,/UV022_PROTECTED_ROLE_PLAN_|P5_PRIMARY_FIDS_SWEEP_DATABASE_URL:/);
 assert.match(job,/secrets\.P5_RETENTION_READER_DATABASE_URL/);
});
