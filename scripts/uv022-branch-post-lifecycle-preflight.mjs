// Nonpaid preflight: original signed route, never paid/DB access.
import {appendFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {readBranchPinnedSignedSourceTrust} from "./uv022-branch-source-runtime.mjs";
import {projectPostArchiveTrust,assertPostLifecycleAssociation} from "./uv022-post-archive-scope.mjs";
import {protectedPostRoutePublisherHost} from "./uv022-branch-post-route-publish-runtime.mjs";
import {inspectCurrentRunSignedPostLifecycle,readCurrentRunSignedPostReview} from "./uv022-branch-post-current-run-review.mjs";
import {readValidatedPostSettlementScope} from "./uv022-branch-post-settlement-runtime.mjs";
import {loadPacketBPolicy} from "../server/collection/packet.mjs";
import {createDetachedSettlementAuthority} from "../server/collection/association.mjs";
try{
 const e=process.env,code=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:5000}).trim();
 if(process.argv.length!==3||process.argv[2]!=="--once"||e.UV022_POST_SAME_RUN_LIFECYCLE!=="1"||!protectedPostRoutePublisherHost(e,code)||e.P6_PRIVATE_READER_DATABASE_URL||e.P6_PRIVATE_PUBLISHER_DATABASE_URL||!e.GITHUB_OUTPUT)throw Error("POST_LIFECYCLE_HOST");
 const trust=projectPostArchiveTrust(readBranchPinnedSignedSourceTrust(e,code),e,code),at=new Date().toISOString(),result=inspectCurrentRunSignedPostLifecycle(e,code,trust,at);
 if(result.due){
  const review=readCurrentRunSignedPostReview(e,code,trust,at),scope=readValidatedPostSettlementScope(e,code,trust);
  const policy=loadPacketBPolicy(scope.packetPolicyInput,e.UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256);
  const authority=createDetachedSettlementAuthority({packetPolicy:policy,policyBytes:Buffer.from(scope.associationPolicyBase64,"base64"),expectedPolicySha256:e.UV022_POST_ASSOCIATION_POLICY_SHA256,preReviewerPublicKeyPem:scope.preReviewerPublicKeyPem,postReviewerPublicKeyPem:scope.postReviewerPublicKeyPem,forbiddenSignerFingerprints:scope.forbiddenSignerFingerprints});
  if(scope.expectedPublisherSessionLogin!==review.publisherTrust.expectedPublisherSessionLogin)throw Error("POST_LIFECYCLE_PUBLISHER_SCOPE");
  assertPostLifecycleAssociation(review,scope,authority,at);
 }
 console.log(JSON.stringify(result));appendFileSync(e.GITHUB_OUTPUT,"due="+result.due+"\n");
}catch{console.error("UV022_POST_LIFECYCLE_PREFLIGHT_HELD_NO_PROVIDER_NO_REPLAY");process.exitCode=2;}
