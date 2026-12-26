import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,generateKeyPairSync} from 'node:crypto';
import {cfg,h} from './packet-fixture.mjs';
import {researchDigest} from '../server/collection/packet.mjs';
import {assembleReviewedPostConfig} from '../scripts/uv022-owner-post-assemble.mjs';
const code='a'.repeat(40),at='2026-12-25T00:00:00.000Z';
function fixture(){
 const policy=structuredClone(cfg);
 const pre=generateKeyPairSync('ed25519').publicKey,post=generateKeyPairSync('ed25519').publicKey;
 const fp=k=>createHash('sha256').update(k.export({type:'spki',format:'der'})).digest('hex'),pem=k=>k.export({type:'spki',format:'pem'}).toString();
 const assoc={schema:'v39.phase6.detached-conditional-association-policy.v1',manifestSha256:policy.review.manifestSha256,rightsSha256:policy.review.rightsSha256,packetBReviewSha256:researchDigest(policy.review),conditionalPolicySha256:h('conditional'),reviewedCodeSha:code,preReviewerFingerprintSha256:fp(pre),postReviewerFingerprintSha256:fp(post),effectiveUtc:'2026-12-24T00:00:00.000Z',validUntilUtc:'2027-01-02T00:00:00.000Z',associationRightsReviewSha256:h('rights-review'),projectionAccessNotAfterUtc:'2027-01-01T00:00:00.000Z',maximumProjectionSeconds:3600,approvedDetachedConditionalAssociation:true,sourceMappingPersisted:false,physicalGateOutApproved:false};
 const scope={schema:'v39.uv022.detached-post-settlement-owner.v1',reviewedCodeSha:code,manifestSha256:policy.review.manifestSha256,rightsSha256:policy.review.rightsSha256,expectedPublisherSessionLogin:'phase6_private_publisher_login_example11',packetPolicyInput:policy,associationPolicyBase64:Buffer.from(JSON.stringify(assoc)).toString('base64'),preReviewerPublicKeyPem:pem(pre),postReviewerPublicKeyPem:pem(post),forbiddenSignerFingerprints:[h('day'),h('query')]};
 const route={schema:'v39.uv022.detached-post-current-run-review.v1',reviewedCodeSha:code,manifestSha256:scope.manifestSha256,rightsSha256:scope.rightsSha256,expectedPublisherSessionLogin:scope.expectedPublisherSessionLogin,route:{requestSha256:h('request')},wire:{review:{requestSha256:h('request')}}};
 return {scope,route};
}
const bytes=x=>Buffer.from(JSON.stringify(x));
test('settlement-only assembly retains exact bytes and never claims approval',()=>{
 const {scope}=fixture(),b=bytes(scope);
 const o=assembleReviewedPostConfig({settlementBytes:b,reviewedCodeSha:code,observedAtUtc:at});
 assert.equal(o.receipt.names,5);assert.equal(o.receipt.routeIncluded,false);
 assert.equal(o.receipt.independentReviewVerified,false);assert.equal(o.receipt.paidGo,false);
 assert.ok(o.configText.includes('UV022_POST_SETTLEMENT_SCOPE_BASE64='+b.toString('base64')+'\n'));
 assert.ok(o.configText.includes('UV022_POST_SETTLEMENT_SCOPE_SHA256='+h(b)+'\n'));
 assert.ok(!o.configText.includes('UV022_POST_REVIEWED_ROUTE_BASE64'));
});
test('full assembly preserves route bytes but does not infer signature acceptance',()=>{
 const {scope,route}=fixture(),b=bytes(route);
 const o=assembleReviewedPostConfig({settlementBytes:bytes(scope),routeBytes:b,reviewedCodeSha:code,observedAtUtc:at});
 assert.equal(o.receipt.names,7);assert.equal(o.receipt.routeIncluded,true);
 assert.equal(o.receipt.routeSignatureVerified,false);
 assert.ok(o.configText.includes('UV022_POST_REVIEWED_ROUTE_BASE64='+b.toString('base64')+'\n'));
});
test('wrong code, elapsed policy, scope mismatch and corrupt JSON fail closed',()=>{
 const {scope,route}=fixture();
 const run=(s=scope,r=route,c=code,t=at)=>assembleReviewedPostConfig({settlementBytes:bytes(s),routeBytes:bytes(r),reviewedCodeSha:c,observedAtUtc:t});
 assert.throws(()=>run(scope,route,'b'.repeat(40)),/REVIEWED_CODE/);
 assert.throws(()=>run(scope,route,code,'2027-01-01T00:00:00.000Z'),/ASSOCIATION_EXPIRED/);
 assert.throws(()=>run(scope,{...route,rightsSha256:h('different')}),/ROUTE_SCOPE/);
 assert.throws(()=>assembleReviewedPostConfig({settlementBytes:Buffer.alloc(32,120),reviewedCodeSha:code,observedAtUtc:at}),/JSON/);
});
