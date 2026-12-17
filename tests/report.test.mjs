import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
test('human readable audit is reproducible and does not reveal test prevalence',()=>{
 const d=mkdtempSync(join(tmpdir(),'travnr-report-'));
 try{
 const path=join(d,'manifest.json');
 const m={
 createdAtUtc:'2026-12-16T00:00:00Z',schema:'test',modelCodeSha:'sha',sources:[{filename:'pilot-data/bts_2026_10.csv'}],
 boundaries:{trainEnd:'2026-08-31',validationStart:'2026-09-01',validationEnd:'2026-09-30',testStart:'2026-10-01'},
 metrics:{validation:{rows:100,positives:20,prevalence:.2,brier:.1,logLoss:.3,rocAuc:.72,averagePrecision:.4},
 naiveBaseline:{brier:.16,logLoss:.5,averagePrecision:.2},comparison:{brierImprovement:.06}},
 scientificAudit:{
 calibration:{expectedCalibrationError:.07},
 dayBlockBrier:{interval95:[.08,.12],dayClusters:30},
 thresholdTradeoffs:[{threshold:.35,alertFraction:.3,precision:.5,recall:.7,falsePositiveRate:.2,fp:15,fn:6}],
 subgroup:{carriers:{reported:[{group:'AA',rows:80,prevalence:.2,brier:.1,rocAuc:.71}]}},
 calendarMonth:[{month:'2026-09',rows:100,prevalence:.2,brier:.1,rocAuc:.72}]
 },partitionCounts:{train:{rows:400,positives:120},validation:{rows:100,positives:20},test:{rows:100,positives:'SEALED'}}
 };
 writeFileSync(path,JSON.stringify(m));
 const output=execFileSync(process.execPath,['scripts/report.mjs',path],{encoding:'utf8'});
 assert.match(output,/NOT READY/);
 assert.match(output,/Brier score/);
 assert.match(output,/2026-10-01/);
 assert.doesNotMatch(output,/protected test prevalence: 0\./i);
 assert.doesNotMatch(output,/positive on test:/i);
 }finally{rmSync(d,{recursive:true,force:true});}
});
