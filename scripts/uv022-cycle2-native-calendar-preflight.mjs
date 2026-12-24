// Read-only successor calendar preflight using the existing native Phase 6
// delegated daily policy/day-plan contract. The caller must supply authentic
// independently pinned predecessor and successor trust. This module never
// signs, activates, writes, dispatches, or approves a successor manifest.
import {createHash} from 'node:crypto';
const sha=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const sha40=x=>typeof x==='string'&&/^[0-9a-f]{40}$/.test(x);
const digest=b=>createHash('sha256').update(b).digest('hex');
const need=(ok,tag)=>{if(!ok)throw Error('UV022_C2_NATIVE_'+tag)};
const utc=x=>{need(typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString()===x,'CLOCK');return Date.parse(x)};
const scopeKeys=['manifestSha256','calendarSha256','releaseSha256','rightsSha256'];
const horizons=new Set(['T-24h','T-6h','T-90m']);
const bytes=(x,max)=>{need(Buffer.isBuffer(x)&&x.length>=100&&x.length<=max,'BYTES');return Buffer.from(x)};
export function auditCycleTwoNativeCalendar({calendar,predecessor,successorTrust}){
 need(predecessor&&successorTrust&&scopeKeys.every(k=>sha(predecessor[k])&&sha(successorTrust[k]))&&sha40(successorTrust.reviewedCodeSha),'SCOPE');
 need(predecessor.manifestSha256!==successorTrust.manifestSha256&&predecessor.calendarSha256!==successorTrust.calendarSha256,'REUSED_C1_NAMESPACE');
 const prevEnd=utc(predecessor.lastServiceEndUtc),prevAuthorityEnd=utc(predecessor.activeAuthorityUntilUtc);
 need(prevAuthorityEnd>=prevEnd,'PREDECESSOR_BOUNDARY');
 const policyBytes=bytes(calendar?.policyBytes,35000);
 need(sha(calendar.policySha256)&&digest(policyBytes)===calendar.policySha256,'POLICY_DIGEST');
 const policy=JSON.parse(policyBytes.toString('utf8'));
 need(policy.schema==='v39.phase6.delegated-daily-source-review-policy.v1'&&policy.delegatedDailyPacketProductionApproved===true&&policy.approvedCodeSha===successorTrust.reviewedCodeSha&&scopeKeys.every(k=>policy[k]===successorTrust[k]),'POLICY_SCOPE');
 const validFrom=utc(policy.validFromUtc),validUntil=utc(policy.validUntilUtc);
 need(validFrom>=prevAuthorityEnd&&validUntil>validFrom,'AUTHORITY_OVERLAP');
 need(Array.isArray(policy.dayPlanSha256s)&&policy.dayPlanSha256s.length===31&&new Set(policy.dayPlanSha256s.map(x=>x?.sha256)).size===31&&Array.isArray(calendar.dayPlans)&&calendar.dayPlans.length===31,'DAY_COUNT');
 let priorEnd=prevEnd,firstRequest=Infinity,lastService=0,templates=0,totalSourceUnits=0;
 const physicalUnits=new Map(),serviceUnits=new Map(),horizonCounts=Object.fromEntries([...horizons].map(h=>[h,0]));
 const add=(map,key,n)=>{const next=(map.get(key)??0)+n;need(Number.isSafeInteger(next),'BUDGET_OVERFLOW');map.set(key,next)};
 for(let i=0;i<31;i++){
  const d=policy.dayPlanSha256s[i],day=i+1;
  need(d?.runDayIndex===day&&sha(d.sha256),'DAY_PIN');
  const slot=Object.getOwnPropertyDescriptor(calendar.dayPlans,String(i));
  need(slot?.enumerable&&Object.hasOwn(slot,'value'),'DAY_SLOT');
  const raw=bytes(slot.value,500000);
  need(digest(raw)===d.sha256,'DAY_DIGEST');
  const plan=JSON.parse(raw.toString('utf8'));
  need(plan.schema==='v39.phase6.reviewed-future-day-source-plan.v1'&&plan.runDayIndex===day&&Array.isArray(plan.templates)&&plan.templates.length>=12&&plan.templates.length<=384,'DAY_SCOPE');
  const expected=utc(plan.expectedServiceStartUtc),keys=new Set();
  let minStart=Infinity,maxEnd=0;const dayHorizons=new Set();
  for(const t of plan.templates){
   need(t?.runDayIndex===day&&typeof t.queryKey==='string'&&t.queryKey.startsWith('p6.d'+day+'.')&&!keys.has(t.queryKey)&&horizons.has(t.horizon)&&Number.isSafeInteger(t.maxAttempts)&&t.maxAttempts>=1&&Number.isSafeInteger(t.apiUnitsPerAttempt)&&t.apiUnitsPerAttempt>=1,'TEMPLATE_SCOPE');
   keys.add(t.queryKey);dayHorizons.add(t.horizon);horizonCounts[t.horizon]++;
   const request=utc(t.scheduledRequestUtc),cutoff=utc(t.earliestPlannedCutoffUtc),start=utc(t.serviceWindowStartUtc),end=utc(t.serviceWindowEndUtc);
   need(start<end&&request<cutoff&&cutoff<end,'TEMPLATE_GEOMETRY');
   // Match the existing native billing and one-original request contract.
   // Service parent day is not necessarily the actual UTC charge day.
   need(t.budgetDayUtc===plan.expectedServiceStartUtc.slice(0,10)&&t.physicalChargeDayUtc===t.scheduledRequestUtc.slice(0,10),'UTC_CHARGE_DAY');
   need(t.maxAttempts===1&&Number.isSafeInteger(t.maxResponseAndPersistSeconds)&&t.maxResponseAndPersistSeconds>0&&t.maxResponseAndPersistSeconds<=3600&&(cutoff-request)>t.maxResponseAndPersistSeconds*1000,'ONE_USE_OR_CUTOFF_MARGIN');
   const units=t.apiUnitsPerAttempt;
   add(physicalUnits,t.physicalChargeDayUtc,units);add(serviceUnits,t.budgetDayUtc,units);
   totalSourceUnits+=units;need(Number.isSafeInteger(totalSourceUnits),'BUDGET_OVERFLOW');
   // The actual acquisition lead, not just the future service date, must be
   // inside the new authority interval and cannot overlap C1's authority.
   need(request>=validFrom&&end<=validUntil,'REQUEST_OUTSIDE_SUCCESSOR_AUTHORITY');
   minStart=Math.min(minStart,start);maxEnd=Math.max(maxEnd,end);firstRequest=Math.min(firstRequest,request);
  }
  need(dayHorizons.size===horizons.size,'MISSING_HORIZON');
  need(minStart===expected&&minStart>=priorEnd,'PARENT_WINDOW_OVERLAP');
  priorEnd=maxEnd;lastService=maxEnd;templates+=plan.templates.length;
 }
 const aggregate=map=>Object.freeze(Object.fromEntries([...map].sort(([a],[b])=>a.localeCompare(b))));
 return Object.freeze({status:'CYCLE2_NATIVE_BYTES_AND_BOUNDARIES_MATCH_NOT_COMMISSIONED',parentDays:31,splits:Object.freeze({train:20,validation:5,test:6}),templates,horizonCounts:Object.freeze(horizonCounts),originalDesignCountMatches:templates===6144&&Object.values(horizonCounts).every(n=>n===2048),sourceBudgetPreview:Object.freeze({totalSourceUnits,physicalUtcChargeUnits:aggregate(physicalUnits),serviceDayUnits:aggregate(serviceUnits),approved:false,includesOtherRestCategories:false}),firstRequestUtc:new Date(firstRequest).toISOString(),lastServiceEndUtc:new Date(lastService).toISOString(),providerCalls:0,databaseWrites:0,paidGo:false});
}
