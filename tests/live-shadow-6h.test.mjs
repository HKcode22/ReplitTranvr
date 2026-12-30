// Dec 30: 6 h shadow candidate (LIVE_SHADOW_6H_MODEL). Offline and SYNTHETIC. Any packaged combined model with a
// 6 h horizon stands in here; the test checks the wiring: one shadow record per 6 h point, kept apart, live run unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import { memoryStore } from '../server/live/store.mjs';
import { createFeed } from '../server/live/feed.mjs';
import { fakeAdb, fakeFetch, FAKE_WATCHLIST } from '../server/live/fake-sources.mjs';
import { UI_FEATURES } from '../server/live/usual-inbound.mjs';
import {exactShadow6Horizon,shadow6Binding,shadow6ScoreState,gradeableShadow6} from '../server/live/shadow-6h-evidence.mjs';
import {savedModelIdentity} from '../server/live/scoring.mjs';

const NOW6 = Date.parse('2026-12-22T12:10:00Z'); // 5 h 50 min before the watched flight leaves
const cand = 'models/candidates/coct-2026-10';
async function run(env) {
  const store = memoryStore();
  const { adb } = fakeAdb();
  const feed = createFeed({ adb, store, fetch: fakeFetch(), now: () => NOW6, readTrips: () => FAKE_WATCHLIST.trips, env });
  const report = await feed.runCycle();
  const read = async prefix => { const o = {}; for (const f of await store.list(prefix)) o[f] = await store.read(f); return o; };
  return { report, scores: await read('scores/'), frozen: await read('frozen/'), shadow: await read('shadow/') };
}

test('a 6 h shadow candidate scores beside the run and leaves live scores and frozen records unchanged', async () => {
  const base = await run({ LIVE_USUAL_INBOUND: 'on' });
  const on = await run({ LIVE_USUAL_INBOUND: 'on', LIVE_SHADOW_6H_MODEL: cand });
  assert.deepEqual(Object.keys(base.shadow).filter(f => f.startsWith('shadow/ui6h/')), []);
  assert.deepEqual(on.scores, base.scores);
  assert.deepEqual(on.frozen, base.frozen);
  const files = Object.keys(on.shadow).filter(f => f.startsWith('shadow/ui6h/'));
  assert.equal(files.length, 1);
  const rec = JSON.parse(on.shadow[files[0]]);
  assert.equal(rec.schema, 'travnr-shadow-6h-score-v1');
  assert.equal(rec.horizonHours,6);
  assert.equal(rec.modelArtifactSetSha256,savedModelIdentity(cand).artifactSetSha256);
  assert.equal(rec.independentlyQualified,false);
  assert.equal(rec.promotionAllowed,false);
  assert.ok(['INCOMPLETE_SOURCE_INPUTS','ABSTAINED_RESEARCH_ONLY','SCORED_RESEARCH_ONLY'].includes(rec.scoreStatus));
  assert.ok(Array.isArray(rec.gaps));
  if (!rec.gaps.length) for (const h of ['dot', 'cancel', 'material']) assert.ok(rec.p[h] >= 0 && rec.p[h] <= 1);
  assert.deepEqual(Object.keys(rec.uiInputs).sort(), [...UI_FEATURES].sort());
});

test('without the usual-inbound switch or the model, no 6 h shadow record', async () => {
  const a = await run({ LIVE_SHADOW_6H_MODEL: cand });
  const b = await run({ LIVE_USUAL_INBOUND: 'on' });
  for (const r of [a, b]) assert.deepEqual(Object.keys(r.shadow).filter(f => f.startsWith('shadow/ui6h/')), []);
});

test('six-hour shadow rejects fallback horizon, duplicate horizon and missing heads',()=>{
 const part={meta:{features:['carrier']}},heads={dot:[part],cancel:[part],material:[part]};
 const bundle={manifest:{version:'synthetic'},horizons:[{hours:6,heads}]};
 const identity={version:'synthetic',artifactSetSha256:'a'.repeat(64)};
 assert.equal(exactShadow6Horizon(bundle).hours,6);
 assert.equal(shadow6Binding(bundle,identity).modelArtifactSetSha256,'a'.repeat(64));
 for(const horizons of [[{hours:2,heads}],[{hours:24,heads}],[{hours:6,heads},{hours:6,heads}],
   [{hours:6,heads:{dot:[part],cancel:[part]}}],[{hours:6,heads:{...heads,material:[]}}]])
  assert.throws(()=>exactShadow6Horizon({...bundle,horizons}),/PILOT_SHADOW_6H_/);
 assert.throws(()=>shadow6Binding(bundle,{...identity,version:'other'}),/IDENTITY/);
});
test('six-hour grading admits only artifact-bound nonabstained exact-horizon research scores',()=>{
 const p={dot:.4,cancel:.1,material:.3,horizonHours:6,abstain:false};
 const dep=NOW6+5.9*3600000;
 const base={schema:'travnr-shadow-6h-score-v1',evidenceVersion:'travnr-shadow-6h-artifact-v1',
  horizonHours:6,model:'synthetic',modelArtifactSetSha256:'a'.repeat(64),independentlyQualified:false,promotionAllowed:false,
  scoredAt:NOW6,departure:dep,scheduledArrival:dep+3600000,hoursLeft:5.9,gaps:[],...shadow6ScoreState(p,[])};
 assert.equal(gradeableShadow6(base),true);
 for(const patch of [{evidenceVersion:undefined},{modelArtifactSetSha256:undefined},{horizonHours:24},{abstain:true},
   {scoreStatus:'ABSTAINED_RESEARCH_ONLY'},{gaps:['missing']},{p:{dot:.4,cancel:NaN,material:.3}},
   {p:{dot:.4,cancel:.1}},{hoursLeft:6.1},{scoredAt:dep},{independentlyQualified:true},{promotionAllowed:true}])
  assert.equal(Boolean(gradeableShadow6({...base,...patch})),false);
 assert.equal(shadow6ScoreState({...p,abstain:true},[]).scoreStatus,'ABSTAINED_RESEARCH_ONLY');
 assert.equal(shadow6ScoreState(null,['missing']).p,undefined);
 assert.throws(()=>shadow6ScoreState({...p,horizonHours:24},[]),/INVALID_SCORE/);
 assert.throws(()=>shadow6ScoreState({...p,cancel:2},[]),/INVALID_SCORE/);
});

test('actual packaged no-plane six-hour candidate is isolated from incumbent scores and frozen records',async()=>{
 const actual='models/candidates/ui6h-av-2026-10';
 const base=await run({LIVE_USUAL_INBOUND:'on'});
 const on=await run({LIVE_USUAL_INBOUND:'on',LIVE_SHADOW_6H_MODEL:actual});
 assert.deepEqual(on.scores,base.scores);
 assert.deepEqual(on.frozen,base.frozen);
 const files=Object.keys(on.shadow).filter(f=>f.startsWith('shadow/ui6h/'));
 assert.equal(files.length,1);
 const rec=JSON.parse(on.shadow[files[0]]);
 const identity=savedModelIdentity(actual);
 assert.equal(rec.model,'travnr-combined-ui6h-av-2026-10');
 assert.equal(rec.modelArtifactSetSha256,identity.artifactSetSha256);
 assert.equal(rec.horizonHours,6);
 assert.equal(rec.independentlyQualified,false);
 assert.equal(rec.promotionAllowed,false);
 assert.equal(typeof rec.abstain,'boolean');
 if(rec.gaps.length){assert.equal(rec.scoreStatus,'INCOMPLETE_SOURCE_INPUTS');assert.equal(rec.abstain,true);assert.equal(Object.hasOwn(rec,'p'),false);}
 else {assert.ok(['ABSTAINED_RESEARCH_ONLY','SCORED_RESEARCH_ONLY'].includes(rec.scoreStatus));for(const h of ['dot','cancel','material'])assert.ok(Number.isFinite(rec.p[h])&&rec.p[h]>=0&&rec.p[h]<=1);}
 assert.deepEqual(Object.keys(rec.uiInputs).sort(),[...UI_FEATURES].sort());
});
