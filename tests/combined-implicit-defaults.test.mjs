import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadCombined,scoreCombined} from '../server/ml/combined/combined-model.mjs';
import {featureVector} from '../server/ml/combined/features.mjs';
import {auditImplicitModelDefaults} from '../server/ml/combined/implicit-defaults.mjs';
import {inputCoverageByHead,score,loadModel} from '../server/live/scoring.mjs';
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
 const r=score(loadModel(),input,6),direct=scoreCombined(bundle,input,6);
 // Dec 27: live fills inputs it cannot know with saved medians (LIVE_UNKNOWN_INPUT_DEFAULTS).
 // The score without those defaults still equals the direct peer score.
 const w=r.scoreWithoutDefaults;
 assert.deepEqual([w.dot,w.cancel,w.material],[direct.dot,direct.cancel,direct.material]);
 const filled=scoreCombined(bundle,r.qualifiedInput,6);
 assert.deepEqual([r.dot,r.cancel,r.material],[filled.dot,filled.cancel,filled.material]);
 assert.deepEqual(r.coverageByHead,inputCoverageByHead(bundle,input,6));
 assert.throws(()=>score(bundle,input,6),/LOADED_MODEL_IDENTITY_MISSING/);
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

// A numerically finite encoder output is not proof that its raw input was valid.
test('malformed airport counts, UNKNOWN weather encodings and bad category tokens are flagged without changing scores',()=>{
 const meta={features:['o_today_rate','o_today_log_n','wxo_cat','wxo_ts',
  'inbound_bucket','slack_bucket','dep_min'],prior:.2,prior_bad:.25,
  encodings:{carrier:{},origin:{},dest:{},route:{},flight:{}}};
 const bad={...input,counts:{o_today:{n:4}},
  weather:{wxo:{cat:'INVALID_CAT',ts:null}},inboundBucket:'not_real',
  slackBucket:'not_real'};
 const v=featureVector(meta,bad),a=auditImplicitModelDefaults(meta,bad,v);
 assert.ok(v.every(Number.isFinite)); // Encoder emits usable but unsupported numerics.
 assert.equal(a.numericKnown,7);
 assert.equal(a.implicitDefaulted,0); // Do not rewrite the historical default census.
 assert.equal(a.explicitInputShare,1);
 assert.equal(a.structuralWarningCount,5);
 assert.deepEqual(a.structuralWarningNames.slice().sort(),[
  'o_today_rate','wxo_cat','wxo_ts','inbound_bucket','slack_bucket'
 ].sort());
 assert.equal(a.noIndependentOriginalSourceReceiptEstablished,true);
 const fixed={...bad,counts:{o_today:{n:4,bad:0}},
  weather:{wxo:{cat:'VFR',ts:false}},inboundBucket:'left_0',slackBucket:'0_15'};
 const b=auditImplicitModelDefaults(meta,fixed,featureVector(meta,fixed));
 assert.equal(b.structuralWarningCount,0);
 assert.equal(b.implicitDefaulted,0);
});
test('advisor sees a caution for malformed source fields despite 100 percent numerical coverage',()=>{
 const s={dot:.2,cancel:.03,material:.09,horizonHours:6,
  coverageByHead:Object.fromEntries(['dot','cancel','material'].map(k=>[
   k,{known:99,total:99,share:1,explicitInputShare:1,
      implicitDefaultNames:[],structuralWarningCount:1,
      structuralWarningNames:['o_today_rate']}]))};
 const a=buildAlert({trip:null,flightIndex:0,leg,score:s,scoredAt:0});
 assert.equal(a.level,'normal');
 assert.equal(a.lowData,true);
 assert.ok(a.actions.some(x=>x.includes('structurally invalid')));
 assert.ok(a.precisionNote.includes('Historical research only'));
 const corrected={...s,coverageByHead:Object.fromEntries(['dot','cancel','material'].map(k=>[
  k,{...s.coverageByHead[k],structuralWarningCount:0,structuralWarningNames:[]}]))};
 assert.equal(buildAlert({trip:null,flightIndex:0,leg,score:corrected,scoredAt:0}).lowData,false);
});

test('nonfinite feature values are explicitly enumerated instead of disappearing into generic missingness',()=>{
 const meta={features:['dep_min','log_distance','o_today_rate'],prior:.2,prior_bad:.25,encodings:{
   carrier:{AA:0},origin:{ORD:0},dest:{LAX:0},route:{'ORD-LAX':0},flight:{AA100:0}}};
 const bad={...input,depMin:NaN,distanceMiles:Infinity,counts:{o_today:{n:4,bad:1}}};
 const v=featureVector(meta,bad),a=auditImplicitModelDefaults(meta,bad,v);
 assert.equal(a.numericKnown,1);
 assert.equal(a.nonFiniteFeatureCount,2);
 assert.deepEqual(a.nonFiniteFeatureNames.slice().sort(),['dep_min','log_distance']);
 assert.equal(a.explicitInputKnown,1);
 assert.equal(a.structuralWarningCount,0);
});
test('finite model vector remains unchanged while nonfinite audit lowers live coverage safely',()=>{
 const meta={features:['dep_min','log_distance','o_today_rate'],prior:.2,prior_bad:.25,encodings:{
   carrier:{AA:0},origin:{ORD:0},dest:{LAX:0},route:{'ORD-LAX':0},flight:{AA100:0}}};
 const good={...input,depMin:720,distanceMiles:1700,counts:{o_today:{n:4,bad:1}}};
 const malformed={...good,distanceMiles:Infinity};
 const a=auditImplicitModelDefaults(meta,malformed,featureVector(meta,malformed));
 const b=auditImplicitModelDefaults(meta,good,featureVector(meta,good));
 assert.equal(a.nonFiniteFeatureCount,1);
 assert.equal(b.nonFiniteFeatureCount,0);
 assert.equal(a.numericKnown,b.numericKnown-1);
 assert.equal(b.nonFiniteFeatureCount,0);
});
test('saved-head coverage propagates nonfinite field names for advisor safety',()=>{
 const malformed={...input,distanceMiles:Infinity};
 const coverage=inputCoverageByHead(bundle,malformed,6);
 for(const head of ['dot','cancel','material']){
   assert.ok(coverage[head].nonFiniteFeatureCount>=1);
   assert.ok(coverage[head].nonFiniteFeatureNames.includes('log_distance'));
   assert.ok(coverage[head].components.every(part=>
     Number.isSafeInteger(part.nonFiniteFeatureCount)&&Array.isArray(part.nonFiniteFeatureNames)));
   assert.ok(coverage[head].components.some(part=>part.nonFiniteFeatureNames.includes('log_distance')));
 }
});
test('advisor treats nonfinite-feature evidence as low data even when finite share alone would be misleading',()=>{
 const card={dot:.2,cancel:.03,material:.09,horizonHours:6,
  coverageByHead:Object.fromEntries(['dot','cancel','material'].map(k=>[
   k,{known:99,total:100,share:.99,explicitInputShare:.99,implicitDefaultNames:[],
      structuralWarningCount:0,structuralWarningNames:[],
      nonFiniteFeatureCount:1,nonFiniteFeatureNames:['log_distance']}]))};
 const a=buildAlert({trip:leg?null:null,flightIndex:0,leg,score:card,scoredAt:0});
 assert.equal(a.lowData,true);
});
