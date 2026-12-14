import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildProgressReport, renderProgressMarkdown, reviewExactReleaseCi, reviewExactReleaseChecks, collectExactReleaseCi, buildFullFsEngineeringCensus, renderFullFsEngineeringCensusMarkdown} from '../scripts/v39_phase5b_progress_report_v39.mjs';
const matrix=JSON.parse(readFileSync(new URL('../data-collection/phase5b/closure-matrix.json',import.meta.url)));
const evidence={observedAtUtc:'2026-11-27T13:32:00Z',mainSha:'2b9cb404da863aede54d9069e440ff32bcf6d00e',sampleLimit:100,runs:[
 {id:1,lane:'SOURCE',headSha:'2b9cb404da863aede54d9069e440ff32bcf6d00e',status:'in_progress',conclusion:null},
 {id:2,lane:'SOURCE',headSha:'2b9cb404da863aede54d9069e440ff32bcf6d00e',status:'completed',conclusion:'success'},
 {id:3,lane:'CI',headSha:'c4408c621a84a2549355d935cca7333c5527d3c2',status:'completed',conclusion:'failure'}]};
test('preserves 24 scoped closures and every open family, with P0 first',()=>{
 const r=buildProgressReport(matrix,evidence);
 assert.deepEqual(r.counts,{total:matrix.failures.length,closed:24,notClosed:matrix.failures.length-24});
 assert.equal(r.openFailures.length,matrix.failures.length-24);
 assert.equal(r.openFailures.find(x=>x.id==='F048').classification,'PARTIAL_OR_OPEN');
 const f046=r.closedFailures.find(x=>x.id==='F046');assert.ok(f046);assert.match(matrix.failures.find(x=>x.id==='F046').next,/reopen only for a material new reproducible/);assert.ok(!r.openFailures.some(x=>x.id==='F046'));
 const p0=matrix.failures.filter(x=>x.closureStatus==='NOT_CLOSED'&&x.scientificRisk==='P0_SCIENTIFIC').map(x=>x.id).sort();
 for(const id of ['F005','F010','F026','F027','F029','F042','F060'])assert.ok(p0.includes(id),id+' lost critical scientific priority');
 assert.deepEqual(r.openFailures.slice(0,p0.length).map(x=>x.id),p0);
 assert.ok(r.openFailures.slice(p0.length).every(x=>x.scientificRisk!=='P0_SCIENTIFIC'));
 assert.deepEqual(r.sourceSample,{total:2,active:1,queued:0,succeeded:1,failed:0,otherTerminal:0});
 assert.equal(r.actualPreCommitVerified,false);assert.equal(r.softwareCausalImprovementVerified,false);
 const md=renderProgressMarkdown(r);
 for(const f of matrix.failures)assert.ok(md.includes(f.id));
 assert.match(md,/not a complete study denominator/);assert.match(md,/not demonstrated/);
 assert.match(md,/actions\/runs\/2/);
});
test('a newly recorded P0 family is reported without changing the original closures',()=>{
 const m=structuredClone(matrix);
 const id='F'+String(m.failures.length+1).padStart(3,'0');
 m.failures.push({id,classification:'PARTIAL_OR_OPEN',closureStatus:'NOT_CLOSED',scientificRisk:'P0_SCIENTIFIC',implementations:['I001'],next:'Synthetic future regression fixture'});
 m.counts.partialOrOpen++;
 const r=buildProgressReport(m,evidence),p0=m.failures.filter(f=>f.closureStatus==='NOT_CLOSED'&&f.scientificRisk==='P0_SCIENTIFIC').map(f=>f.id).sort();
 assert.deepEqual(r.openFailures.slice(0,p0.length).map(f=>f.id),p0);
 assert.equal(r.counts.closed,24);
 assert.equal(r.counts.notClosed,m.failures.length-24);
});
test('rejects duplicate IDs, closure drift, missing evidence and inconsistent run states',()=>{
 for(const mutate of [
  m=>m.failures.push(m.failures[0]),
  m=>m.failures[0].closureEvidence='',
  m=>m.failures[0].closureStatus='NOT_CLOSED',
  m=>m.counts.partialOrOpen++,
 ]){const m=structuredClone(matrix);mutate(m);assert.throws(()=>buildProgressReport(m,evidence));}
 for(const patch of [{observedAtUtc:'bad'},{mainSha:'main'},{runs:[...evidence.runs,evidence.runs[0]]},
 {runs:[{...evidence.runs[0],conclusion:'success'}]}])assert.throws(()=>buildProgressReport(matrix,{...evidence,...patch}));
});
test('does not promote candidate or historical loss from green CI or SOURCE success',()=>{
 const r=buildProgressReport(matrix,{...evidence,runs:evidence.runs.map(x=>({...x,status:'completed',conclusion:'success'}))});
 assert.equal(r.counts.notClosed,matrix.failures.length-24);
 assert.equal(r.actualPreCommitVerified,false);
 assert.equal(r.openFailures.find(x=>x.id==='F026').classification,'HISTORICAL_LOSS_NO_BACKFILL');
 assert.ok(r.closedFailures.every(x=>x.closureStatus==='CLOSED'));
});

// T207: minimal exact public run metadata from the observed 46/46 predecessor.
// This is an immutable positive fixture, not a release authority list.
const exactHead="8525ee52f1f28e8e45c8a6ce9d6853424833919a";
const exactRows=[
 {
  "id": 46918492405,
  "path": ".github/workflows/phase5b-phase7-role-successor.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918493281,
  "path": ".github/workflows/phase6-admission-diagnostics-offline.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918492826,
  "path": ".github/workflows/phase5-stage24-witnessed-t6-t90-offline.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918492880,
  "path": ".github/workflows/phase5-v0087-durable-queue-real-pg16.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918492761,
  "path": ".github/workflows/phase6-rolling-controller-bounded-session.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918492701,
  "path": ".github/workflows/phase5-stage14-bound-flight-pre-no-backfill-pg16.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918492649,
  "path": ".github/workflows/phase5-cd-mandatory-transaction-receipt-disposable-pg16.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918492797,
  "path": ".github/workflows/phase5-v0090-queue-functions-stage30-pre-role-disposable-pg16.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918493109,
  "path": ".github/workflows/phase5b-conditional-post-commission.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918492752,
  "path": ".github/workflows/phase3-gate4-owned-handoff-ci.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918493063,
  "path": ".github/workflows/phase5-v0088-real-queue-stage14-disposable-pg16.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918493164,
  "path": ".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918493359,
  "path": ".github/workflows/phase5-cd-github-bounded-pre-tick.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918492762,
  "path": ".github/workflows/phase5-v0089-guard-owner-disposable-pg16.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918493273,
  "path": ".github/workflows/phase5-source-upcoming-queue-main-scheduled-readonly.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918493089,
  "path": ".github/workflows/phase2g-yssy-p25-release-postgres-ci.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918493502,
  "path": ".github/workflows/phase5-source-login-and-manual-owner-disposable-pg16.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918492850,
  "path": ".github/workflows/phase5-v0083-five-rest-category-atomic-pg16-no-provider.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918494160,
  "path": ".github/workflows/phase6-private-later-enrollment.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918493093,
  "path": ".github/workflows/phase2g-yssy-p25-published-identity-readonly.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918493199,
  "path": ".github/workflows/phase5-public-frozen-private-flight-packet-leak-guard.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918492646,
  "path": ".github/workflows/phase5b-runtime-successor-compatibility.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918492695,
  "path": ".github/workflows/phase5-cd-github-existing-queue-lease-watchdog.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918492793,
  "path": ".github/workflows/phase6-nonpaid-source-day-prepare-publish.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918492555,
  "path": ".github/workflows/phase5-cd-stage14-transaction-fence-disposable-pg16.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918492788,
  "path": ".github/workflows/phase5b-conditional-t24-witness-pg16.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918493084,
  "path": ".github/workflows/phase5-github-fids-source-release-guard-offline.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918493039,
  "path": ".github/workflows/phase6-source-existing-p5-child-admission-offline-no-provider.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918492910,
  "path": ".github/workflows/phase6-direct-recovery-tick.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918493264,
  "path": ".github/workflows/phase5-v0091-source-bound-registration-disposable-pg16.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918492938,
  "path": ".github/workflows/phase5-actual-source-native-flight-candidates-readonly-manual.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918493058,
  "path": ".github/workflows/phase2g-yssy-p25-release-no-provider-ci.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918493251,
  "path": ".github/workflows/phase5-cd-t24-queued-stage14-v0081-real-pg16.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918492853,
  "path": ".github/workflows/phase5-reviewed-replit-callback-only-build-no-provider.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918492846,
  "path": ".github/workflows/phase6-day-epoch-signed-index-reader-publisher-offline-no-provider.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918493070,
  "path": ".github/workflows/phase5-cd-github-one-source-register-main-manual.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918493096,
  "path": ".github/workflows/phase5-cplusd-stage14-parallel-real-pg16.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918493230,
  "path": ".github/workflows/phase5-cd-github-one-queued-t24-witness-main-manual.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918492950,
  "path": ".github/workflows/phase5b-source-diagnostics-offline.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918492982,
  "path": ".github/workflows/v39-phase0-offline.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918492897,
  "path": ".github/workflows/phase5-one-signed-future-post-v0083-main-manual.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918492257,
  "path": ".github/workflows/phase5-one-signed-witnessed-later-pre-main-manual.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918492333,
  "path": ".github/workflows/phase5-cd-scoped-legacy-trigger-disposable-pg16.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918492243,
  "path": ".github/workflows/phase5-v0092-signed-roster-claim-real-pg16.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918492204,
  "path": ".github/workflows/phase7-durable-derived-bundle-disposable-pg16.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 },
 {
  "id": 46918492264,
  "path": ".github/workflows/phase5-v0080-github-runtime-prearm-real-pg16.yml",
  "head_sha": "8525ee52f1f28e8e45c8a6ce9d6853424833919a",
  "event": "pull_request",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "success",
  "head_repository": {
   "full_name": "HKcode22/ReplitTranvr"
  }
 }
];
const requiredPaths=exactRows.map(r=>r.path);
const evidencePages=(rows=exactRows,total=rows.length)=>[{total_count:total,workflow_runs:rows}];
const review=(overrides={})=>reviewExactReleaseCi({head:exactHead,requiredPaths,pages:evidencePages(),...overrides});
test('T207 exact candidate census accepts 46 successes without claiming release or scientific authority',()=>{
 const x=review();assert.equal(x.requiredPassed,true);assert.equal(x.observedRunCount,46);
 assert.equal(x.required.length,46);assert.equal(x.additional.length,0);
 assert.equal(x.phase6PaidGo,false);assert.equal(x.independentReleaseReviewVerified,false);
 assert.equal(x.productionDeploymentVerified,false);assert.equal(x.jobStepEvidenceVerified,false);
});
test('T207 missing required workflow, red, skipped and pending cannot become positive required evidence',()=>{
 const first=exactRows[0],rest=exactRows.slice(1);
 const missing=review({pages:evidencePages(rest)});
 assert.equal(missing.requiredPassed,false);assert.equal(missing.required[0].state,'MISSING');
 for(const conclusion of ['failure','cancelled','skipped','timed_out','neutral']){
  const x=review({pages:evidencePages([{...first,conclusion},...rest])});
  assert.equal(x.requiredPassed,false);assert.equal(x.required[0].state,'TERMINAL_NON_SUCCESS');
 }
 const pending=review({pages:evidencePages([{...first,status:'in_progress',conclusion:null},...rest])});
 assert.equal(pending.required[0].state,'PENDING');assert.equal(pending.requiredPassed,false);
});
test('T207 old production-main failure cannot be mistaken for candidate CI; incomplete and contradictory metadata refuse',()=>{
 const first=exactRows[0],rest=exactRows.slice(1);
 // Recent main watchdog failure 46919149016 is not an exact PR-head result.
 const oldMain={...first,id:46919149016,head_sha:'1ac2bc800b470ff70be70fee234cf8789a2b5eba',event:'schedule',conclusion:'failure'};
 for(const pages of [[],evidencePages(rest,46),evidencePages([first,first,...rest.slice(1)]),
  evidencePages([oldMain,...rest]),evidencePages([{...first,head_repository:{full_name:'other/repo'}},...rest]),
  evidencePages([{...first,status:'completed',conclusion:null},...rest]),
  evidencePages([{...first,status:'queued',conclusion:'success'},...rest]),
  evidencePages([{...first,run_attempt:0},...rest])]){
  assert.throws(()=>review({pages}),/HOLD_EXACT_RELEASE_CI_METADATA/);
 }
});
test('T207 reviewed offline reruns can pass; unrelated CI is still visible and never silently green',()=>{
 const first=exactRows[0],rest=exactRows.slice(1),pages=evidencePages([{...first,run_attempt:2},...rest]);
 assert.equal(review({pages}).required[0].state,'UNREVIEWED_RETRY');
 assert.equal(review({pages,retryableOfflinePaths:[first.path]}).requiredPassed,true);
 const extra=review({requiredPaths:[first.path],pages:evidencePages([first,{...rest[0],conclusion:'failure'}])});
 assert.equal(extra.requiredPassed,true);assert.equal(extra.allObservedSuccessful,false);
 assert.equal(extra.additional[0].conclusion,'failure');
 assert.throws(()=>review({requiredPaths:[]}),/HOLD_EXACT_RELEASE_CI_METADATA/);
 assert.throws(()=>review({requiredPaths:[first.path],retryableOfflinePaths:[rest[0].path]}),/HOLD_EXACT_RELEASE_CI_METADATA/);
});
test('T207 complete pagination is required and duplicate workflow paths across pages refuse',()=>{
 const rows=Array.from({length:101},(_,i)=>({...exactRows[0],id:i+1,path:'.github/workflows/fixture-'+i+'.yml'}));
 const pages=[{total_count:101,workflow_runs:rows.slice(0,100)},{total_count:101,workflow_runs:rows.slice(100)}];
 assert.equal(review({requiredPaths:[rows[100].path],pages}).requiredPassed,true);
 for(const bad of [pages.slice(0,1),[pages[0],{...pages[1],total_count:102}],
  [pages[0],{...pages[1],workflow_runs:[{...rows[100],path:rows[0].path}]}]]){
  assert.throws(()=>review({requiredPaths:[rows[100].path],pages:bad}),/HOLD_EXACT_RELEASE_CI_METADATA/);
 }
});

// T207 follow-up: exact observed #996 check-job metadata, not authority.
const checkHead="57cf3d152f235362f8c4a765068065e1038f214e";
const checkFixture=[
 [143621591899,46926194193,126906619378,"exact-shell","success"],
 [143621591302,46926194620,126906620653,"phase5b-runtime-compatibility","success"],
 [143621591240,46926195078,126906622076,"verify-conditional-post-commission","skipped"],
 [143621591088,46926194448,126906620138,"one-reviewed-later-flight-pre","skipped"],
 [143621591079,46926195078,126906622076,"publish-one-conditional-post","skipped"],
 [143621589681,46926194595,126906620612,"direct-protected-recovery-tick","skipped"],
 [143621589643,46926194609,126906620620,"one-protected-bounded-session","skipped"],
 [143621589448,46926194560,126906620490,"enroll-current-signed-day","skipped"],
 [143621589354,46926194595,126906620612,"direct-readonly-verify","skipped"],
 [143621589034,46926194560,126906620490,"enroll-current-signed-t24-day","skipped"],
 [143621589033,46926194578,126906620576,"focused-guard","success"],
 [143621588685,46926194599,126906620599,"one-approved-nonpaid-real-source-candidate-review","skipped"],
 [143621588436,46926194253,126906619554,"bounded-reviewed-real-pre","skipped"],
 [143621588234,46926194420,126906620077,"exact-signed-one-v0083-future-post","skipped"],
 [143621588116,46926194420,126906620077,"exact-main-post-actors-only","skipped"],
 [143621587187,46926194542,126906620429,"one-approved-queued-native-t24","skipped"],
 [143621587031,46926194448,126906620138,"offline-admission-only","success"],
 [143621586958,46926195078,126906622076,"conditional-post-offline-contract","success"],
 [143621586854,46926194462,126906620179,"native-t24-source-original-readonly-handoff","skipped"],
 [143621586628,46926194462,126906620179,"separately-authorized-signed-source-children","skipped"],
 [143621586617,46926194462,126906620179,"separately-authorized-native-post-producer","skipped"],
 [143621586609,46926194462,126906620179,"separately-authorized-native-later-pre-signed-day-batch","skipped"],
 [143621586353,46926194462,126906620179,"private-day-source-parent-authentic-ro-review","skipped"],
 [143621586337,46926194595,126906620612,"offline-direct-recovery","success"],
 [143621586267,46926194462,126906620179,"hosted-day8-original-source-children","skipped"],
 [143621586266,46926194609,126906620620,"offline-bounded-session-reconciliation","success"],
 [143621586219,46926194542,126906620429,"current-private-native-t24","skipped"],
 [143621586204,46926194683,126906620851,"no-paid-source-release-tests","success"],
 [143621586201,46926194462,126906620179,"separately-authorized-future-v0083-post-gh-child","skipped"],
 [143621586144,46926194462,126906620179,"separately-authorized-current-private-post-children","skipped"],
 [143621586050,46926194599,126906620599,"offline-candidate-review-only","success"],
 [143621586049,46926194462,126906620179,"separately-authorized-stored-source-children","skipped"],
 [143621586043,46926194462,126906620179,"signed-main-source-queue-readonly","skipped"],
 [143621585946,46926194462,126906620179,"separately-authorized-native-later-pre-gh-child","skipped"],
 [143621585778,46926194462,126906620179,"separately-authorized-native-t24-gh-child","skipped"],
 [143621585615,46926194572,126906620547,"actual-main-nonpaid-controller-heartbeat","skipped"],
 [143621585490,46926194552,126906620482,"hosted-public-get","success"],
 [143621585404,46926194950,126906621657,"source-isolation-and-atomic-secret-mock","success"],
 [143621585399,46926194560,126906620490,"offline","success"],
 [143621585198,46926194420,126906620077,"actual-post-partition-disposable-pg16","success"],
 [143621584974,46926194253,126906619554,"test-offline-release-and-bound-tick","success"],
 [143621584684,46926194420,126906620077,"offline-pr-no-provider","success"],
 [143621584109,46926194369,126906619888,"real-restricted-postgres16-signed-day-index","success"],
 [143621583957,46926194375,126906619923,"real-v0087-queue-existing-stage14","success"],
 [143621583944,46926194324,126906619773,"prearmed-slot-${{ matrix.wave }}-${{ matrix.slot }}","skipped"],
 [143621583620,46926194924,126906621594,"disposable-only","success"],
 [143621583602,46926194369,126906619888,"signed-day-epoch-offline","success"],
 [143621583181,46926194542,126906620429,"offline-queued-t24-packet-witness-and-stop","success"],
 [143621583085,46926194166,126906619270,"reviewed-existing-queue-watchdog","skipped"],
 [143621583058,46926194462,126906620179,"offline-admission-regression","success"],
 [143621583036,46926194924,126906621594,"conditional-v0116-owner-real-pg16","success"],
 [143621582940,46926194610,126906620610,"real-v0090-owner-pre-grants","success"],
 [143621582897,46926194475,126906620231,"role-admission","success"],
 [143621582733,46926194572,126906620547,"offline-no-provider-regression","success"],
 [143621582600,46926194221,126906619456,"protected-main-budget-catalog-readonly","skipped"],
 [143621582535,46926195307,126906622751,"actual-queue-schema-and-recovery","success"],
 [143621582524,46926194221,126906619456,"protected-main-day8-staged-readiness","skipped"],
 [143621582287,46926194221,126906619456,"protected-main-one-day-nonpaid","skipped"],
 [143621581714,46926194437,126906620074,"fixed-metadata-only","success"],
 [143621581698,46926194652,126906620764,"public-repo-private-data-hold","success"],
 [143621581679,46926194670,126906620791,"Exact positive ID / signed custody / PostgreSQL16 restricted writer","success"],
 [143621581648,46926194562,126906620557,"prospective-t24-then-independent-committed-witness","success"],
 [143621581432,46926194237,126906619483,"real-stage14-synthetic-parallel-pre-only","success"],
 [143621581319,46926194592,126906620601,"real-stage14-fenced-claims-only","success"],
 [143621580990,46926194437,126906620074,"conditional-query-owner-real-pg16","success"],
 [143621580970,46926194553,126906620484,"actual-postgres","success"],
 [143621580635,46926194103,126906619085,"actual-independent-t24-pre-commit-witness","success"],
 [143621580443,46926194397,126906620003,"verify-offline-reviewed-receiver-build","success"],
 [143621580379,46926194645,126906620730,"real-stage14-fenced-claims-only","success"],
 [143621580341,46926194413,126906620036,"offline-safety","success"],
 [143621580324,46926194273,126906619575,"real-v0087-queue-existing-stage14","success"],
 [143621580264,46926194166,126906619270,"offline-watchdog-safety","success"],
 [143621580160,46926194145,126906619258,"register-one-reviewed-source-flight","skipped"],
 [143621579371,46926194677,126906620830,"actual-source-bound-v0091-registration","success"],
 [143621579309,46926194221,126906619456,"offline-exact-admission-and-day-selection","success"],
 [143621579284,46926194380,126906619949,"real-stage14-fenced-claims-only","success"],
 [143621578685,46926194250,126906619528,"authentic-one-source-one-flight-pre","success"],
 [143621578635,46926194324,126906619773,"real-pg16-no-provider","success"],
 [143621578551,46926194364,126906619914,"stage24-no-provider-pre-horizon","success"],
 [143621578139,46926194206,126906619458,"original-source-gate-offline-only","success"],
 [143621577147,46926194145,126906619258,"offline-source-to-queue-admission","success"],
 [143621576044,46926194238,126906619505,"authentic-v0083-other-rest-pg16","success"],
 [143621574941,46926194132,126906619255,"real-v0090-owner-pre-grants","success"]
].map(([id,runId,suiteId,name,conclusion])=>({id,name,head_sha:checkHead,status:'completed',conclusion,details_url:`https://github.com/HKcode22/ReplitTranvr/actions/runs/${runId}/job/${id}`,app:{id:15368,slug:'github-actions'},check_suite:{id:suiteId}}));
// Explicit independently selected named integration jobs; do not derive the
// required set from the check-run list in actual release use.
const checkRequired=[
 {runId:46926195078,name:'conditional-post-offline-contract'},
 {runId:46926194677,name:'actual-source-bound-v0091-registration'},
 {runId:46926194437,name:'conditional-query-owner-real-pg16'},
 {runId:46926194437,name:'fixed-metadata-only'},
 {runId:46926194413,name:'offline-safety'},
 {runId:46926194397,name:'verify-offline-reviewed-receiver-build'}
];
const checkPages=(rows=checkFixture,total=rows.length)=>[{total_count:total,check_runs:rows}];
const checkReview=(override={})=>reviewExactReleaseChecks({head:checkHead,expectedTotal:83,requiredJobs:checkRequired,pages:checkPages(),...override});
test('T207 actual 83 check jobs: 50 executed successes, 33 skipped; no attempt or deployment proof',()=>{
 const x=checkReview();
 assert.equal(x.metadataPassed,true);assert.equal(x.observedJobCount,83);
 assert.deepEqual(x.counts,{success:50,skipped:33,neutral:0,pending:0,otherTerminal:0});
 assert.equal(x.required.length,6);assert.equal(x.additional.length,77);
 assert.equal(x.workflowAttemptVerified,false);assert.equal(x.jobStepEvidenceVerified,false);
 assert.equal(x.independentReleaseReviewVerified,false);assert.equal(x.productionDeploymentVerified,false);assert.equal(x.phase6PaidGo,false);
});
test('T207 same job name on a different run is not required evidence; omitted job/count is visible',()=>{
 const dupe=checkFixture.filter(r=>r.name==='real-v0087-queue-existing-stage14');
 assert.equal(dupe.length,2);
 const run=r=>Number(r.details_url.match(/\/runs\/(\d+)\//)[1]);
 const wanted=[{runId:run(dupe[0]),name:dupe[0].name}];
 const rows=checkFixture.filter(r=>r.id!==dupe[0].id);
 const x=checkReview({requiredJobs:wanted,pages:checkPages(rows)});
 assert.equal(x.required[0].state,'MISSING');assert.equal(x.expectedCountMatched,false);assert.equal(x.metadataPassed,false);
 assert.equal(checkReview({expectedTotal:84}).metadataPassed,false);
});
test('T207 required skipped/neutral/pending or unrelated red never certifies complete metadata',()=>{
 const required=checkFixture.find(r=>r.name==='offline-safety'),extra=checkFixture.find(r=>r.name==='exact-shell');
 for(const conclusion of ['skipped','neutral','failure','cancelled']){
  const x=checkReview({pages:checkPages(checkFixture.map(r=>r===required?{...r,conclusion}:r))});
  assert.equal(x.requiredPassed,false);assert.equal(x.metadataPassed,false);
 }
 const pending=checkReview({pages:checkPages(checkFixture.map(r=>r===required?{...r,status:'in_progress',conclusion:null}:r))});
 assert.equal(pending.counts.pending,1);assert.equal(pending.metadataPassed,false);
 const red=checkReview({pages:checkPages(checkFixture.map(r=>r===extra?{...r,conclusion:'failure'}:r))});
 assert.equal(red.requiredPassed,true);assert.equal(red.allObservedAcceptable,false);assert.equal(red.metadataPassed,false);
});
test('T207 malformed check identity, old head, wrong app, duplicate run/name and partial pages refuse',()=>{
 const first=checkFixture[0],rest=checkFixture.slice(1);
 for(const bad of [
  {...first,head_sha:exactHead},{...first,app:{id:99,slug:'github-actions'}},
  {...first,details_url:first.details_url.replace('/HKcode22/ReplitTranvr/','/other/repo/')},
  {...first,details_url:first.details_url+'?x=1'},
  {...first,details_url:first.details_url.replace('/job/'+first.id,'/job/1')},
  {...first,status:'queued',conclusion:'success'},{...first,name:'invalid\nname'},
  {...first,check_suite:{id:rest[0].check_suite.id}}
 ]){
  assert.throws(()=>checkReview({pages:checkPages([bad,...rest])}),/HOLD_EXACT_RELEASE_CHECK_METADATA/);
 }
 const duplicate={...first,id:1,details_url:first.details_url.replace('/job/'+first.id,'/job/1')};
 for(const pages of [[],checkPages(rest,83),checkPages([first,first,...rest.slice(1)]),checkPages([first,duplicate,...rest.slice(1)])]){
  assert.throws(()=>checkReview({pages}),/HOLD_EXACT_RELEASE_CHECK_METADATA/);
 }
 assert.throws(()=>checkReview({requiredJobs:[checkRequired[0],checkRequired[0]]}),/HOLD_EXACT_RELEASE_CHECK_METADATA/);
});
test('T207 job inventory spans complete pages without silently truncating required or extra results',()=>{
 const rows=Array.from({length:101},(_,i)=>({...checkFixture[0],id:i+1,name:'job-'+i,check_suite:{id:1000+i},details_url:'https://github.com/HKcode22/ReplitTranvr/actions/runs/'+(2000+i)+'/job/'+(i+1)}));
 const pages=[{total_count:101,check_runs:rows.slice(0,100)},{total_count:101,check_runs:rows.slice(100)}];
 const args={expectedTotal:101,requiredJobs:[{runId:2100,name:'job-100'}],pages};
 assert.equal(checkReview(args).metadataPassed,true);
 assert.throws(()=>checkReview({...args,pages:pages.slice(0,1)}),/HOLD_EXACT_RELEASE_CHECK_METADATA/);
});

test('T213 existing V0116 real-PG16 workflow runs on stacked review PRs, with exact no-provider scope',()=>{
 const source=readFileSync(new URL('../.github/workflows/phase7-durable-derived-bundle-disposable-pg16.yml',import.meta.url),'utf8');
 const pr=source.split('on:\n  pull_request:\n')[1]?.split('\npermissions:\n')[0];
 assert.ok(pr,'pull_request CI absent');
 assert.doesNotMatch(pr,/^    (?:branches|branches-ignore):/m,'stacked base excluded');
 for(const path of ['server/lib/disruption/phase7DurableDerivedBundleCandidate_v39.ts',
  'tests/phase7_conditional_schedule_settlement_pg16_v39.test.ts',
  '.github/workflows/phase7-durable-derived-bundle-disposable-pg16.yml'])
  assert.ok(pr.includes("      - '"+path+"'"),'missing path-filtered job relevance '+path);
 const job=source.split('\n  conditional-v0116-owner-real-pg16:\n')[1];
 assert.ok(job,'original disposable PG16 job absent');
 for(const required of ["V39_P7_V0116_DISPOSABLE_PG16: '1'","ADB_AUTO_COLLECT: '0'",
  "V39_PHASE6_PROCESS_ARMED: '0'",'V39_P7_V0116_SERVICE_CONTAINER_ID: ${{ job.services.postgres.id }}',
  'vitest run tests/phase7_conditional_schedule_settlement_pg16_v39.test.ts'])
  assert.ok(job.includes(required),'no-provider PG16 job drift '+required);
 assert.match(source,/permissions:\n  contents: read\n/);
 assert.doesNotMatch(source,/^\s*pull_request_target:/m);
 assert.doesNotMatch(source,/^\s*workflow_dispatch:/m);
});

test('T216 all F/S ID and operational-science separation from canonical source',()=>{
 const s=readFileSync(new URL('../data-collection/phase5b/SIMPLIFICATION_REGISTER.md',import.meta.url),'utf8');
 const c=buildFullFsEngineeringCensus(matrix,s),md=renderFullFsEngineeringCensusMarkdown(c);
 // F062 is the evidenced queued-maintenance snapshot incident. Keep the
 // explicitly reviewed census and risk partition, including the new open F.
 assert.deepEqual(c.counts,{failureFamilies:62,closed:24,notClosed:38,operationalOpen:14,scientificDeferred:24,simplificationFamilies:40});
 assert.deepEqual(c.operationalOpenIds,['F007','F008','F011','F015','F016','F021','F023','F034','F036','F037','F041','F048','F054','F062']);
 for(const id of ['S039','S040'])assert.match(c.simplifications.find(x=>x.id===id).recordedStatus,/^ENG_OPEN/);
 assert.equal(c.productionAdoptionVerified,false);assert.equal(c.scientificAcceptanceVerified,false);
 assert.equal(c.providerCalls,0);assert.equal(c.databaseReads,0);assert.equal(c.githubMutations,0);
 for(const f of c.failures)assert.ok(md.includes('| '+f.id+' |'),f.id);
 for(const x of c.simplifications){assert.ok(md.includes('| '+x.id+' |'),x.id);assert.ok(md.includes(x.recordedStatus.replaceAll('|','\\|')),x.id+' status truncated');}
 for(const x of c.failures.filter(f=>f.risk==='OPERATIONAL'&&f.closure==='NOT_CLOSED'))assert.ok(md.includes(x.recordedNext.replaceAll('|','\\|')),x.id+' next action truncated');
});
test('T216 missing/duplicate/drifted S and invented F closure refuse',()=>{
 const s=readFileSync(new URL('../data-collection/phase5b/SIMPLIFICATION_REGISTER.md',import.meta.url),'utf8');
 const row=s.split('\n').find(x=>/^\|\s*S019\s*\|/.test(x));assert.ok(row);
 const last=s.split('\n').find(x=>/^\|\s*S040\s*\|/.test(x));assert.ok(last);
 const end='<!-- S_SERIES_LAST_ID=S040 -->';
 for(const changed of [s.replace(last+'\n',''),s.replace(end+'\n',''),s.replace(end,end+'\n'+end),
  s.replace(end,'<!-- S_SERIES_LAST_ID=S039 -->'),s.slice(0,s.indexOf(last)),
  s.replace(row+'\n',''),s.replace(row,row+'\n'+row),
  s.replace(row,row.replace('| S019 |','| S020 |')),
  s.replace(row,row.replace(/ENG_CLOSED/,'NOT_A_STATUS'))])
   assert.throws(()=>buildFullFsEngineeringCensus(matrix,changed),/HOLD_FS_ENGINEERING_CENSUS_INCONSISTENT/);
 for(const fn of [m=>m.failures[0].closureStatus='NOT_CLOSED',m=>m.failures[6].scientificRisk='FAKE',
  m=>m.failures[6].id='F081',m=>m.binaryClosure.closed++,m=>m.registerCounts.failures--,m=>m.counts.partialOrOpen++]){
  const altered=structuredClone(matrix);fn(altered);
  assert.throws(()=>buildFullFsEngineeringCensus(altered,s),/HOLD_FS_ENGINEERING_CENSUS_INCONSISTENT/);
 }
});

test('T216 full linked F/I/T/C/S report preserves all canonical records and all open scientific next actions',()=>{
 const s=readFileSync(new URL('../data-collection/phase5b/SIMPLIFICATION_REGISTER.md',import.meta.url),'utf8');
 const r=readFileSync(new URL('../data-collection/phase6/RECOVERY_REGISTER.md',import.meta.url),'utf8');
 const c=buildFullFsEngineeringCensus(matrix,s,r),md=renderFullFsEngineeringCensusMarkdown(c);
 for(const [k,n] of [['I',matrix.registerCounts.implementations],['T',matrix.registerCounts.regressionScenarios],['C',matrix.registerCounts.incompleteComponents]]){
  assert.equal(c.linkedRegister.entries[k].length,n);assert.equal(c.linkedRegister.markerCounts[k].total,n);
  for(const x of c.linkedRegister.entries[k]){
   const line=md.split('\n').find(l=>l.startsWith('| '+x.id+' |'));assert.ok(line,x.id);
   if(k!=='I')assert.ok(line.includes('| '+x.implementations.join(', ')+' |'),x.id+' implementation links hidden');
   if(k==='T'){
    assert.ok(line.includes('| '+x.components.join(', ')+' |'),x.id+' component links hidden');
    assert.ok(line.includes(x.testPaths.replaceAll('|','\\|')),x.id+' test paths hidden');
   }
  }
 }
 assert.equal(c.linkedRegister.totalRegisteredIds,matrix.registerCounts.failures+matrix.registerCounts.implementations+matrix.registerCounts.regressionScenarios+matrix.registerCounts.incompleteComponents+c.counts.simplificationFamilies);
 assert.equal(c.linkedRegister.remainingCodingCount,null);
 for(const x of c.simplifications){
  const line=md.split('\n').find(l=>l.startsWith('| '+x.id+' |'));assert.ok(line,x.id);
  assert.ok(line.includes(x.references.replaceAll('|','\\|')),x.id+' references hidden');
  assert.ok(line.includes(x.invariant.replaceAll('|','\\|')),x.id+' invariant hidden');
 }
 for(const f of c.failures.filter(x=>x.closure==='NOT_CLOSED'))assert.ok(md.includes(f.recordedNext.replaceAll('|','\\|')),f.id);
 assert.equal(c.providerCalls,0);assert.equal(c.productionAdoptionVerified,false);
 const wrong=structuredClone(matrix);wrong.registerCounts.implementations--;
 assert.throws(()=>buildFullFsEngineeringCensus(wrong,s,r),/HOLD_FS_ENGINEERING_CENSUS_INCONSISTENT/);
 const last=r.split('\n').find(x=>x.startsWith('| I'+String(matrix.registerCounts.implementations).padStart(3,'0')+' |'));
 assert.throws(()=>buildFullFsEngineeringCensus(matrix,s,r.replace(last+'\n','')));
});

test('T216 refuses duplicate recorded links and altered evidence for a narrowly closed F',()=>{
 const s=readFileSync(new URL('../data-collection/phase5b/SIMPLIFICATION_REGISTER.md',import.meta.url),'utf8');
 const r=readFileSync(new URL('../data-collection/phase6/RECOVERY_REGISTER.md',import.meta.url),'utf8');
 const altered=structuredClone(matrix),closed=altered.failures.find(f=>f.closureStatus==='CLOSED');
 closed.closureEvidence+=' changed without register evidence';
 assert.throws(()=>buildFullFsEngineeringCensus(altered,s,r),/HOLD_FS_ENGINEERING_CENSUS_INCONSISTENT/);
 const row=r.split('\n').find(l=>l.startsWith('| T001 |'));assert.ok(row);
 const cols=row.split('|'),linked=cols[4].trim().split(',')[0].trim();
 cols[4]=cols[4].trimEnd()+', '+linked+' ';
 assert.throws(()=>buildFullFsEngineeringCensus(matrix,s,r.replace(row,cols.join('|'))),/T001 duplicate reference F/);
});

test('T207 combined existing release review links exact jobs to exact reviewed PR workflow runs',()=>{
 const raw=checkFixture.filter(x=>x.name==='fixed-metadata-only'||x.name==='conditional-query-owner-real-pg16'||x.name==='offline-safety');
 const runId=r=>Number(r.details_url.match(/\/runs\/(\d+)\//)[1]);
 const runs=[...new Set(raw.map(runId))].map((id,i)=>({...exactRows[0],id,head_sha:checkHead,path:'.github/workflows/combined-'+i+'.yml'}));
 const checks={requiredJobs:raw.map(j=>({runId:runId(j),name:j.name})),expectedTotal:raw.length,pages:checkPages(raw)};
 const input={head:checkHead,requiredPaths:runs.map(r=>r.path),pages:evidencePages(runs),checks};
 const good=reviewExactReleaseCi(input);
 assert.equal(good.metadataPassed,true);assert.equal(good.checkInventory.metadataPassed,true);
 assert.equal(good.independentReleaseReviewVerified,false);assert.equal(good.jobStepEvidenceVerified,false);assert.equal(good.productionDeploymentVerified,false);assert.equal(good.phase6PaidGo,false);
 assert.equal(reviewExactReleaseCi({...input,checks:{...checks,expectedTotal:raw.length+1}}).metadataPassed,false);
 assert.equal(reviewExactReleaseCi({...input,pages:evidencePages(runs.map((r,i)=>i===0?{...r,status:'in_progress',conclusion:null}:r))}).metadataPassed,false);
 const failed=raw.map((r,i)=>i===0?{...r,conclusion:'failure'}:r);
 assert.equal(reviewExactReleaseCi({...input,checks:{...checks,pages:checkPages(failed)}}).metadataPassed,false);
 for(const bad of [
  {...input,checks:{...checks,head:exactHead}},
  {...input,requiredPaths:[runs[0].path]},
  {...input,pages:evidencePages(runs.map((r,i)=>i===0?{...r,id:12345}:r))},
  {...input,checks:{...checks,pages:checkPages(raw.map((r,i)=>i===0?{...r,status:'in_progress',conclusion:null}:r))}},
 ])assert.throws(()=>reviewExactReleaseCi(bad),/HOLD_EXACT_RELEASE_CI_METADATA/);
});

test('T207 existing combined reviewer reads exact GitHub workflow and job inventories once each',()=>{
 const raw=checkFixture.filter(x=>x.name==='fixed-metadata-only'||x.name==='conditional-query-owner-real-pg16'||x.name==='offline-safety');
 const runId=r=>Number(r.details_url.match(/\/runs\/(\d+)\//)[1]);
 const runs=[...new Set(raw.map(runId))].map((id,i)=>({...exactRows[0],id,head_sha:checkHead,path:'.github/workflows/combined-'+i+'.yml'}));
 const scope={head:checkHead,requiredPaths:runs.map(r=>r.path),checks:{requiredJobs:raw.map(j=>({runId:runId(j),name:j.name})),expectedTotal:raw.length}};
 const endpoints=[],read=endpoint=>{endpoints.push(endpoint);return endpoint.includes('/actions/runs?')?evidencePages(runs):checkPages(raw);};
 const good=collectExactReleaseCi(scope,read);
 assert.deepEqual(endpoints,['repos/HKcode22/ReplitTranvr/actions/runs?head_sha='+checkHead+'&event=pull_request&per_page=100','repos/HKcode22/ReplitTranvr/commits/'+checkHead+'/check-runs?per_page=100']);
 assert.equal(good.completeObservedCiPassed,true);assert.equal(good.independentReleaseReviewVerified,false);assert.equal(good.githubMutations,0);assert.equal(good.phase6PaidGo,false);
 for(const bad of [{...scope,head:'other'},{...scope,pages:[]},{...scope,requiredPaths:[]},{...scope,checks:{...scope.checks,pages:[]}},{...scope,checks:{...scope.checks,requiredJobs:[]}}]){
  endpoints.length=0;assert.throws(()=>collectExactReleaseCi(bad,read),/HOLD_EXACT_RELEASE_READ_SCOPE/);assert.equal(endpoints.length,0);
 }
 const extra={...runs[0],id:123456,path:'.github/workflows/other.yml',conclusion:'failure'};
 const failed=collectExactReleaseCi(scope,p=>p.includes('/actions/runs?')?evidencePages([...runs,extra]):checkPages(raw));
 assert.equal(failed.metadataPassed,true);assert.equal(failed.completeObservedCiPassed,false);
 assert.throws(()=>collectExactReleaseCi(scope,p=>{if(p.includes('/actions/runs?'))throw Error('transport');return checkPages(raw);}),/transport/);
 assert.throws(()=>collectExactReleaseCi(scope,p=>p.includes('/actions/runs?')?evidencePages(runs):[]),/HOLD_EXACT_RELEASE_CHECK_METADATA/);
});
