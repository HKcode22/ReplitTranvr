// Fail-closed independent readback of actual historical weather-model research reports.
// Does NOT authorize promotion, provider receipts, or a future-valid model.
const need=(ok,why)=>{if(!ok)throw Error('PILOT_RESEARCH_REPORT_REFUSED: '+why)};
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const near=(a,b,eps=1e-7)=>finite(a)&&finite(b)&&Math.abs(a-b)<=eps;
const hex=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
export function checkHistoricalMetric(m,n,e,name){
 need(m?.rows===n&&m?.positives===e&&Number.isInteger(n)&&n>=100&&Number.isInteger(e)&&e>0&&e<n,name+' matched rows/events');
 need(near(m.prevalence,e/n),name+' event prevalence');
 for(const k of ['brier','logLoss','rocAuc','averagePrecision','ece'])need(finite(m[k]),name+' '+k);
 need(m.brier>=0&&m.brier<=1&&m.logLoss>=0&&m.rocAuc>=0&&m.rocAuc<=1&&
  m.averagePrecision>=0&&m.averagePrecision<=1&&m.ece>=0&&m.ece<=1,name+' bounds');
 need(Array.isArray(m.reliabilityBins)&&m.reliabilityBins.length>0&&m.reliabilityBins.length<=20,name+' missing bins');
 let observed=0,count=0;
 for(const bin of m.reliabilityBins){
  need(Number.isInteger(bin.rows)&&bin.rows>0&&finite(bin.predicted)&&bin.predicted>=0&&bin.predicted<=1&&
   finite(bin.observed)&&bin.observed>=0&&bin.observed<=1,name+' invalid calibration bin');
  count+=bin.rows;observed+=bin.rows*bin.observed;
 }
 need(count===n&&near(observed/n,e/n,2e-7),name+' calibration bins inconsistent');
 return {rows:n,events:e,brier:m.brier,rocAuc:m.rocAuc,
  averagePrecision:m.averagePrecision,logLoss:m.logLoss,ece:m.ece};
}
function paired(a,control,candidate,m){
 need(a?.status==='PAIRED_DEVELOPMENT_DAY_BOOTSTRAP_DESCRIPTIVE'&&a.noPromotion===true&&
  a.notProspective===true&&Number.isInteger(a.dateBlocks)&&a.dateBlocks>=7&&
  Number.isInteger(a.replicates)&&a.replicates>=100&&Array.isArray(a.interval95)&&
  a.interval95.length===2&&a.interval95.every(finite)&&a.interval95[0]<=a.interval95[1],
  'invalid paired-day uncertainty');
 const delta=m[candidate].brier-m[control].brier;
 need(near(a.catboostMinusNodeBrierPoint,delta,2e-8),'paired Brier difference contradicts metrics');
 return {control,candidate,brierDelta:delta,interval95:a.interval95,
  excludesZero:a.interval95[1]<0||a.interval95[0]>0,independentTest:false};
}
function reviewAudit(review,n,e,names){
 need(review?.status==='RETROSPECTIVE_MATERIAL_EVENT_PROXY_NOT_ADVISOR_UTILITY'&&
  review.same_population===true&&Number.isInteger(review.days)&&review.days>=7,'review scope not comparable');
 const output={};
 for(const rate of ['0.05','0.1','0.2']){
  const a=review.rates?.[rate];
  need(a&&a.eligible_rows===n&&a.material_outcomes===e&&
   Number.isInteger(a.reviews)&&a.reviews>0&&a.reviews<=n&&
   Object.keys(a.rankers||{}).sort().join(',')===[...names].sort().join(','),
   'review budget '+rate+' inconsistent population or candidates');
  const rankers={};
  for(const name of names){
   const x=a.rankers[name];
   need(x&&Number.isInteger(x.captured)&&x.captured>=0&&
    x.captured<=Math.min(e,a.reviews)&&x.false_reviews===a.reviews-x.captured&&
    x.missed===e-x.captured&&near(x.precision,x.captured/a.reviews)&&
    near(x.recall,x.captured/e),'review budget '+rate+' '+name+' inconsistent accounting');
   rankers[name]={captured:x.captured,precision:x.precision,recall:x.recall};
  }
  output[rate]={reviews:a.reviews,events:e,rankers};
 }
 return output;
}
function monthAudit(byMonth,cohort,n,e,names,overall){
 need(byMonth&&typeof byMonth==='object'&&!Array.isArray(byMonth),'monthly evidence missing');
 const months=Object.keys(byMonth).sort();
 const expected=cohort.variant==='seasonal_trends'?['2026-04','2026-05','2026-06']:['2026-04'];
 need(months.join(',')===expected.join(','),'wrong or missing development month');
 let rowsTotal=0,eventsTotal=0;
 const sums=Object.fromEntries(names.map(k=>[k,{brier:0,logLoss:0}]));
 const output={};
 for(const month of months){
  const record=byMonth[month]||{};
  need(Object.keys(record).sort().join(',')===[...names].sort().join(','),'month candidate keys disagree');
  const rows=record.constant?.rows,events=record.constant?.positives;
  need(Number.isInteger(rows)&&Number.isInteger(events),'month denominator missing');
  rowsTotal+=rows;eventsTotal+=events;
  const metrics={};
  for(const name of names){
   metrics[name]=checkHistoricalMetric(record[name],rows,events,month+' '+name);
   sums[name].brier+=rows*metrics[name].brier;
   sums[name].logLoss+=rows*metrics[name].logLoss;
  }
  output[month]={rows,events,weatherMinusStaticBrier:metrics.weather_proxy.brier-metrics.static.brier,
   weatherAuc:metrics.weather_proxy.rocAuc,staticAuc:metrics.static.rocAuc};
 }
 need(rowsTotal===n&&eventsTotal===e,'monthly totals differ from aggregate');
 for(const name of names)need(near(sums[name].brier/n,overall[name].brier,2e-8)&&
  near(sums[name].logLoss/n,overall[name].logLoss,2e-8),name+' weighted monthly loss mismatch');
 return {byMonth:output,weatherLowerBrierInEachMonth:Object.values(output).every(x=>x.weatherMinusStaticBrier<0),
  independentHoldout:false};
}

export function auditWeatherResearchReport(r){
 need(r?.status==='HISTORICAL_PRE_CUTOFF_OBSERVATION_PROXY_ONLY','unexpected report kind');
 for(const k of ['receiptVerified','holdoutEvaluated','customerReady','promotionAllowed'])
  need(r[k]===false,'unsupported authority '+k);
 need(r.cohort?.holdoutExported===false&&r.cohort?.receiptVerified===false&&
  typeof r.cohort.codeSha==='string'&&/^[0-9a-f]{40}$/.test(r.cohort.codeSha),
  'unbound or unprotected research cohort');
 need(Array.isArray(r.source)&&r.source.length>0&&r.source.length<=100&&
  r.source.every(x=>hex(x.sha256)&&Number.isInteger(x.bytes)&&x.bytes>0),
  'weather original fingerprints missing');
 const n=r.knownRows?.comparison,names=Object.keys(r.comparison||{});
 need(Number.isInteger(n)&&n>=100&&names.length>=3&&names.length<=6&&
  ['static','weather_proxy','constant'].every(x=>names.includes(x)),'missing matched candidates');
 const e=r.comparison.constant.metrics?.positives,m={};
 for(const name of names){
  const x=r.comparison[name];
  if(name!=='constant')need(hex(x.modelSha256)&&Array.isArray(x.columns)&&x.columns.length>=9&&
   finite(x.fitSeconds)&&x.fitSeconds>=0,name+' missing model SHA/features/time');
  m[name]=checkHistoricalMetric(x.metrics,n,e,name);
 }
 const comparisons={weatherVsStatic:paired(r.pairedWeatherMinusStatic,'static','weather_proxy',m)};
 if(names.includes('weather_trends'))
  comparisons.trendsVsLatest=paired(r.pairedTrendsMinusLatest,'weather_proxy','weather_trends',m);
 if(names.includes('weather_trends_pressure')){
  need(names.includes('weather_trends'),'pressure comparison missing trend control');
  comparisons.pressureVsTrends=paired(r.pairedPressureMinusTrends,'weather_trends','weather_trends_pressure',m);
 }
 const reviews=reviewAudit(r.dailyReview,n,e,names);
 const monthStability=monthAudit(r.byComparisonMonth,r.cohort,n,e,names,m);
 return {schema:'travnr-pilot-independent-research-readback-v1',
  status:'HISTORICAL_RESEARCH_VERIFIED_NO_CUSTOMER_RELEASE',
  sourceCodeSha:r.cohort.codeSha,developmentRows:n,events:e,candidates:m,
  comparisons,workload:reviews,monthStability,
  beatsOwnTrainConstant: names.filter(x=>x!=='constant'&&
   m[x].brier<m.constant.brier&&m[x].averagePrecision>m.constant.averagePrecision),
  independentProspectiveTest:false,providerReceiptQualified:false,
  customerReady:false,productionReadiness:false,automaticPromotionAllowed:false,
  cautions:['Archived observation time does not prove original source receipt',
   'BTS final schedules may have been revised after an actual issue time',
   'Exposed three-airport retrospective development cannot establish future skill',
   'Daily review quota is not verified TravelPlex advisor utility']};
}
