import test from 'node:test';
import assert from 'node:assert/strict';
import {auditPairedAdvisorNotice} from '../server/ml/paired-advisor-notice.mjs';
const h=n=>n.toString(16).padStart(64,'0');
const d='2026-12-20T18:00:00Z',start='2026-12-19T18:00:00Z';
const notice=t=>({state:'NOTICE',coverageReceiptSha256:h(10),firstUsefulNoticeUtc:t,noticeReceiptSha256:h(11)});
const no=()=>({state:'NO_NOTICE',coverageReceiptSha256:h(10),firstUsefulNoticeUtc:null,noticeReceiptSha256:null});
const unknown=()=>({state:'UNKNOWN',coverageReceiptSha256:null,firstUsefulNoticeUtc:null,noticeReceiptSha256:null});
const row=(i,y,a,b)=>({legSha256:h(i),scheduleSha256:h(20),scheduledDepartureUtc:d,windowStartUtc:start,windowEndUtc:d,outcome:y===null?{material60:null,finalizedAtUtc:null,receiptSha256:null}:{material60:y,finalizedAtUtc:'2026-12-21T00:00:00Z',receiptSha256:h(21)},travnr:a,incumbent:b});
const input=records=>({schema:'travnr-pilot-paired-advisor-notice-v1',scope:'UNVERIFIED_RESEARCH_ONLY',records});
test('paired notice advantage, missingness and label denominators conserve every leg',()=>{
 const a=notice('2026-12-20T12:00:00Z'),b=notice('2026-12-20T16:00:00Z');
 const r=auditPairedAdvisorNotice(input([row(1,1,a,b),row(2,1,b,a),row(3,1,a,no()),row(4,0,no(),no()),row(5,null,a,unknown()),row(6,0,no(),b),row(7,1,a,a)]));
 assert.equal(r.scheduledLegs,7);assert.equal(r.byOutcome.material.both,3);
 assert.equal(r.byOutcome.material.pairedNoticeAdvantageMinutes.meanMinutes,0);
 assert.equal(r.byOutcome.material.travnrEarlier,1);assert.equal(r.byOutcome.material.incumbentEarlier,1);assert.equal(r.byOutcome.material.tied,1);
 assert.equal(r.byOutcome.material.travnrOnly,1);assert.equal(r.byOutcome.nonmaterial.incumbentOnly,1);assert.equal(r.byOutcome.unknown.incomplete,1);
 assert.equal(r.noticeStateMatrix.NOTICE.UNKNOWN,1);assert.equal(r.customerReady,false);
 assert.equal(r.byOutcome.unknown.pairedNoticeAdvantageMinutes,null);
 assert.equal(JSON.stringify(r).includes(h(1)),false);
});
test('missing comparator receipt cannot masquerade as no notice',()=>{
 const r=row(1,1,no(),no());r.incumbent.coverageReceiptSha256=null;
 assert.throws(()=>auditPairedAdvisorNotice(input([r])),/REFUSED/);
});
test('reject duplicate legs, private fields, shortened windows, postdeparture notices and premature final outcomes',()=>{
 const a=()=>row(1,1,no(),no());
 const cases=[[a(),a()],[{...a(),pnr:'synthetic'}],[{...a(),windowStartUtc:'2026-12-20T12:00:00Z'}],[{...a(),travnr:notice('2026-12-20T18:01:00Z')}],[{...a(),outcome:{material60:1,finalizedAtUtc:'2026-12-20T17:00:00Z',receiptSha256:h(2)}}]];
 for(const records of cases)assert.throws(()=>auditPairedAdvisorNotice(input(records)),/REFUSED/);
});
test('reject impossible dates, unknown outcomes with receipts, and nonresearch scope',()=>{
 const a=row(1,null,no(),no());a.outcome.receiptSha256=h(2);
 assert.throws(()=>auditPairedAdvisorNotice(input([a])),/REFUSED/);
 const b=row(1,0,no(),no());b.scheduledDepartureUtc='2026-02-30T18:00:00Z';
 assert.throws(()=>auditPairedAdvisorNotice(input([b])),/REFUSED/);
 assert.throws(()=>auditPairedAdvisorNotice({...input([row(1,0,no(),no())]),scope:'LIVE'}),/REFUSED/);
});
