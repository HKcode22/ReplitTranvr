import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateMatchedResearchScorecard,loadMatchedResearchScorecard,renderMatchedResearchScorecard} from '../server/demo/matched-research-scorecard.mjs';
const original=()=>JSON.parse(readFileSync(new URL('../server/demo/matched-research-scorecard.json',import.meta.url)));
test('actual matched schedule scorecard preserves target-specific workload, Brier and no promotion',()=>{
 const d=loadMatchedResearchScorecard(),s=d.studies[0];
 assert.equal(s.modelFits,8);assert.equal(s.reviewSlots,5215);assert.equal(s.development,51878);
 assert.equal(s.targets.cancellation.delta.captures,-19);
 assert.equal(s.targets.material_60.delta.captures,7);
 assert.equal(s.targets.material_60.challenger.recallOfKnownEvents,924/5584);
 assert.equal(s.targets.material_60.challenger.knownFalseReviews,4291);
 assert.ok(s.targets.material_60.delta.brier<0);
 assert.equal(d.customerReady,false);assert.equal(d.modelPromotionAllowed,false);
});
test('malformed matched comparisons fail closed instead of exposing unsupported metrics or private fields',()=>{
 for(const mutate of [
  d=>d.customerReady=true,d=>d.studies[0].targets.cancellation.challenger.captures=1125,
  d=>d.studies[0].unknownOutcomes=1,d=>d.studies[0].reviewSlots=60000,
  d=>d.studies[0].trainMonths.push('2026-02'),d=>d.studies[0].developmentMonths.push('2026-07'),
  d=>d.studies[0].targets.material_60.challenger.brier=NaN,
  d=>d.studies[0].privateFlightRecord='forbidden',
  d=>d.studies[0].targets.cancellation.challenger.privateField='forbidden',
  d=>d.studies.push(d.studies[0])]){
  const x=original();mutate(x);assert.throws(()=>validateMatchedResearchScorecard(x));
 }
});
test('rendered aggregate evidence safely escapes metadata and does not label live forecasts',()=>{
 const x=original();x.studies[0].title='<script>alert(1)</script>';
 const html=renderMatchedResearchScorecard(validateMatchedResearchScorecard(x));
 assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>/);
 assert.match(html,/924 \/ 5,584/);assert.match(html,/Preserve research challenger; not deployed/);
 assert.match(html,/Artifact|artifact/);assert.match(html,/historical|exposed/i);
});

test('published FAA correction supersedes ambiguous inputs even with mixed metrics',()=>{
 const x=loadMatchedResearchScorecard(),s=x.studies.find(v=>v.id==='corrected-destination-network-2026-12-24');
 assert.equal(s.targets.cancellation.delta.captures,8);
 assert.equal(s.targets.material_60.delta.captures,-16);
 assert.equal(s.targets.material_60.decision,'SOURCE_CORRECTION_REQUIRED_NO_PROMOTION');
 assert.equal(s.targets.material_60.challenger.brier,.081376);
 assert.match(renderMatchedResearchScorecard(x),/Source integrity correction required/);
});
