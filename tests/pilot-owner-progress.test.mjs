import test from 'node:test';
import assert from 'node:assert/strict';
import {buildProgress,progressMarkdown,ROOT,ownerVerificationState,readLocalOwnerEvidence} from '../scripts/pilot-owner-progress.mjs';

test('owner progress is bound to the actual pilot head and separates repository evidence from customer readiness',()=>{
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
 assert.equal(p.readiness.deliveryStatus,'LIVE_CUSTOMER_HOLD');
 assert.equal(p.readiness.internalRegressionEvidence,'HISTORICAL_ONLY_NOT_CUSTOMER_DELIVERABLE');
 assert.equal(p.readiness.liveGithubReadbackPerformed,false);
 assert.deepEqual(p.readiness.deadlines,{
  scienceFreezeUtc:'2027-01-05T02:00:00Z',
  codeEvidenceFreezeUtc:'2027-01-06T04:00:00Z',
  hardDeliveryUtc:'2027-01-06T07:59:00Z'
 });
 assert.equal(p.localEvidence,null);
 assert.ok(p.readiness.tracks.some(x=>x.status==='OWNER_PARTNER_REQUIRED'));
 const md=progressMarkdown(p);
 assert.match(md,/Exact-head CI evidence/);
 assert.match(md,/Model inventory — what actually exists/);
 assert.match(md,/Readiness gates/);
 assert.match(md,/customerReady=false/);
 assert.match(md,/Prediction-time airline source/);
});

import {mkdtempSync,mkdirSync,rmSync,appendFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {prospectiveObservation,appendProspectiveObservation} from '../server/ml/prospective-observation.mjs';
import {createOriginalReceiptWriter} from '../server/live/source-receipt.mjs';
test('owner report cannot convert dirty checkout, failure or partial catalog into full release acceptance',()=>{
 const ci=(s,f)=>({exactHeadSuccesses:s,exactHeadFailures:f});
 const run=(branch,workingTreeClean,s,f)=>ownerVerificationState({branch,workingTreeClean,ci:ci(s,f)});
 assert.equal(run('main',true,1,0),'NON_PILOT_CHECKOUT_HOLD');
 assert.equal(run('pilot',false,1,0),'LOCAL_MODIFICATIONS_NOT_EXACT_HEAD');
 assert.equal(run('pilot',true,1,1),'EXACT_HEAD_CATALOG_CONTAINS_FAILURE');
 assert.equal(run('pilot',true,1,0),'EXACT_HEAD_CATALOGED_SUCCESSES_NOT_FULL_RELEASE_ACCEPTANCE');
 assert.equal(run('pilot',true,0,0),'EXACT_HEAD_NOT_CATALOGED');
});
test('opt-in local readback reports only bounded aggregates, excludes future and fixtures, retains holds',()=>{
 const root=mkdtempSync(join(tmpdir(),'pilot-owner-evidence-')),at=new Date('2026-12-20T00:00:00Z');
 const T=at.getTime(),file=join(root,'pilot-private','prospective-observations.jsonl'),live=join(root,'pilot-private','live');
 try{
  const empty=readLocalOwnerEvidence(root,at);
  assert.equal(empty.schedules.status,'NO_LOCAL_OBSERVATIONS');
  assert.equal(empty.originals.status,'NO_LOCAL_PROVIDER_ORIGINALS');
  const flight={operatingCarrier:'ZZ',flightNumber:'9999',origin:'STL',dest:'BOS',scheduledDepartureUtc:'2026-12-20T06:00:00Z'};
  const capture=(sourceKind,clock)=>appendProspectiveObservation(prospectiveObservation({schema:'travnr-pilot-schedule-capture-v1',sourceKind,flight},new Date(clock)),{file});
  capture('MANUAL_OPERATOR_ENTRY',T);capture('SYNTHETIC_EXAMPLE',T);capture('MANUAL_OPERATOR_ENTRY',T+1);
  mkdirSync(live,{recursive:true,mode:0o700});
  createOriginalReceiptWriter(live,()=>T)({provider:'apimarket',kind:'flight',path:'/flights/test',status:200,requestedAt:T-2,receivedAt:T-1,body:Buffer.from('[]')});
  const r=readLocalOwnerEvidence(root,at);
  assert.equal(r.schedules.totalLines,3);assert.equal(r.schedules.manualRows,1);assert.equal(r.schedules.internalFixtureRows,1);
  assert.equal(r.schedules.futureExcluded,1);assert.equal(r.schedules.distinctManualScheduleVersions,1);
  assert.equal(r.schedules.manualScheduleVersionsByCandidateHorizon.T_MINUS_6,1);
  assert.equal(r.schedules.manualScheduleVersionsByCandidateHorizon.T_MINUS_24,0);
  assert.equal(r.schedules.unambiguousAllFourVersions,0);
  assert.equal(r.schedules.coverageInterpretation,'MANUAL_CAPTURE_DENSITY_NOT_QUALIFIED_SOURCE');
  assert.equal(r.originals.integrityVerified,1);assert.equal(r.originals.independentlyAuthenticatedFlightReceipts,0);
  assert.equal(r.customerReady,false);
  assert.doesNotMatch(JSON.stringify(r),/9999|receipt-[a-zA-Z0-9]{6}|flights\/test/);
  appendFileSync(file,'invalid\n');assert.equal(readLocalOwnerEvidence(root,at).schedules.status,'LOCAL_JOURNAL_INTEGRITY_HOLD');
 }finally{rmSync(root,{recursive:true,force:true})}
});
