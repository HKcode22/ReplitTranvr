import test from 'node:test';
import assert from 'node:assert/strict';
import {buildProgress,progressMarkdown,ROOT} from '../scripts/pilot-owner-progress.mjs';

test('owner progress is bound to the actual pilot head and separates demo from customer readiness',()=>{
 const p=buildProgress({root:ROOT,at:new Date('2026-12-24T04:30:00.000Z')});
 assert.equal(p.schema,'travnr-pilot-owner-progress-v1');
 assert.equal(p.repository,'HKcode22/ReplitTranvr');
 assert.equal(p.branch,'pilot');
 assert.match(p.head,/^[0-9a-f]{40}$/);
 assert.ok(p.trackedFileCount>1000);
 assert.equal(p.models.combined.bundles.length,3);
 assert.equal(p.models.combined.totalDistinctFeatureNames,163);
 assert.equal(p.models.registry.allResearchOnly,true);
 assert.equal(p.readiness.customerReady,false);
 assert.equal(p.readiness.deliveryStatus,'VERIFIED_SYNTHETIC_DEMO_ONLY');
 assert.ok(p.readiness.tracks.some(x=>x.status==='OWNER_PARTNER_REQUIRED'));
 const md=progressMarkdown(p);
 assert.match(md,/Exact-head CI evidence/);
 assert.match(md,/Model inventory — what actually exists/);
 assert.match(md,/Readiness gates/);
 assert.match(md,/customerReady=false/);
 assert.match(md,/Prediction-time airline source/);
});
