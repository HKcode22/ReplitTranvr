import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {basename} from "node:path";
const workflowPath=new URL("../.github/workflows/uv022-offline.yml",import.meta.url);
const overlay=basename(process.cwd())===".uv022-main";
const workflow=existsSync(workflowPath)?readFileSync(workflowPath,"utf8"):null;
const section=(from,to)=>{
 const i=workflow.indexOf("\n  "+from+":");
 const j=workflow.indexOf("\n  "+to+":",i+1);
 assert.ok(i>=0&&j>i,from+" is an explicit independent job");
 return workflow.slice(i,j);
};
test("S009/S011: source/PG16/authentic-main/complete-main CI are independent fault domains",t=>{
 if(workflow===null){
  // The disposable complete-main compatibility overlay intentionally
  // copies collector paths/tests but does NOT install the clean-branch
  // offline Actions workflow into protected main. Never weaken the
  // branch-native workflow test or require main to adopt a CI control file.
  assert.equal(overlay,true,"branch checkout lost the required workflow");
  t.skip("offline workflow is correctly absent from additive main overlay");
  return;
 }
 const expected=["regression","pg16-disposable","pg16-authentic-sql-contracts","complete-main-offline","pg16-day-publication"];
 const jobs=workflow.split("\njobs:\n")[1];
 assert.ok(jobs,"workflow must contain a jobs section");
 const names=[...jobs.matchAll(/^  ([a-z0-9-]+):\s*$/gm)].map(x=>x[1]);
 assert.deepEqual(names,expected);
 assert.doesNotMatch(workflow,/^\s+needs:\s*/m,"jobs must not serialize or cancel peers");
 const disposable=section("pg16-disposable","pg16-authentic-sql-contracts");
 const authentic=section("pg16-authentic-sql-contracts","complete-main-offline");
 assert.match(disposable,/image: postgres:16/,"disposable job uses the official PostgreSQL16 image");
 // The previously used public ECR image was rate-limited before checkout
 // (real CI #50781021779). Image source is operationally replaceable;
 // SQL pin/fixtures, separate runners and complete 4-job coverage are not.
 assert.match(authentic,/image: postgres:16/);
 assert.doesNotMatch(authentic,/image: public\.ecr\.aws\/docker\/library\/postgres:16/);
 assert.match(disposable,/bash tests\/pg16\.sh/);
 assert.doesNotMatch(disposable,/production-contract-pg16\.sh/);
 assert.match(authentic,/bash tests\/production-contract-pg16\.sh/);
 assert.doesNotMatch(authentic,/run: bash tests\/pg16\.sh/);
 // The reviewed main commit is named once for the whole workflow.
 assert.match(workflow,/\n  UV022_MAIN_BASE_SHA: 7c17d960b1188ae5ef48dc0cb3021007d9402016\n/);
 assert.match(authentic,/ref: \$\{\{ env\.UV022_MAIN_BASE_SHA \}\}/);
 assert.match(disposable+authentic+section("regression","pg16-disposable"),/persist-credentials: false/);
 for(const block of [disposable,authentic]){
  assert.match(block,/POSTGRES_DB: uv022_offline/);
  assert.match(block,/uv022_disposable_fixture_only/);
  assert.match(block,/persist-credentials: false/);
  assert.doesNotMatch(block,/(?:secrets\.|DATABASE_URL:|AERODATABOX_API_KEY:)/);
 }
});
