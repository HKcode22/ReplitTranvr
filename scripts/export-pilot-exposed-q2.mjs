#!/usr/bin/env node
// Read ONLY previously viewed 2026Q2 official BTS schedules. Reuse EXACT
// schedule-first selection and original nine static token exporter.
// No train, hidden holdout, protected July-Oct, live flight or customer data.
import {createHash} from 'node:crypto';
import {createWriteStream,readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {once} from 'node:events';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadPublicCsv} from '../server/ml/model.mjs';
import {CAP,compactRow} from './export-large-priority.mjs';
const MONTHS=Object.freeze(['2026-04','2026-05','2026-06']);
const FIELDS=Object.freeze(['split','date','identity',
 'carrier','origin','dest','route','month','dow','hour','hourbin','distancebin',
 'cancellation','material_60']);
const ORIGINAL_REPORT_SHA='2072a20e064d18dcc2e4167a40cb8701a85bd342e08fa85153364a316f566988';
const fail=x=>{throw Error('PILOT_2026Q2_SCHEDULE_EXPORT_REFUSED: '+x)};
const digest=x=>createHash('sha256').update(x).digest('hex');
export function validateQ2Plan(months,cap=CAP){
 if(!Array.isArray(months)||months.length!==3||
    months.some((m,i)=>m!==MONTHS[i])||cap!==95238)
  fail('No protected/future month or changed schedule-first sample cap permitted');
 return {months:[...months],cap};
}
export function validateOriginalQ2Row(row,month){
 if(!MONTHS.includes(month)||!row||typeof row.flightDate!=='string'||
    !row.flightDate.startsWith(month+'-'))fail('Original source month mismatch');
 const output=compactRow(row,month);
 if(output.length!==FIELDS.length||output[0]!=='comparison'||
    output[1]!==row.flightDate||!Number.isInteger(row.flightDate.length)||
    output[2].length!==64)fail('Original schedule only export contract mismatch');
 for(const label of output.slice(-2))
  if(label!==''&&label!==0&&label!==1)fail('Unknown outcomes must remain NULL, not 0');
 return output;
}
export async function exportOriginalQ2(out,dir,{sample=loadPublicCsv}={}){
 validateQ2Plan(MONTHS);
 const source=JSON.parse(readFileSync(join(dir,'download-manifest.json'),'utf8'));
 if(source.schema!=='travnr-bts-official-source-manifest-v1'||
    !Array.isArray(source.sources)||source.sources.length!==3||
    source.sources.some((s,i)=>s.month!==MONTHS[i]))fail('Original BTS three-month download provenance required');
 mkdirSync(out);
 const sources=[];
 for(const month of MONTHS){
  const name='bts_'+month.replace('-','_')+'.csv';
  const meta=source.sources.find(s=>s.month===month);
  const original=join(dir,name);
  const {rows,sources:files,audit}=await sample([original],{
   sampleFraction:1,maxRows:CAP,selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',
   auditThrough:'2026-06-30'
  });
  if(files.length!==1||files[0].sha256!==meta.csv_sha256||
      files[0].expectedMonth!==month||rows.length!==CAP)
   fail('Source original digest/month/sample cap drift '+month);
  const file=join(out,name),writer=createWriteStream(file,{flags:'wx',mode:0o600});
  writer.write(FIELDS.join(',')+'\n');
  for(const row of rows){
   const line=validateOriginalQ2Row(row,month).join(',')+'\n';
   if(!writer.write(line))await once(writer,'drain');
  }
  writer.end();await once(writer,'finish');
  sources.push({month,sourceSha256:meta.csv_sha256,
    rawRows:files[0].rawRows,sampledRows:rows.length,
    selectionAudit:audit,exportSha256:digest(readFileSync(file))});
  console.log('Q2_PREVIOUSLY_EXPOSED_MONTH_EXPORTED',month,rows.length);
 }
 const manifest={schema:'travnr-pilot-exposed-2026q2-saved-model-consensus-v1',
   studyCodeSha:process.env.GITHUB_SHA??null,
   originalModelReportSha256:ORIGINAL_REPORT_SHA,
   originalModelSourceSha:'5bac9040c9c267f85be9df4b7b5ad125dfba0d1c',
   months:[...MONTHS],sources,scheduledRows:sources.reduce((n,s)=>n+s.sampledRows,0),
   selection:'ORIGINAL_SCHEDULE_ONLY_ALL_OUTCOMES_CAP_95238_PER_MONTH',
   noTrainingOrCalibrationFitting:true,holdoutRead:false,
   trueHistoricalAirlineIssueReceiptVerified:false,
   customerReady:false,modelPromotionAllowed:false};
 if(manifest.scheduledRows!==3*CAP)fail('Schedule census changed');
 writeFileSync(join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
 console.log('PILOT_Q2_SOURCE_FIRST_CONSENSUS_COHORT',JSON.stringify({
  rows:manifest.scheduledRows,months:MONTHS,holdoutRead:false,customerReady:false}));
 return manifest;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.length!==4)fail('Usage: node scripts/export-pilot-exposed-q2.mjs NEW_OUT DATA_DIR');
 await exportOriginalQ2(process.argv[2],process.argv[3]);
}
