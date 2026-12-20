import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {auditCombinedV2HistoricalGrade,auditCurrentRepository}
  from '../scripts/audit-pilot-combined-v2.mjs';
import {researchNetworkPressure} from '../server/ml/combined/research-pressure.mjs';
const target={operatingLegKey:'AA100-OPERATED-2026-12-21',carrier:'AA',
 origin:'ORD',dest:'SFO',scheduledDepartureUtc:'2026-12-21T02:00:00Z'};
const receipt=(key,status,at,extra={})=>({
 operatingLegKey:key,carrier:'AA',origin:'ORD',dest:'LAX',status,
 observedAtUtc:at,publishedAtUtc:at,receivedAtUtc:at,durableAtUtc:at,
 sourceType:'OPERATOR_EVENT_RESEARCH_SHAPE',rightsScope:'RESEARCH_ONLY',...extra
});
test('audits teammate DOT research comparison without promoting to independent material or live T90',()=>{
 const result=auditCurrentRepository();
 assert.equal(result.status,'HISTORICAL_DOT_ONLY_COMPARISON_AUDITED_NOT_CUSTOMER_RELEASE');
 assert.equal(result.observedMetrics.length,12);
 assert.equal(result.customerReady,false);
 assert.equal(result.globalUntouchedHoldoutNotEstablished,true);
 assert.equal(result.includesGenuineTMinus90Model,false);
 assert.equal(result.ungradedHeads.length,2);
 assert.ok(result.observedMetrics.every(x=>x.flights>=590000&&x.v2Auc>x.v1Auc));
});
test('refuses fabricated grade metrics and altered targets',()=>{
 const result=auditCurrentRepository();
 assert.equal(result.observedMetrics[0].hours,2);
 const manifest=JSON.parse(readFileSync(new URL('../models/combined/v2/manifest.json',import.meta.url)));
 const grade=JSON.parse(readFileSync(new URL('../research/model-showdown/round2/results/sealed-apr-jun-2026/grade.json',import.meta.url)));
 grade.apr_2h_all.v2.brier=-1;
 assert.throws(()=>auditCombinedV2HistoricalGrade(grade,manifest),/Invalid exact-row score/);
});
test('precutoff rolling carrier and airport context excludes future and own-flight outcomes',()=>{
 const r=[
 receipt('AA200','CANCELLED','2026-12-20T22:00:00Z'),
 receipt('AA300','DEPARTURE_DELAY_GE_60','2026-12-20T23:05:00Z'),
 receipt('AA400','DEPARTED_LT_60','2026-12-20T20:00:00Z'),
 receipt('AA500','CANCELLED','2026-12-20T23:55:00Z',{receivedAtUtc:'2026-12-21T00:02:00Z',durableAtUtc:'2026-12-21T00:04:00Z'}),
 receipt(target.operatingLegKey,'CANCELLED','2026-12-20T22:30:00Z')
 ];
 const x=researchNetworkPressure(target,r,{horizonMinutes:120,windowMinutes:180});
 assert.equal(x.byCarrier.known,2);
 assert.equal(x.byCarrier.cancelled,1);
 assert.equal(x.byOrigin.delayed60,1);
 assert.equal(x.lateReceiptsExcluded,1);
 assert.equal(x.staleEventReceiptsExcluded,1);
 assert.equal(x.selfLegReceiptsExcluded,1);
 assert.equal(x.customerReady,false);
 assert.equal(x.livePredictionQualified,false);
});
test('unknown outcomes never become on-time labels and same-time conflicts refuse',()=>{
 const u=receipt('AA200','OUTCOME_UNKNOWN','2026-12-20T23:00:00Z');
 const x=researchNetworkPressure(target,[u],{horizonMinutes:120});
 assert.equal(x.byOrigin.known,0);
 assert.equal(x.byOrigin.unknown,1);
 assert.equal(x.unknownEventsNotNegatives,1);
 assert.throws(()=>researchNetworkPressure(target,[u,{...u,status:'CANCELLED'}],{horizonMinutes:120}),/Conflicting/);
});
test('invalid source chronology, future epochs and PII fields fail closed',()=>{
 const u=receipt('AA200','CANCELLED','2026-12-20T23:00:00Z');
 assert.throws(()=>researchNetworkPressure(target,[{...u,durableAtUtc:'2026-12-20T22:00:00Z'}],{horizonMinutes:120}),/chronology/);
 assert.throws(()=>researchNetworkPressure(target,[{...u,PNR:'SECRET'}],{horizonMinutes:120}),/allowlisted/);
 assert.throws(()=>researchNetworkPressure(target,[{...u,observedAtUtc:'2026-02-30T20:00:00Z'}],{horizonMinutes:120}),/Nonexistent/);
 assert.throws(()=>researchNetworkPressure(target,[],{horizonMinutes:105}),/scope/);
});
