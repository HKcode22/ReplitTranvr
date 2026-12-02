import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildProgressReport, renderProgressMarkdown, reviewExactReleaseCi} from '../scripts/v39_phase5b_progress_report_v39.mjs';
const matrix=JSON.parse(readFileSync(new URL('../data-collection/phase5b/closure-matrix.json',import.meta.url)));
const evidence={observedAtUtc:'2026-11-27T13:32:00Z',mainSha:'2b9cb404da863aede54d9069e440ff32bcf6d00e',sampleLimit:100,runs:[
 {id:1,lane:'SOURCE',headSha:'2b9cb404da863aede54d9069e440ff32bcf6d00e',status:'in_progress',conclusion:null},
 {id:2,lane:'SOURCE',headSha:'2b9cb404da863aede54d9069e440ff32bcf6d00e',status:'completed',conclusion:'success'},
 {id:3,lane:'CI',headSha:'c4408c621a84a2549355d935cca7333c5527d3c2',status:'completed',conclusion:'failure'}]};
test('preserves 23 scoped closures and every open family, with P0 first',()=>{
 const r=buildProgressReport(matrix,evidence);
 assert.deepEqual(r.counts,{total:matrix.failures.length,closed:23,notClosed:matrix.failures.length-23});
 assert.equal(r.openFailures.length,matrix.failures.length-23);
 assert.equal(r.openFailures.find(x=>x.id==='F048').classification,'PARTIAL_OR_OPEN');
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
 assert.equal(r.counts.closed,23);
 assert.equal(r.counts.notClosed,m.failures.length-23);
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
 assert.equal(r.counts.notClosed,matrix.failures.length-23);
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
