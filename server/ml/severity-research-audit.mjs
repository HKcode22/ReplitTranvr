// Independent research verification. This is never live model admission.
const need=(x,m)=>{if(!x)throw Error('SEVERITY_AUDIT_REFUSED: '+m)};
const fin=x=>typeof x==='number'&&Number.isFinite(x);
const near=(a,b)=>fin(a)&&fin(b)&&Math.abs(a-b)<=1e-6;
const hash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const months=['2025-01','2025-04','2025-07','2025-10','2026-01','2026-02','2026-03','2026-04','2026-05','2026-06'];
function point(p,n){
 need(p?.rows===n&&fin(p.maeMinutes)&&fin(p.rmseMinutes)&&fin(p.meanSignedErrorMinutes),'point metric');
 need(p.maeMinutes>=0&&p.rmseMinutes+1e-8>=p.maeMinutes&&Math.abs(p.meanSignedErrorMinutes)<=p.maeMinutes+1e-8,'impossible mean error');
 return p;
}
function quant(q,n){
 need(q&&Number.isInteger(q.rawCrossingRows)&&q.rawCrossingRows>=0&&q.rawCrossingRows<=n&&
  fin(q.calibrationOnlyOffsetMinutes)&&q.calibrationOnlyOffsetMinutes>=0,'quantile crossing/calibration');
 const med=point(q.medianPoint,n);
 for(const k of ['0.1','0.5','0.9'])need(fin(q.pinball?.[k])&&q.pinball[k]>=0&&fin(q.cumulativeCoverage?.[k])&&
  q.cumulativeCoverage[k]>=0&&q.cumulativeCoverage[k]<=1,'pinball/CDF');
 need(near(med.maeMinutes,2*q.pinball['0.5']),'median/pinball mismatch');
 need(q.cumulativeCoverage['0.1']<=q.cumulativeCoverage['0.5']+1e-10&&
  q.cumulativeCoverage['0.5']<=q.cumulativeCoverage['0.9']+1e-10,'CDF ordering');
 const a=q.uncalibratedInterval,b=q.calibratedInterval;
 need(a?.rows===n&&b?.rows===n&&fin(a.coverage)&&fin(b.coverage)&&
  a.coverage>=0&&b.coverage<=1&&b.coverage+1e-10>=a.coverage&&
  fin(a.meanWidthMinutes)&&a.meanWidthMinutes>=0&&
  near(b.meanWidthMinutes,a.meanWidthMinutes+2*q.calibrationOnlyOffsetMinutes),
  'interval width/coverage');
 return {medianMAE:med.maeMinutes,crossingRows:q.rawCrossingRows,
  calibratedCoverage80:b.coverage,meanIntervalWidthMinutes:b.meanWidthMinutes};
}
export function auditSeverityResearch(r){
 need(r?.status==='RETROSPECTIVE_CONDITIONAL_DELAY_RESEARCH_ONLY'&&
  ['holdoutEvaluated','customerReady','promotionAllowed','asOfQualified'].every(k=>r[k]===false),
  'release authority');
 const c=r.cohort;
 need(c?.status==='RETROSPECTIVE_SEVERITY_RESEARCH_ONLY'&&
  c.codeSha==='2e37e13ca61661106569b6d975505df3c2740b78'&&
  c.holdoutExported===false&&c.receiptVerified===false&&hash(c.exportSha256)&&
  c.months?.join(',')===months.join(',')&&c.sources?.length===10&&
  c.sources.every((s,i)=>s.month===months[i]&&hash(s.sha256)&&
   Number.isInteger(s.airportRows)&&s.airportRows>=0),'source scope/hash');
 const counts=r.knownOperatedRows,excluded=r.excludedRows;
 need(['train','calibration','comparison'].every(s=>Number.isInteger(counts?.[s])&&counts[s]>=100&&
  Number.isInteger(excluded?.[s])&&excluded[s]>=0&&counts[s]+excluded[s]===c.parts?.[s]),
  'known-operated denominators');
 need(c.sources.reduce((sum,s)=>sum+s.airportRows,0)===
  ['train','calibration','comparison'].reduce((sum,s)=>sum+c.parts[s],0),'source row sum');
 need(r.weatherSources?.length===30&&r.weatherSources.every(s=>hash(s.sha256)&&
  Number.isInteger(s.bytes)&&s.bytes>0&&months.includes(s.month)&&
  ['STL','ORD','ATL'].includes(s.station)),'weather metadata');
 const n=counts.comparison;
 need(Object.keys(r.variants||{}).sort().join(',')==='static,weather','candidate set');
 const p={constant:point(r.trainOnlyBaseline?.meanPoint,n)},q={constant:quant(r.trainOnlyBaseline?.quantile,n)};
 const cbms={};
 for(const name of ['static','weather']){
  const v=r.variants[name];
  need(Array.isArray(v.columns)&&v.columns.length>=10&&
   Object.keys(v.artifacts||{}).sort().join(',')==='mean,q10,q50,q90','model feature/head set');
  p[name]=point(v.meanPoint,n);q[name]=quant(v.quantile,n);cbms[name]={};
  for(const role of ['mean','q10','q50','q90']){
   const f=v.artifacts[role];
   need(f?.file===name+'-'+role+'.cbm'&&hash(f.sha256)&&fin(f.fitSeconds)&&
    f.fitSeconds>=0&&f.readbackVerified===true,'model file '+name+'/'+role);
   cbms[name][role]=f.sha256;
  }
 }
 const pair=r.pairedWeatherMinusStaticMeanRMSE,constant=r.pairedWeatherMinusConstantMeanRMSE;
 need(pair?.descriptiveOnly===true&&Number.isInteger(pair.dateBlocks)&&pair.dateBlocks>=7&&
  pair.interval95?.length===2&&pair.interval95.every(fin)&&pair.interval95[0]<=pair.interval95[1]&&
  near(pair.candidateMinusControlMinutes,p.weather.rmseMinutes-p.static.rmseMinutes)&&
  constant?.descriptiveOnly===true&&constant.dateBlocks===pair.dateBlocks&&
  near(constant.candidateMinusControlMinutes,p.weather.rmseMinutes-p.constant.rmseMinutes),
  'paired RMSE');
 const by=r.byMonth;
 need(Object.keys(by||{}).sort().join(',')==='2026-04,2026-05,2026-06','comparison months');
 let total=0;const sums=Object.fromEntries(Object.keys(p).map(k=>[k,{sq:0,abs:0,bias:0}]));
 for(const month of Object.keys(by)){
  const group=by[month];
  need(Object.keys(group||{}).sort().join(',')==='constant,static,weather','monthly candidate set');
  const rows=group.constant?.rows;
  need(Number.isInteger(rows)&&rows>=100,'month count');
  total+=rows;
  for(const name of Object.keys(p)){
   const v=point(group[name],rows);
   sums[name].sq+=rows*v.rmseMinutes**2;
   sums[name].abs+=rows*v.maeMinutes;
   sums[name].bias+=rows*v.meanSignedErrorMinutes;
  }
 }
 need(total===n,'month total mismatch');
 for(const name of Object.keys(p))need(
  near(Math.sqrt(sums[name].sq/n),p[name].rmseMinutes)&&
  near(sums[name].abs/n,p[name].maeMinutes)&&
  near(sums[name].bias/n,p[name].meanSignedErrorMinutes),'month loss '+name);
 const byDevelopmentMonth=Object.fromEntries(Object.entries(by).map(([month,group])=>[month,{
   operatedRows:group.weather.rows,weatherRmseMinutes:group.weather.rmseMinutes,
   staticRmseMinutes:group.static.rmseMinutes,trainMeanRmseMinutes:group.constant.rmseMinutes,
   weatherMinusStaticRmseMinutes:group.weather.rmseMinutes-group.static.rmseMinutes,
   weatherMinusTrainMeanRmseMinutes:group.weather.rmseMinutes-group.constant.rmseMinutes
 }]));
 const monthly=Object.values(byDevelopmentMonth);
 return {status:'EIGHT_HISTORICAL_CATBOOST_MODELS_VERIFIED_NO_LIVE_RELEASE',
  sourceHead:c.codeSha,operatedDevelopmentRows:n,excludedDevelopmentRows:excluded.comparison,
  mean:p,quantile:q,fittedModelSha256:cbms,byDevelopmentMonth,
  allReportedMonthsWeatherBeatsStatic:monthly.every(m=>m.weatherMinusStaticRmseMinutes<0),
  allReportedMonthsWeatherBeatsTrainMean:monthly.every(m=>m.weatherMinusTrainMeanRmseMinutes<0),
  worstReportedMonthWeatherRmseMinutes:Math.max(...monthly.map(m=>m.weatherRmseMinutes)),
  monthlyConsistencyNotIndependentFutureProof:true,
  weatherMinusStaticRmseMinutes:pair.candidateMinusControlMinutes,
  weatherMinusConstantRmseMinutes:constant.candidateMinusControlMinutes,
  actualWeatherProviderReceiptVerified:false,independentFutureEvaluation:false,
  customerReady:false,automaticPromotionAllowed:false};
}
