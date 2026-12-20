#!/usr/bin/env node
// Month-bounded source-first export. No protected month is read.
import {createWriteStream,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {once} from 'node:events';
import {basename,join} from 'node:path';
import {createHash} from 'node:crypto';
import {loadPublicCsv} from '../server/ml/model.mjs';
import {familyLabel} from '../server/ml/family-training.mjs';
import {parseFrozenScheduleTokens,FROZEN_SCHEDULE_KEYS as KEYS} from '../server/ml/schedule-tokens.mjs';
export const MONTHS=Object.freeze([...Array.from({length:3},(_,i)=>'2024-0'+(i+1)),
 ...Array.from({length:12},(_,i)=>'2025-'+String(i+1).padStart(2,'0')),
 ...Array.from({length:6},(_,i)=>'2026-0'+(i+1))]);
export const CAP=95238;
export function role(month){
 if(!MONTHS.includes(month))throw Error('Month outside approved study; protected or unplanned');
 return month.startsWith('2024')?'history':month.startsWith('2025')?'train':month<='2026-03'?'calibration':'comparison';
}
export function compactRow(row,month){
 const split=role(month);
 if(typeof row?.identity!=='string'||!row.identity||row.flightDate.slice(0,7)!==month)throw Error('Source month identity mismatch');
 const f=parseFrozenScheduleTokens(row.tokens);
 if(Number(f.month)!==Number(month.slice(5)))throw Error('Schedule month mismatch');
 const id=createHash('sha256').update(row.identity).digest('hex');
 return [split,row.flightDate,id,...KEYS.map(k=>f[k]),familyLabel(row,'cancellation')??'',familyLabel(row,'material_60')??''];
}
async function main(){
 const [out,data]=process.argv.slice(2);
 if(!out||!data)throw Error('Usage: export-large-priority.mjs NEW_OUT BTS_DATA_DIR');
 const download=JSON.parse(readFileSync(join(data,'download-manifest.json'),'utf8'));
 mkdirSync(out);
 const sources=[],parts={history:0,train:0,calibration:0,comparison:0};
 for(const month of MONTHS){
  const path=join(data,'bts_'+month.replace('-','_')+'.csv');
  const {rows,audit,sources:files}=await loadPublicCsv([path],{sampleFraction:1,maxRows:CAP,selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',auditThrough:'2026-06-30'});
  const entry=download.sources.find(x=>x.month===month),s=files[0];
  if(!entry||entry.csv_sha256!==s.sha256||s.expectedMonth!==month)throw Error('Source hash mismatch '+month);
  const name=basename(path),csv=join(out,name);
  const f=createWriteStream(csv,{flags:'wx',mode:0o600});
  f.write(['split','date','identity',...KEYS,'cancellation','material_60'].join(',')+'\n');
  for(const row of rows)if(!f.write(compactRow(row,month).join(',')+'\n'))await once(f,'drain');
  f.end();await once(f,'finish');
  parts[role(month)]+=rows.length;
  sources.push({month,role:role(month),filename:name,rawRows:s.rawRows,sha256:s.sha256,sampledRows:rows.length,audit});
  console.log('MONTH_EXPORTED',month,s.rawRows,rows.length,role(month));
 }
 writeFileSync(join(out,'manifest.json'),JSON.stringify({status:'LARGE_SCHEDULE_FIRST_RESEARCH_ONLY',codeSha:process.env.GITHUB_SHA||null,capPerMonth:CAP,months:MONTHS,sources,parts,holdoutExported:false,customerReady:false,selection:'EQUAL_MONTH_CAP_RESERVOIR_BEFORE_OUTCOME_ELIGIBILITY; NOT POPULATION_PROPORTIONAL'},null,2)+'\n',{flag:'wx'});
 console.log('PARTITIONS',JSON.stringify(parts));
}
if(process.argv[1]&&new URL('file://'+process.argv[1]).href===import.meta.url)await main();
