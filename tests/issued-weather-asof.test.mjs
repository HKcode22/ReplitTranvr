import test from 'node:test';
import assert from 'node:assert/strict';
import {auditArchivedTafAtHorizon,TAF_HORIZONS} from '../server/ml/issued-weather-asof.mjs';
const flight={scheduledDepartureUtc:'2026-04-01T23:00:00Z',originIcao:'KSTL'};
const taf=(issue,sha='a'.repeat(64),from='2026-04-01T00:00:00Z',to='2026-04-02T12:00:00Z')=>({
 station:'KSTL',issuedAtUtc:issue,validFromUtc:from,validToUtc:to,sha256:sha,
 source:'IEM_ARCHIVED_TAF_ISSUE_TIME_UNVERIFIED_RECEIPT'});
const early=taf('2026-03-31T18:00:00Z'),mid=taf('2026-04-01T15:00:00Z','b'.repeat(64)),
 late=taf('2026-04-01T20:00:00Z','c'.repeat(64)),after=taf('2026-04-02T00:00:00Z','d'.repeat(64));
test('different prediction cutoffs select only issued historical candidate, never later or false receipt',()=>{
 const selected=TAF_HORIZONS.map(h=>auditArchivedTafAtHorizon(flight,[early,mid,late,after],{horizonMinutes:h}));
 assert.deepEqual(selected.map(x=>x.selectedSha256),['a','b','c','c'].map(x=>x.repeat(64)));
 assert.ok(selected.every(x=>x.status==='ISSUE_TIME_PROXY_ONLY'&&x.sourceReceiptProven===false&&x.customerReady===false&&x.asOfHorizonQualified===false));
});
test('abstains on latest conflicting or not-departure-valid TAF without rescuing old forecast',()=>{
 const amb=auditArchivedTafAtHorizon(flight,[early,mid,taf(mid.issuedAtUtc,'e'.repeat(64))],{horizonMinutes:360});
 assert.equal(amb.status,'AMBIGUOUS_LATEST_TAF_ISSUANCE');
 const expired=taf(mid.issuedAtUtc,'f'.repeat(64),'2026-04-01T01:00:00Z','2026-04-01T20:00:00Z');
 const invalid=auditArchivedTafAtHorizon(flight,[early,expired],{horizonMinutes:360});
 assert.equal(invalid.status,'LATEST_TAF_NOT_VALID_AT_DEPARTURE');
 assert.equal(invalid.selectedSha256,null);
});
test('refuses invented receipt, unknown field, bad source clock and impossible validity',()=>{
 const score=rows=>auditArchivedTafAtHorizon(flight,rows,{horizonMinutes:120});
 assert.throws(()=>score([{...early,receiptAtUtc:'2026-04-01T01:00:00Z'}]),/exact permitted/);
 assert.throws(()=>score([{...early,source:'RECEIPT_PROVEN'}]),/Unknown TAF/);
 assert.throws(()=>score([taf('2026-02-30T00:00:00Z')]),/Invalid UTC/);
 assert.throws(()=>score([taf('2026-04-31T00:00:00Z')]),/Invalid UTC/);
 assert.throws(()=>score([taf('2026-04-01T15:00:00Z','a'.repeat(64),'2026-04-02T02:00:00Z','2026-04-01T01:00:00Z')]),/Impossible TAF/);
 assert.throws(()=>auditArchivedTafAtHorizon({...flight,PNR:'X'},[],{horizonMinutes:90}),/exact permitted/);
 assert.throws(()=>auditArchivedTafAtHorizon(flight,[],{horizonMinutes:105}),/research scope/);
});
