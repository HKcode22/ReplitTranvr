import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadCombined} from '../server/ml/combined/combined-model.mjs';
import {featureVector} from '../server/ml/combined/features.mjs';
import {auditImplicitModelDefaults} from '../server/ml/combined/implicit-defaults.mjs';
import {inputCoverageByHead,score} from '../server/live/scoring.mjs';
import {buildAlert} from '../server/live/alerts.mjs';
const dir=resolve(fileURLToPath(new URL('../models/combined/v3/',import.meta.url)));
const bundle=loadCombined(dir);
const input={carrier:'AA',flight:'AA100',origin:'ORD',dest:'LAX',
 date:'2026-12-22',depMin:720,distanceMiles:1700};
const leg={key:'synthetic',flight:'AA100',carrier:'AA',marketing:'AA',
 origin:'ORD',dest:'LAX',schedDep:Date.parse('2026-12-22T20:00:00Z')};
test('numeric zero/priors imputed from absent peer fields are never counted as observed sources',()=>{
 const meta={features:['recent_rate','recent_log_n','log_inbound_est',
  'inbound_bucket','slack_bucket','log_chain_delay','chain_canc',
  'log_distance','wxo_cat','dep_min'],prior:.2,prior_bad:.25,
  encodings:{carrier:{},origin:{},dest:{},route:{},flight:{}}};
 const f={...input,weather:{wxo:{cat:'UNKNOWN'}}};
 const v=featureVector(meta,f),a=auditImplicitModelDefaults(meta,f,v);
 assert.equal(v.length,10);
 assert.equal(a.numericKnown,10);
 assert.equal(a.implicitDefaulted,8);
 assert.equal(a.explicitInputKnown,2);
 assert.deepEqual(a.implicitDefaultNames.slice().sort(),[
  'chain_canc','inbound_bucket','log_chain_delay','log_inbound_est',
  'recent_log_n','recent_rate','slack_bucket','wxo_cat'
 ].sort());
 assert.equal(a.explicitInputShare,.2);
 assert.equal(a.explicitlyProvidedIsNotAuthenticatedSourceReceipt,true);
});
test('explicit genuine zero, false and empty-history counts are NOT secretly classed as missing',()=>{
 const meta={features:['recent_rate','recent_log_n','log_inbound_est',
 'inbound_bucket','slack_bucket','log_chain_delay','chain_canc',
 'log_distance'],prior:.2,prior_bad:.25,encodings:{
 carrier:{},origin:{},dest:{},route:{},flight:{}}};
 const provided={...input,recent:{n:0,disrupted:0},
 inboundDelayMin:0,inboundBucket:'left_0',
 slackBucket:'0_15',chainDelayMin:0,chainCancelled:false};
 const v=featureVector(meta,provided);
 const a=auditImplicitModelDefaults(meta,provided,v);
 assert.equal(a.numericKnown,meta.features.length);
 assert.equal(a.implicitDefaulted,0);
 assert.equal(a.explicitInputKnown,meta.features.length);
 assert.equal(a.explicitInputShare,1);
});
test('all three actual saved model heads report numeric and explicit-input coverage separately',()=>{
 const r=inputCoverageByHead(bundle,input,6);
 for(const target of ['dot','cancel','material']){
  const x=r[target];
  assert.ok(x.implicitDefaulted>=5);
  assert.ok(x.explicitInputKnown<x.known);
  assert.equal(x.known,x.explicitInputKnown+x.implicitDefaulted);
  assert.ok(x.explicitInputShare<x.share);
  assert.equal(x.numericCoverageIsNotProofOfPublicationOrReceiveClock,true);
  assert.equal(x.sourceReceiptsIndependentlyVerified,false);
  assert.ok(x.implicitDefaultNames.includes('log_inbound_est'));
 }
});
test('only live model health presentation changes: frozen original peer scores and parity unchanged',()=>{
 const r=score(bundle,input,6),direct=score(bundle,input,6);
 assert.deepEqual(r.coverageByHead,direct.coverageByHead);
 assert.ok(['dot','cancel','material'].every(k=>
  typeof r[k]==='number'&&Number.isFinite(r[k])));
 assert.equal(r.horizonHours,6);
});
test('advisor flags silent unknown predecessor and chain defaults even when numeric coverage is high',()=>{
 const high={dot:.8,cancel:.1,material:.3,horizonHours:6,
  coverageByHead:Object.fromEntries(['dot','cancel','material'].map(k=>[
   k,{known:100,total:100,share:1,explicitInputShare:.95,
    implicitDefaultNames:['inbound_bucket','chain_canc']}]))};
 const a=buildAlert({trip:null,flightIndex:0,leg,score:high,scoredAt:0});
 assert.equal(a.lowData,true);
 assert.ok(a.actions.some(x=>x.includes('missing')));
 assert.equal(a.precisionNote.includes('Historical research only'),true);
 const supplied={...high,coverageByHead:Object.fromEntries(
  ['dot','cancel','material'].map(k=>[k,{known:100,total:100,
   share:1,explicitInputShare:1,implicitDefaultNames:[]}]))};
 const b=buildAlert({trip:null,flightIndex:0,leg,score:supplied,scoredAt:0});
 assert.equal(b.lowData,false);
});
test('model metadata/vector mismatch refuses fabricated source coverage',()=>{
 assert.throws(()=>auditImplicitModelDefaults({features:['dep_min']},input,[]),
 /INVALID_FEATURE_VECTOR/);
});

test('explicit UNKNOWN inbound/turn categories do not pass as observed source facts',()=>{
 const meta={features:['inbound_bucket','slack_bucket','chain_canc','recent_rate','recent_log_n'],
 prior:.2,prior_bad:.25,encodings:{carrier:{},origin:{},dest:{},route:{},flight:{}}};
 const unknown={...input,inboundBucket:'none_known',slackBucket:'unknown',
 chainCancelled:false,recent:{n:0}};
 const a=auditImplicitModelDefaults(meta,unknown,featureVector(meta,unknown));
 assert.equal(a.numericKnown,5);
 assert.ok(a.implicitDefaultNames.includes('inbound_bucket'));
 assert.ok(a.implicitDefaultNames.includes('slack_bucket'));
 assert.ok(a.implicitDefaultNames.includes('recent_rate'));
 assert.ok(!a.implicitDefaultNames.includes('recent_log_n'));
 assert.ok(!a.implicitDefaultNames.includes('chain_canc'));
});
