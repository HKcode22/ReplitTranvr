import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const path=".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml";
const f=()=>readFileSync(path,"utf8");
const isCleanProbe=s=>/^name: UV022 clean-branch scoped operations \(STOP DEFAULT\)$/m.test(s);
const assertRegisteredMainHeartbeat=s=>{
 // The hosted complete-main overlay intentionally retains the protected
 // original DEFAULT workflow. This is necessary for future dispatch by
 // ref=clean-branch and must not be confused with branch-probe execution.
 assert.match(s,/^name: Phase6 autonomous GitHub controller heartbeat \(NO PROVIDER, NO GO\)$/m);
 assert.match(s,/^  workflow_dispatch:/m);
 assert.match(s,/^      confirm:/m);
 assert.match(s,/^  schedule:/m);
};
test("I425/T422: only existing default-registered workflow path may host a clean-branch nonpaid probe",()=>{
 const full=f();
 if(!isCleanProbe(full)){assertRegisteredMainHeartbeat(full);return}
 const s=full.split("\n  protected-primary-retention-inventory-readonly:")[0];
 assert.match(s,/^on:\n  workflow_dispatch:/m);
 assert.doesNotMatch(s,/^\s*schedule:/m);
 assert.doesNotMatch(s,/^\s*cron:/m);
 assert.doesNotMatch(s,/repository_dispatch|workflow_run|workflow_call/);
 assert.match(s,/github\.ref == 'refs\/heads\/phase6b\/uv022-clean-restart'/);
 assert.match(s,/github\.event_name == 'workflow_dispatch'/);
 assert.match(s,/inputs\.confirm == 'UV022_NONPAID_BRANCH_PROBE_NO_GO'/);
 assert.match(s,/test "\$GITHUB_SHA" = "\$\(git rev-parse HEAD\)"/);
 assert.match(s,/phase6-autonomous-gh-controller-heartbeat-no-provider\.yml@refs\/heads\/phase6b\/uv022-clean-restart/);
 assert.doesNotMatch(s,/refs\/heads\/main/);
});
test("I425/T422: branch identity probe has no provider, paid, DB, role-grant or deployment action",()=>{
 const full=f();
 if(!isCleanProbe(full)){assertRegisteredMainHeartbeat(full);return}
 const s=full.split("\n  protected-primary-retention-inventory-readonly:")[0];
 for(const name of ["ADB_AUTO_COLLECT","V39_PHASE6_PROCESS_ARMED","V39_PHASE6_OWNER_APPROVED"])
  assert.match(s,new RegExp("^      "+name+": '0'$","m"));
 for(const name of ["DATABASE_URL","V39_DATABASE_RUNTIME_URL","AERODATABOX_API_KEY",
  "AERODATABOX_WEBHOOK_SECRET","RAPIDAPI_KEY","GH_TOKEN","GITHUB_TOKEN"])
  assert.match(s,new RegExp("^      "+name+": ''$","m"));
 assert.match(s,/test -z "\$DATABASE_URL\$V39_DATABASE_RUNTIME_URL/);
 assert.match(s,/node scripts\/uv022-operator-audit\.mjs --inventory/);
 assert.match(s,/node scripts\/uv022-verify-governance\.mjs/);
 assert.match(s,/persist-credentials: false/);
 assert.match(s,/cancel-in-progress: false/);
 assert.doesNotMatch(s,/secrets\.|npm run deploy|npx prisma migrate|gh workflow run|gh api -X POST|curl -X POST/);
 assert.match(s,/NOT_COLLECTOR_NOT_DEPLOYED_NOT_PAID_GO/);
});

test("S047/T429: obsolete per-commit source and primary catalog jobs are gone, not separate paid gates",()=>{
 const full=f();
 if(!isCleanProbe(full)){assertRegisteredMainHeartbeat(full);return}
 assert.doesNotMatch(full,/protected-source-catalog-readonly|protected-primary-retention-catalog-readonly/);
 assert.doesNotMatch(full,/UV022_SOURCE_ROLE_CATALOG_NO_PAID|UV022_PRIMARY_RETENTION_ROLE_CATALOG_NO_PAID/);
 const sections=full.split("\n  protected-primary-retention-inventory-readonly:");
 assert.equal(sections.length,2);
 const probe=sections[0],inventory=sections[1].split("\n  protected-branch-signed-source-one-get:")[0];
 assert.doesNotMatch(probe,/secrets\./);
 assert.match(inventory,/P5_RETENTION_READER_DATABASE_URL: \$\{\{ secrets\.P5_RETENTION_READER_DATABASE_URL \}\}/);
 assert.match(inventory,/P5_PRIMARY_FIDS_EXPECTED_ENDPOINT_SHA256/);
 assert.doesNotMatch(inventory,/UV022_PROTECTED_ROLE_PLAN_|secrets\.P5_PRIMARY_FIDS_SWEEP_DATABASE_URL/);
});

test("I427/T424: live primary inventory is distinct from catalog and uses only the restricted reader",()=>{
 const full=f();
 if(!isCleanProbe(full)){assertRegisteredMainHeartbeat(full);return}
 const chunks=full.split("\n  protected-primary-retention-inventory-readonly:");
 assert.equal(chunks.length,2);
 const job=chunks[1].split("\n  protected-branch-signed-source-one-get:")[0];
 assert.match(job,/inputs\.confirm == 'UV022_PRIMARY_RETENTION_INVENTORY_NO_PAID'/);
 assert.match(job,/github\.ref == 'refs\/heads\/phase6b\/uv022-clean-restart'/);
 assert.match(job,/test "\$GITHUB_JOB" = 'protected-primary-retention-inventory-readonly'/);
 assert.match(job,/test "\$GITHUB_SHA" = "\$\(git rev-parse HEAD\)"/);
 assert.match(job,/node scripts\/uv022-primary-retention-inventory\.mjs --once-readonly/);
 assert.match(job,/P5_PRIMARY_FIDS_EXPECTED_ENDPOINT_SHA256: \$\{\{ vars\.P5_PRIMARY_FIDS_EXPECTED_ENDPOINT_SHA256 \}\}/);
 assert.match(job,/P5_RETENTION_READER_DATABASE_URL: \$\{\{ secrets\.P5_RETENTION_READER_DATABASE_URL \}\}/);
 assert.match(job,/npm ci --ignore-scripts/);
 assert.match(job,/persist-credentials: false/);
 assert.match(job,/NOT_PAID_GO/);
 assert.doesNotMatch(job,/secrets\.P5_PRIMARY_FIDS_SWEEP_DATABASE_URL|secrets\.V39_P5_SOURCE_DATABASE_URL|secrets\.UV022_PROTECTED_ROLE_PLAN_/);
 assert.doesNotMatch(job,/secrets\.DATABASE_URL|secrets\.AERODATABOX_API_KEY|secrets\.RAPIDAPI_KEY/);
 assert.doesNotMatch(job,/schedule:|cron:|gh workflow run|gh api -X POST|npm run deploy|migrate deploy|sweep\(/);
});

test("I427/T424: independently dispatched read-only diagnostics do not evict each other from one GitHub pending slot",()=>{
 const s=f();
 if(!isCleanProbe(s)){assertRegisteredMainHeartbeat(s);return}
 assert.match(s,/group: uv022-clean-branch-readonly-probe-\$\{\{ github\.ref \}\}-\$\{\{ inputs\.confirm \}\}/);
 for(const name of ["UV022_NONPAID_BRANCH_PROBE_NO_GO","UV022_PRIMARY_RETENTION_INVENTORY_NO_PAID"])
  assert.ok(s.includes("inputs.confirm == '"+name+"'"));
 assert.match(s,/cancel-in-progress: false/);
 assert.doesNotMatch(s,/schedule:|cron:/m);
});

test("I428/T425: branch-paid SOURCE uses only one previously signed physical original, no new scheduler or main identity",()=>{
 const s=f();
 if(!isCleanProbe(s)){assertRegisteredMainHeartbeat(s);return}
 const parts=s.split("\n  protected-branch-signed-source-one-get:");
 assert.equal(parts.length,2);
 const job=parts[1];
 assert.match(job,/startsWith\(inputs\.confirm, 'UV022_ONE_SIGNED_SOURCE_'\)/);
 assert.match(job,/environment: phase6-protected-runtime/);
 assert.match(job,/github\.ref == 'refs\/heads\/phase6b\/uv022-clean-restart'/);
 assert.match(job,/test "\$GITHUB_SHA" = "\$\(git rev-parse HEAD\)"/);
 assert.match(job,/test "\$GITHUB_RUN_ATTEMPT" = '1'/);
 assert.match(job,/node scripts\/uv022-branch-source-runtime\.mjs --once-signed-source/);
 assert.match(job,/secrets\.UV022_APPROVED_SOURCE_CODE_SHA/);
 assert.match(job,/secrets\.V39_P5_SOURCE_OWNER_APPROVED/);
 assert.match(job,/secrets\.UV022_PROTECTED_ROLE_PLAN_BASE64/);
 assert.match(job,/secrets\.P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64/);
 assert.doesNotMatch(job,/secrets\.UV022_SIGNED_SOURCE_TRUST_BASE64/);
 assert.match(job,/secrets\.V39_P5_SEVEN_REST_BUDGET_SIGNED/);
 assert.match(job,/secrets\.AERODATABOX_API_KEY/);
 assert.match(job,/V39_P5_SOURCE_DATABASE_URL: \$\{\{ secrets\.V39_P5_SOURCE_DATABASE_URL \}\}/);
 assert.match(job,/P6_PRIVATE_READER_DATABASE_URL: \$\{\{ secrets\.P6_PRIVATE_READER_DATABASE_URL \}\}/);
 assert.match(job,/npm ci --ignore-scripts/);
 assert.match(job,/persist-credentials: false/);
 assert.match(job,/UV022_BRANCH_SOURCE_EXACT_ONE_GET_WORKER_RETURNED_NOT_SCIENCE_GO/);
 assert.doesNotMatch(job,/schedule:|cron:|gh workflow run|gh api -X POST|migrate deploy|npm run deploy/);
 assert.doesNotMatch(job,/secrets\.DATABASE_URL|secrets\.RAPIDAPI_KEY|secrets\.AERODATABOX_WEBHOOK_SECRET/);
 // Provider and private role variables must be step-local, not in global
 // workflow or nonpaid branch/census/catalog jobs.
 assert.doesNotMatch(parts[0],/secrets\.AERODATABOX_API_KEY/);
});

test("I430/T427: workflow advertises mutually exclusive paid candidate honestly, without claiming paid GO",()=>{
 const s=f();
 if(!isCleanProbe(s)){assertRegisteredMainHeartbeat(s);return}
 assert.match(s,/^name: UV022 clean-branch scoped operations \(STOP DEFAULT\)$/m);
 assert.match(s,/The two diagnostics are nonpaid\/read-only/);
 assert.match(s,/THIRD mutually exclusive/);
 assert.match(s,/NO global paid GO/);
 assert.match(s,/Nonpaid diagnostics, signed SOURCE\/PREPARE\/PRE, POST readiness, acquisition, or custody recovery/);
 const parts=s.split("\n  protected-branch-signed-source-one-get:");
 assert.equal(parts.length,2);
 assert.match(parts[1],/environment: phase6-protected-runtime/);
 for(const label of ["clean-branch-readonly-probe","protected-primary-retention-inventory-readonly"]){
  const group=parts[0].split("\n  "+label+":");
  assert.equal(group.length,2,label);
 }
 assert.doesNotMatch(s,/^\s*schedule:|^\s*cron:/m);
});

test("I438/T435: existing SOURCE branch job admits optional one-due selector without cron, bypass or extra paid lane",()=>{
 const full=f();
 if(!isCleanProbe(full)){assertRegisteredMainHeartbeat(full);return}
 const part=full.split("\n  protected-branch-signed-source-one-get:\n")[1];
 assert.ok(part);
 assert.match(part,/startsWith\(inputs\.confirm, 'UV022_ONE_SIGNED_SOURCE_'\)/);
 assert.match(part,/inputs\.confirm == 'UV022_DUE_SIGNED_SOURCE_ONE_AUTO'/);
 assert.match(part,/\$UV022_SOURCE_SIGNED_CONFIRM.*UV022_DUE_SIGNED_SOURCE_ONE_AUTO/);
 assert.match(part,/UV022_ONE_SIGNED_SOURCE_\[a-f0-9\]\{64\}/);
 assert.match(part,/environment: phase6-protected-runtime/);
 assert.match(part,/secrets\.V39_P5_SEVEN_REST_BUDGET_SIGNED/);
 assert.match(part,/secrets\.V39_PHASE5_SOURCE_RIGHTS_APPROVED/);
 assert.match(part,/node scripts\/uv022-branch-source-runtime\.mjs --once-signed-source/);
 assert.doesNotMatch(full,/^\s*schedule:|^\s*cron:/m);
 assert.doesNotMatch(part,/gh workflow run|gh api -X POST|repository_dispatch/);
});
