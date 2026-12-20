import test from 'node:test';
import assert from 'node:assert/strict';
import {CASES,rankReviewCases} from '../server/demo/decision-lab.mjs';
test('review budget and action feasibility differ from a high-probability queue',()=>{
 const r=rankReviewCases(CASES,2);
 assert.deepEqual(r.riskOnly,['C','A']);
 assert.deepEqual(r.reviewQueue,['B']);
 assert.equal(r.cases.find(c=>c.id==='E').reason,'MISSING_RISK_EVIDENCE');
 assert.equal(r.cases.find(c=>c.id==='D').reason,'PROPOSED_ACTION_BLOCKED');
 assert.ok(r.cases.every(c=>c.actionAuthorized===false));
 assert.equal(rankReviewCases(CASES,0).reviewQueue.length,0);
 assert.throws(()=>rankReviewCases([...CASES,CASES[0]],2),/Duplicate/);
});

test('each synthetic case gives an advisor a next verification step without dropping monitoring',()=>{
 const r=rankReviewCases(CASES,2);
 const by=Object.fromEntries(r.cases.map(c=>[c.id,c]));
 assert.deepEqual([by.A.nextStep,by.B.nextStep,by.C.nextStep,by.D.nextStep,by.E.nextStep],['MONITOR','REVIEW_NOW','RECOVERY_REVIEW','VERIFY_OTHER_OPTIONS','VERIFY_EVIDENCE']);
 assert.ok(r.cases.every(c=>c.existingMonitoringContinues&&c.nextCheck.length>0&&!c.actionAuthorized));
 assert.equal(r.existingMonitoringReplaced,false);
 assert.equal(r.customerReady,false);
 assert.equal(rankReviewCases(CASES,0).cases.find(c=>c.id==='B').nextStep,'WAIT_REVIEW_CAPACITY');
});
