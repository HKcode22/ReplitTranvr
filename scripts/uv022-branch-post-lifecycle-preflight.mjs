// Nonpaid preflight: original signed route, never paid/DB access.
import {appendFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {readBranchPinnedSignedSourceTrust} from "./uv022-branch-source-runtime.mjs";
import {protectedPostRoutePublisherHost} from "./uv022-branch-post-route-publish-runtime.mjs";
import {inspectCurrentRunSignedPostLifecycle} from "./uv022-branch-post-current-run-review.mjs";
try{
 const e=process.env,code=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:5000}).trim();
 if(process.argv.length!==3||process.argv[2]!=="--once"||e.UV022_POST_SAME_RUN_LIFECYCLE!=="1"||!protectedPostRoutePublisherHost(e,code)||e.P6_PRIVATE_READER_DATABASE_URL||e.P6_PRIVATE_PUBLISHER_DATABASE_URL||!e.GITHUB_OUTPUT)throw Error("POST_LIFECYCLE_HOST");
 const trust=readBranchPinnedSignedSourceTrust(e,code),result=inspectCurrentRunSignedPostLifecycle(e,code,trust);
 console.log(JSON.stringify(result));appendFileSync(e.GITHUB_OUTPUT,"due="+result.due+"\n");
}catch{console.error("UV022_POST_LIFECYCLE_PREFLIGHT_HELD_NO_PROVIDER_NO_REPLAY");process.exitCode=2;}
