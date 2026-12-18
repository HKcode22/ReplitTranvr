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
