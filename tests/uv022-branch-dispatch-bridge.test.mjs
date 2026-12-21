import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const path=".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml";
const f=()=>readFileSync(path,"utf8");
const isCleanProbe=s=>s.startsWith("name: UV022 clean-branch dispatch identity probe (NONPAID NO GO)");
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
 const s=f();
 if(!isCleanProbe(s)){assertRegisteredMainHeartbeat(s);return}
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
 const s=f();
 if(!isCleanProbe(s)){assertRegisteredMainHeartbeat(s);return}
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
