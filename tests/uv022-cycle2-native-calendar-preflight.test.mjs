import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {auditCycleTwoNativeCalendar} from '../scripts/uv022-cycle2-native-calendar-preflight.mjs';
const digest=b=>createHash('sha256').update(b).digest('hex'),iso=t=>new Date(t).toISOString(),h=x=>x.repeat(64);
const predecessor={manifestSha256:h('1'),calendarSha256:h('2'),releaseSha256:h('3'),rightsSha256:h('4'),lastServiceEndUtc:'2026-12-27T04:00:00.000Z',activeAuthorityUntilUtc:'2026-12-28T04:00:00.000Z'};
const successorTrust={manifestSha256:h('5'),calendarSha256:h('6'),releaseSha256:h('7'),rightsSha256:h('8'),reviewedCodeSha:'a'.repeat(40)};
function fixture(mutator=()=>{},policyMutator=()=>{}){
 const first=Date.parse('2027-01-02T00:00:00.000Z'),dayPlans=[];
 for(let i=0;i<31;i++){
  const day=i+1,start=first+i*86400000,templates=[];
  for(let j=0;j<12;j++)templates.push({runDayIndex:day,queryKey:`p6.d${day}.T-24h.${j}`,horizon:['T-24h','T-6h','T-90m'][j%3],scheduledRequestUtc:iso(start-25*3600000+j*1000),earliestPlannedCutoffUtc:iso(start-24*3600000+j*1000),serviceWindowStartUtc:iso(start),serviceWindowEndUtc:iso(start+4*3600000),maxAttempts:1,apiUnitsPerAttempt:2,budgetDayUtc:iso(start).slice(0,10),physicalChargeDayUtc:iso(start-25*3600000+j*1000).slice(0,10),maxResponseAndPersistSeconds:180});
  const p={schema:'v39.phase6.reviewed-future-day-source-plan.v1',runDayIndex:day,expectedServiceStartUtc:iso(start),templates};mutator(p,i);dayPlans.push(Buffer.from(JSON.stringify(p)));
 }
 const p={schema:'v39.phase6.delegated-daily-source-review-policy.v1',delegatedDailyPacketProductionApproved:true,approvedCodeSha:successorTrust.reviewedCodeSha,manifestSha256:successorTrust.manifestSha256,calendarSha256:successorTrust.calendarSha256,releaseSha256:successorTrust.releaseSha256,rightsSha256:successorTrust.rightsSha256,validFromUtc:'2026-12-28T04:00:00.000Z',validUntilUtc:'2027-02-03T00:00:00.000Z',dayPlanSha256s:dayPlans.map((b,i)=>({runDayIndex:i+1,sha256:digest(b)}))};policyMutator(p);const policyBytes=Buffer.from(JSON.stringify(p));
 return {predecessor:{...predecessor},successorTrust:{...successorTrust},calendar:{policyBytes,policySha256:digest(policyBytes),dayPlans}};
}
test('native day bytes and chronology pass but never grant authority',()=>{const r=auditCycleTwoNativeCalendar(fixture());assert.equal(r.templates,372);assert.deepEqual(r.splits,{train:20,validation:5,test:6});assert.equal(r.paidGo,false);assert.equal(r.databaseWrites,0)});
test('C1 manifest or calendar cannot be silently reused',()=>{for(const k of ['manifestSha256','calendarSha256']){const x=fixture();x.successorTrust[k]=x.predecessor[k];assert.throws(()=>auditCycleTwoNativeCalendar(x),/REUSED_C1_NAMESPACE/)}});
test('C2 active authority cannot overlap C1 tail',()=>assert.throws(()=>auditCycleTwoNativeCalendar(fixture(()=>{},p=>p.validFromUtc='2026-12-27T04:00:00.000Z')), /AUTHORITY_OVERLAP/));
test('future service date alone cannot justify an earlier acquisition',()=>assert.throws(()=>auditCycleTwoNativeCalendar(fixture((p,i)=>{if(i===0)p.templates[0].scheduledRequestUtc='2026-12-27T03:00:00.000Z';p.templates[0].physicalChargeDayUtc='2026-12-27'})),/REQUEST_OUTSIDE_SUCCESSOR_AUTHORITY/));
test('changed raw bytes cannot be accepted under old policy digest',()=>{const x=fixture();x.calendar.dayPlans[0]=Buffer.concat([x.calendar.dayPlans[0],Buffer.from(' ')]);assert.throws(()=>auditCycleTwoNativeCalendar(x),/DAY_DIGEST/)});
test('overlapping parent windows fail even with matching bytes',()=>assert.throws(()=>auditCycleTwoNativeCalendar(fixture((p,i)=>{if(i===1){p.expectedServiceStartUtc='2027-01-02T00:00:00.000Z';for(const t of p.templates){t.serviceWindowStartUtc=p.expectedServiceStartUtc;t.serviceWindowEndUtc='2027-01-02T04:00:00.000Z';t.scheduledRequestUtc='2026-12-31T23:00:00.000Z';t.earliestPlannedCutoffUtc='2027-01-01T00:00:00.000Z';t.budgetDayUtc='2027-01-02';t.physicalChargeDayUtc='2026-12-31'}}})),/PARENT_WINDOW_OVERLAP/));
test('rights or code scope drift and missing day refused',()=>{const x=fixture();x.successorTrust.rightsSha256=h('9');assert.throws(()=>auditCycleTwoNativeCalendar(x),/POLICY_SCOPE/);const y=fixture();y.calendar.dayPlans.pop();assert.throws(()=>auditCycleTwoNativeCalendar(y),/DAY_COUNT/)});

test('source budget preview counts physical UTC charge dates separately from service days, not spend approval',()=>{const r=auditCycleTwoNativeCalendar(fixture()).sourceBudgetPreview;assert.equal(r.totalSourceUnits,744);assert.equal(r.physicalUtcChargeUnits['2026-12-31'],24);assert.equal(r.serviceDayUnits['2027-01-02'],24);assert.equal(r.approved,false);assert.equal(r.includesOtherRestCategories,false);assert.equal(Object.values(r.physicalUtcChargeUnits).reduce((a,b)=>a+b,0),744)});
test('incorrect physical UTC charge day or service parent charge day is refused even with matching plan digest',()=>{for(const k of ['physicalChargeDayUtc','budgetDayUtc'])assert.throws(()=>auditCycleTwoNativeCalendar(fixture((p,i)=>{if(i===0)p.templates[0][k]='2027-02-01'})),/UTC_CHARGE_DAY/)});
test('multiple attempts and impossible persistence margin rejected',()=>{for(const [k,v] of [['maxAttempts',2],['maxResponseAndPersistSeconds',3600],['maxResponseAndPersistSeconds',0]])assert.throws(()=>auditCycleTwoNativeCalendar(fixture((p,i)=>{if(i===0)p.templates[0][k]=v})),/ONE_USE_OR_CUTOFF_MARGIN/)});

test('successor cannot silently omit T6/T90 on any parent day; original design count is separate from authority',()=>{const r=auditCycleTwoNativeCalendar(fixture());assert.deepEqual(r.horizonCounts,{'T-24h':124,'T-6h':124,'T-90m':124});assert.equal(r.originalDesignCountMatches,false);assert.throws(()=>auditCycleTwoNativeCalendar(fixture((p,i)=>{if(i===3)for(const t of p.templates)t.horizon='T-24h'})),/MISSING_HORIZON/)});
