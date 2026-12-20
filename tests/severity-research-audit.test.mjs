import test from 'node:test';
import assert from 'node:assert/strict';
import {auditSeverityResearch as audit} from '../server/ml/severity-research-audit.mjs';
const h='a'.repeat(64);
const months=['2025-01','2025-04','2025-07','2025-10','2026-01','2026-02','2026-03','2026-04','2026-05','2026-06'];
const pt=(rmse,n=300)=>({rows:n,rmseMinutes:rmse,maeMinutes:20,meanSignedErrorMinutes:0});
const qt=()=>({medianPoint:pt(48),rawCrossingRows:1,pinball:{'0.1':3,'0.5':10,'0.9':12},
 cumulativeCoverage:{'0.1':.1,'0.5':.5,'0.9':.9},
 uncalibratedInterval:{rows:300,coverage:.7,meanWidthMinutes:50},
 calibrationOnlyOffsetMinutes:2,
 calibratedInterval:{rows:300,coverage:.8,meanWidthMinutes:54}});
const v=(name,r)=>({columns:Array(10).fill('feature'),meanPoint:pt(r),quantile:qt(),
 artifacts:Object.fromEntries(['mean','q10','q50','q90'].map(role=>[role,
 {file:name+'-'+role+'.cbm',sha256:h,fitSeconds:1,readbackVerified:true}]))});
function sample(){
 const sources=months.map(month=>({month,sha256:h,airportRows:60}));
 return {status:'RETROSPECTIVE_CONDITIONAL_DELAY_RESEARCH_ONLY',
  holdoutEvaluated:false,customerReady:false,promotionAllowed:false,asOfQualified:false,
  cohort:{status:'RETROSPECTIVE_SEVERITY_RESEARCH_ONLY',codeSha:'2e37e13ca61661106569b6d975505df3c2740b78',
   receiptVerified:false,holdoutExported:false,exportSha256:h,months,sources,
   parts:{train:160,calibration:120,comparison:320}},
  weatherSources:sources.flatMap(s=>['STL','ORD','ATL'].map(station=>({
   month:s.month,station,sha256:h,bytes:500}))),
  knownOperatedRows:{train:100,calibration:100,comparison:300},
  excludedRows:{train:60,calibration:20,comparison:20},
  trainOnlyBaseline:{meanPoint:pt(52),quantile:qt()},
  variants:{static:v('static',50),weather:v('weather',49)},
  pairedWeatherMinusStaticMeanRMSE:{descriptiveOnly:true,dateBlocks:91,
   interval95:[-2,-.5],candidateMinusControlMinutes:-1},
  pairedWeatherMinusConstantMeanRMSE:{descriptiveOnly:true,dateBlocks:91,
   interval95:[-4,-2],candidateMinusControlMinutes:-3},
  byMonth:Object.fromEntries(['2026-04','2026-05','2026-06'].map(m=>[m,
   {constant:pt(52,100),static:pt(50,100),weather:pt(49,100)}]))};
}
test('same-cohort numerical loss and eight model evidence, no release',()=>{
 const x=audit(sample());assert.equal(x.operatedDevelopmentRows,300);
 assert.equal(x.weatherMinusStaticRmseMinutes,-1);assert.equal(x.customerReady,false);
 assert.equal(Object.keys(x.fittedModelSha256.weather).length,4);
});
test('falsified model SHA, denominator or release fail closed',()=>{
 const a=sample();a.variants.weather.artifacts.mean.sha256='bad';assert.throws(()=>audit(a),/model file/);
 const b=sample();b.excludedRows.comparison=0;assert.throws(()=>audit(b),/denominators/);
 const c=sample();c.customerReady=true;assert.throws(()=>audit(c),/release/);
});
test('quantile pinball, coverage width and monthly disagreement fail',()=>{
 const a=sample();a.variants.weather.quantile.pinball['0.5']=7;assert.throws(()=>audit(a),/median/);
 const b=sample();b.variants.weather.quantile.calibratedInterval.meanWidthMinutes=70;assert.throws(()=>audit(b),/interval/);
 const c=sample();c.byMonth['2026-05'].weather.rmseMinutes=80;assert.throws(()=>audit(c),/month loss/);
 const d=sample();delete d.byMonth['2026-05'];assert.throws(()=>audit(d),/comparison months/);
});
test('paired RMSE differences must agree with all matched errors',()=>{
 const a=sample();a.pairedWeatherMinusStaticMeanRMSE.candidateMinusControlMinutes=1;
 assert.throws(()=>audit(a),/paired RMSE/);
});

test('exposed monthly stability is reported and negative month remains visible without blocking report',()=>{
 const good=audit(sample());
 assert.equal(good.allReportedMonthsWeatherBeatsStatic,true);
 assert.equal(good.allReportedMonthsWeatherBeatsTrainMean,true);
 assert.equal(good.worstReportedMonthWeatherRmseMinutes,49);
 const bad=sample();
 // Negate the monthly comparison while keeping whole-population arithmetic consistent
 bad.byMonth['2026-04'].weather.rmseMinutes=60;
 bad.byMonth['2026-05'].weather.rmseMinutes=60;
 bad.byMonth['2026-06'].weather.rmseMinutes=60;
 bad.variants.weather.meanPoint.rmseMinutes=60;
 bad.pairedWeatherMinusStaticMeanRMSE.candidateMinusControlMinutes=10;
 bad.pairedWeatherMinusConstantMeanRMSE.candidateMinusControlMinutes=8;
 const x=audit(bad);
 assert.equal(x.allReportedMonthsWeatherBeatsStatic,false);
 assert.equal(x.worstReportedMonthWeatherRmseMinutes,60);
 assert.equal(x.customerReady,false);
});
