import {test} from 'node:test';
import assert from 'node:assert/strict';
import {projectPostArchiveTrust,assertPostLifecycleAssociation} from '../scripts/uv022-post-archive-scope.mjs';
const h=x=>x.repeat(64),code='b'.repeat(40);
const source=()=>Object.freeze({independentStudyTrustPinsApproved:true,reviewedCodeSha:'a'.repeat(40),manifestSha256:h('1'),calendarSha256:h('2'),releaseSha256:h('3'),rightsSha256:h('4'),dayReviewerFingerprintSha256:h('5'),queryReviewerFingerprintSha256:h('6'),expectedReaderSessionLogin:'reader',dayReviewerPublicKeyPem:'unchanged',queryReviewerPublicKeyPem:'unchanged'});
const env=()=>({GITHUB_SHA:code,V39_P5_POST_APPROVED_CODE_SHA:code,P6_PRIVATE_POST_STORED_REVIEW_APPROVED:'1',P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED:'1',V39_P5_MANIFEST_SHA256:h('1'),V39_P5_RELEASE_SHA256:h('3'),V39_P5_RIGHTS_SHA256:h('4')});
test('POST projection changes only reviewed code; stable SOURCE stays unchanged',()=>{const s=source(),p=projectPostArchiveTrust(s,env(),code);assert.deepEqual(p,{...s,reviewedCodeSha:code});assert.equal(s.reviewedCodeSha,'a'.repeat(40));assert(Object.isFrozen(p));});
test('old POST pin, wrong host SHA, missing independent approval or rights drift are refused',()=>{for(const [k,v] of [['GITHUB_SHA','a'.repeat(40)],['V39_P5_POST_APPROVED_CODE_SHA','a'.repeat(40)],['P6_PRIVATE_POST_STORED_REVIEW_APPROVED','0'],['P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED','0'],['V39_P5_RIGHTS_SHA256',h('9')],['V39_P5_MANIFEST_SHA256',h('9')]])assert.throws(()=>projectPostArchiveTrust(source(),{...env(),[k]:v},code));});
const fixture=()=>({review:{input:{wire:{review:{manifestSha256:h('1'),reviewedSourceRightsSha256:h('4'),reviewedCodeSha:code,conditionalPolicySha256:h('7'),reviewerFingerprintSha256:h('8')}},route:{postDispatchHardLatestUtc:'2026-12-24T07:30:00.000Z'}},reference:{trust:{pins:{expectedConditionalPolicySha256:h('7')}}}},scope:{forbiddenSignerFingerprints:[h('5'),h('6'),h('8')]},authority:{scope:{manifestSha256:h('1'),rightsSha256:h('4'),reviewedCodeSha:code,conditionalPolicySha256:h('7'),preReviewerFingerprintSha256:h('9'),postReviewerFingerprintSha256:h('a'),effectiveUtc:'2026-12-24T07:00:00.000Z',validUntilUtc:'2026-12-24T08:00:00.000Z',projectionAccessNotAfterUtc:'2026-12-24T07:55:00.000Z'}}});
const run=(x,at='2026-12-24T07:25:00.000Z')=>assertPostLifecycleAssociation(x.review,x.scope,x.authority,at);
test('matching route and association scope returns only no-go preflight',()=>{const r=run(fixture());assert.equal(r.paidGo,false);assert.equal(r.providerCalls,0);assert.equal(r.databaseWrites,0)});
test('mismatched policy, rights, code or overlapping reviewer cannot authorize automatic intent',()=>{for(const [k,v] of [['conditionalPolicySha256',h('f')],['rightsSha256',h('f')],['reviewedCodeSha','a'.repeat(40)],['postReviewerFingerprintSha256',h('8')]]){const x=fixture();x.authority.scope[k]=v;assert.throws(()=>run(x),/ASSOCIATION_SCOPE/)}const x=fixture();x.scope.forbiddenSignerFingerprints.pop();assert.throws(()=>run(x),/ASSOCIATION_SCOPE/)});
test('future, elapsed or too-short settlement authority refuses automatic intent',()=>{assert.throws(()=>run(fixture(),'2026-12-24T06:59:00.000Z'),/ASSOCIATION_CLOCK/);assert.throws(()=>run(fixture(),'2026-12-24T07:30:00.000Z'),/ASSOCIATION_CLOCK/);const x=fixture();x.authority.scope.projectionAccessNotAfterUtc='2026-12-24T07:29:59.000Z';assert.throws(()=>run(x),/ASSOCIATION_CLOCK/)});

test('nonpaid multi-group receipt preserves exact accounting and one bounded page',async()=>{
 const {completePostReviewBatch,POST_SETTLEMENT_BATCH_LIMIT}=await import('../scripts/uv022-post-archive-scope.mjs');
 const make=n=>Object.defineProperty({status:'DETACHED_POST_SETTLEMENT_REVIEW_BATCH_NO_GO',selected:n,issued:n,alreadyVerified:0,notDue:0,unverified:0,providerCalls:0,databaseWrites:0,physicalGateOutVerified:false},'privateWires',{value:Array(n).fill({}),enumerable:false});
 assert.equal(completePostReviewBatch(make(POST_SETTLEMENT_BATCH_LIMIT)),true);
 assert.equal(completePostReviewBatch(make(POST_SETTLEMENT_BATCH_LIMIT+1)),false);
 for(const k of ['unverified','databaseWrites','providerCalls']){const x=make(2);x[k]=1;assert.equal(completePostReviewBatch(x),false)}
 const x=make(2);x.issued=1;assert.equal(completePostReviewBatch(x),false);
});
