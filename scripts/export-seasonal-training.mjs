#!/usr/bin/env node
// Add four older-season BTS months using the shared source/target normalizer.
// Original Jan/Feb/Mar 2024 cohort is RE-EXPORTED independently from the
// archived first model, never remixed: March scoring remains exactly paired.
// Deliberately exclude April 2024 protected outcomes and May/June 2024.
import {mkdirSync,createWriteStream,writeFileSync} from 'node:fs';
import {once} from 'node:events';
import {basename,join} from 'node:path';
import {loadPublicCsv} from '../server/ml/model.mjs';
import {exportFamilyDevelopmentRow} from './export-family-cohort.mjs';
import {FAMILY_NAMES} from '../server/ml/family-training.mjs';
export const SEASON_MONTHS=Object.freeze(['2023-02','2023-05','2023-08','2023-11']);
export function seasonalTrainingRow(row){
 const month=row?.flightDate?.slice(0,7);
 if(!SEASON_MONTHS.includes(month))throw Error('Only 2023 pre-cutoff February/May/August/November allowed; April 2024 SEALED');
 const o=exportFamilyDevelopmentRow(row,'train');
 return {...o,split:'seasonal_train'};
}
if(process.argv[1]&&new URL('file://'+process.argv[1]).href===import.meta.url){
 const [out,...paths]=process.argv.slice(2);
 const required=SEASON_MONTHS.map(s=>'bts_'+s.replace('-','_')+'.csv');
 if(!out||paths.length!==4||paths.map(p=>basename(p)).join(',')!==required.join(','))
  throw Error('Requires exactly official BTS 2023 Feb May Aug Nov files, in chronological order');
 const {rows,audit,sources}=await loadPublicCsv(paths,{
  selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',sampleFraction:.25,
  maxRows:100000,auditThrough:'2023-11-30'});
 const p=audit?.sourceOutcomeAudit;
 if(rows.length<10000||p?.protectedHoldoutOutcomesAudited!==false||
   JSON.stringify(Object.keys(p.byServiceMonth))!==JSON.stringify(SEASON_MONTHS))
  throw Error('Seasonal cleaned-source sampling/cutoff contract not fulfilled');
 mkdirSync(out,{recursive:true});
 const stream=createWriteStream(join(out,'seasonal.jsonl'),{flags:'wx',mode:0o600});
 const eligible=Object.fromEntries(FAMILY_NAMES.map(k=>[k,0]));
 const monthCounts=Object.fromEntries(SEASON_MONTHS.map(k=>[k,0]));
 for(const row of rows){
  const entry=seasonalTrainingRow(row);
  monthCounts[entry.date.slice(0,7)]++;
  for(const head of FAMILY_NAMES)if(entry.labels[head]!==null)eligible[head]++;
  if(!stream.write(JSON.stringify(entry)+'\n'))await once(stream,'drain');
 }
 stream.end();await once(stream,'finish');
 if(Object.values(monthCounts).some(n=>n<1000))
  throw Error('At least one seasonal training month underrepresented');
 const report={status:'FOUR_PRE_CUTOFF_2023_SEASONS_DEVELOPMENT_ONLY',
  sampleFraction:0.25,reservoirCap:100000,selectedSchedules:rows.length,
  sourceRows:audit.parsed,sourceAudit:audit,
  sourceSha256:sources.map(s=>({filename:basename(s.filename),sha256:s.sha256,rawRows:s.rawRows})),
  predeclaredMonths:SEASON_MONTHS,monthCounts,knownLabels:eligible,
  featureContract:['carrier','origin','dest','route','month','dow','hour','hourbin','distancebin'],
  original2024CohortUntouched:true,trainingOnly:true,april2024OutcomesRead:false,
  earlier34MonthProjectAlreadyContainsTheseMonths:true,
  noIndependentAsOfInputProof:true,customerReady:false};
 writeFileSync(join(out,'seasonal-manifest.json'),JSON.stringify(report,null,2)+'\n',
  {flag:'wx',mode:0o600});
 console.log(JSON.stringify({status:report.status,selectedSchedules:rows.length,monthCounts,
  eligibleByHead:eligible,april2024OutcomesRead:false}));
}
