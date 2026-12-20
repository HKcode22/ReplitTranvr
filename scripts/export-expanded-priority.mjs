#!/usr/bin/env node
// Extended 2024 season sample vs exact frozen 2m source cohort, pilot research only.
// Historical labels never become genuine T-minus source receipts.
import {createWriteStream,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {once} from 'node:events';
import {basename,join} from 'node:path';
import {createHash} from 'node:crypto';
import {loadPublicCsv} from '../server/ml/model.mjs';
import {familyLabel} from '../server/ml/family-training.mjs';
import {parseFrozenScheduleTokens,FROZEN_SCHEDULE_KEYS as KEYS} from '../server/ml/schedule-tokens.mjs';
import {MONTHS as ORIGINAL_MONTHS,CAP} from './export-large-priority.mjs';
export const ADDED_TRAIN_MONTHS=Object.freeze(['2024-09','2024-10','2024-11','2024-12']);
export const MONTHS=Object.freeze([...ORIGINAL_MONTHS,...ADDED_TRAIN_MONTHS].sort());
export function role(month){
 if(!MONTHS.includes(month))throw Error('Protected or unplanned source month');
 return month<='2024-03'?'history':month<='2025-12'?'train':
  month<='2026-03'?'calibration':'comparison';
}
export function compactRow(row,month){
 if(typeof row?.identity!=='string'||!row.identity||row.flightDate?.slice(0,7)!==month)
  throw Error('Source identity/month mismatch');
 const features=parseFrozenScheduleTokens(row.tokens);
 if(Number(features.month)!==Number(month.slice(5)))throw Error('Service month mismatch');
 const id=createHash('sha256').update(row.identity).digest('hex');
 return [role(month),row.flightDate,id,...KEYS.map(k=>features[k]),
  familyLabel(row,'cancellation')??'',familyLabel(row,'material_60')??''];
}
async function main(){
 const [out,data]=process.argv.slice(2);
 if(!out||!data||process.argv.length!==4)throw Error('Usage: node scripts/export-expanded-priority.mjs OUT BTS_DATA_DIR');
 const catalog=JSON.parse(readFileSync(join(data,'download-manifest.json'),'utf8'));
 mkdirSync(out);
 const sources=[],parts={history:0,train:0,calibration:0,comparison:0};
 for(const month of MONTHS){
  const path=join(data,'bts_'+month.replace('-','_')+'.csv');
  const {rows,audit,sources:observed}=await loadPublicCsv([path],{
   sampleFraction:1,maxRows:CAP,selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',
   auditThrough:'2026-06-30'});
  const recorded=catalog.sources.find(x=>x.month===month),s=observed[0];
  if(!recorded||recorded.csv_sha256!==s.sha256||s.expectedMonth!==month)
   throw Error('Original public source fingerprint mismatch '+month);
  const name=basename(path);
  const file=createWriteStream(join(out,name),{flags:'wx',mode:0o600});
  file.write(['split','date','identity',...KEYS,'cancellation','material_60'].join(',')+'\n');
  for(const row of rows)
   if(!file.write(compactRow(row,month).join(',')+'\n'))await once(file,'drain');
  file.end();await once(file,'finish');
  parts[role(month)]+=rows.length;
  sources.push({month,role:role(month),filename:name,sha256:s.sha256,
   rawRows:s.rawRows,sampledRows:rows.length,audit});
  console.log('EXPANDED_MONTH',month,rows.length,role(month));
 }
 const manifest={status:'PILOT_EXPANDED_2024_SEASON_MATERIAL_CANCEL_RESEARCH_ONLY',
  codeSha:process.env.GITHUB_SHA||null,capPerMonth:CAP,months:MONTHS,
  addedTrainMonths:ADDED_TRAIN_MONTHS,sources,parts,
  holdoutExported:false,protectedApril2024Excluded:true,
  julyOctober2026Excluded:true,customerReady:false,promotionAllowed:false,
  selection:'EXACT_PREEXISTING_PER_MONTH_CAP_RESERVOIR; NOT POPULATION_PROPORTIONAL',
  initialSourceRun:50572726947};
 writeFileSync(join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
 console.log('EXPANDED_PARTITIONS',JSON.stringify(parts));
}
if(process.argv[1]&&new URL('file://'+process.argv[1]).href===import.meta.url)await main();
