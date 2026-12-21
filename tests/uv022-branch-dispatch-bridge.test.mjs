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
 const s=full.split("\n  protected-source-catalog-readonly:")[0];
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
 const s=full.split("\n  protected-source-catalog-readonly:")[0];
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

test("I426/T423: SOURCE role catalog is read-only, scope-bound, disarmed and isolated from branch probe",()=>{
 const full=f();
 if(!isCleanProbe(full)){assertRegisteredMainHeartbeat(full);return}
 const sections=full.split("\n  protected-source-catalog-readonly:");
 assert.equal(sections.length,2);
 const probe=sections[0],catalog=sections[1].split("\n  protected-primary-retention-catalog-readonly:")[0];
 assert.doesNotMatch(probe,/secrets\./);
 assert.match(catalog,/inputs\.confirm == 'UV022_SOURCE_ROLE_CATALOG_NO_PAID'/);
 assert.match(catalog,/github\.ref == 'refs\/heads\/phase6b\/uv022-clean-restart'/);
 assert.match(catalog,/test "\$GITHUB_SHA" = "\$\(git rev-parse HEAD\)"/);
 assert.match(catalog,/node scripts\/uv022-operator-audit\.mjs --verify-configured-catalog-scope lane:SOURCE/);
 assert.match(catalog,/UV022_PROTECTED_ROLE_PLAN_BASE64: \$\{\{ secrets\.UV022_PROTECTED_ROLE_PLAN_BASE64 \}\}/);
 assert.match(catalog,/UV022_PROTECTED_ROLE_PLAN_SHA256: \$\{\{ secrets\.UV022_PROTECTED_ROLE_PLAN_SHA256 \}\}/);
 assert.match(catalog,/V39_P5_SOURCE_DATABASE_URL: \$\{\{ secrets\.V39_P5_SOURCE_DATABASE_URL \}\}/);
 assert.match(catalog,/P6_PRIVATE_READER_DATABASE_URL: \$\{\{ secrets\.P6_PRIVATE_READER_DATABASE_URL \}\}/);
 assert.doesNotMatch(catalog,/secrets\.DATABASE_URL|secrets\.AERODATABOX_API_KEY|secrets\.RAPIDAPI_KEY/);
 assert.match(catalog,/npm ci --ignore-scripts/);
 assert.match(catalog,/persist-credentials: false/);
 assert.doesNotMatch(catalog,/gh workflow run|gh api -X POST|npm run deploy|migrate deploy|schedule:|cron:|queryDigest|HTTP_STARTED/);
 assert.match(catalog,/READONLY_MATCH_NO_PAID_NO_SOURCE_NO_DEPLOY/);
});

test("I426/T423: independent PRIMARY retention role catalog is scoped, no provider or deletion",()=>{
 const full=f();
 if(!isCleanProbe(full)){assertRegisteredMainHeartbeat(full);return}
 const sections=full.split("\n  protected-primary-retention-catalog-readonly:");
 assert.equal(sections.length,2);
 const retention=sections[1].split("\n  protected-primary-retention-inventory-readonly:")[0];
 assert.match(retention,/inputs\.confirm == 'UV022_PRIMARY_RETENTION_ROLE_CATALOG_NO_PAID'/);
 assert.match(retention,/github\.ref == 'refs\/heads\/phase6b\/uv022-clean-restart'/);
 assert.match(retention,/test "\$GITHUB_SHA" = "\$\(git rev-parse HEAD\)"/);
 assert.match(retention,/UV022_PROTECTED_ROLE_PLAN_BASE64: \$\{\{ secrets\.UV022_PROTECTED_ROLE_PLAN_BASE64 \}\}/);
 assert.match(retention,/P5_PRIMARY_FIDS_SWEEP_DATABASE_URL: \$\{\{ secrets\.P5_PRIMARY_FIDS_SWEEP_DATABASE_URL \}\}/);
 assert.match(retention,/P5_RETENTION_READER_DATABASE_URL: \$\{\{ secrets\.P5_RETENTION_READER_DATABASE_URL \}\}/);
 assert.match(retention,/node scripts\/uv022-operator-audit\.mjs --verify-configured-catalog-scope lane:PRIMARY_RETENTION/);
 assert.match(retention,/npm ci --ignore-scripts/);
 assert.match(retention,/persist-credentials: false/);
 assert.match(retention,/NO_DELETION_NO_PAID/);
 assert.doesNotMatch(retention,/secrets\.V39_P5_SOURCE_DATABASE_URL|secrets\.P6_PRIVATE_READER_DATABASE_URL/);
 assert.doesNotMatch(retention,/secrets\.DATABASE_URL|secrets\.AERODATABOX_API_KEY|secrets\.RAPIDAPI_KEY/);
 assert.doesNotMatch(retention,/gh workflow run|gh api -X POST|npm run deploy|migrate deploy|schedule:|cron:|sweep\(/);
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
 for(const name of ["UV022_NONPAID_BRANCH_PROBE_NO_GO","UV022_SOURCE_ROLE_CATALOG_NO_PAID",
  "UV022_PRIMARY_RETENTION_ROLE_CATALOG_NO_PAID","UV022_PRIMARY_RETENTION_INVENTORY_NO_PAID"])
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
 assert.match(job,/secrets\.V39_P5_APPROVED_CODE_SHA/);
 assert.match(job,/secrets\.V39_P5_SOURCE_OWNER_APPROVED/);
 assert.match(job,/secrets\.UV022_PROTECTED_ROLE_PLAN_BASE64/);
 assert.match(job,/secrets\.P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64/);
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
 assert.match(s,/The four diagnostics are nonpaid\/read-only/);
 assert.match(s,/FIFTH mutually exclusive/);
 assert.match(s,/NO global paid GO/);
 assert.match(s,/already-authorized one signed SOURCE original/);
 const parts=s.split("\n  protected-branch-signed-source-one-get:");
 assert.equal(parts.length,2);
 assert.match(parts[1],/environment: phase6-protected-runtime/);
 for(const label of ["clean-branch-readonly-probe","protected-source-catalog-readonly",
  "protected-primary-retention-catalog-readonly","protected-primary-retention-inventory-readonly"]){
  const group=parts[0].split("\n  "+label+":");
  assert.equal(group.length,2,label);
 }
 assert.doesNotMatch(s,/^\s*schedule:|^\s*cron:/m);
});
