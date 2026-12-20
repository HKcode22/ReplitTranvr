#!/usr/bin/env node
// Four bounded historical months, selected airports only; no protected outcomes.
import {createWriteStream,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {once} from 'node:events';
import {join} from 'node:path';
import {loadPublicCsv} from '../server/ml/model.mjs';
import {compactRow,role} from './export-large-priority.mjs';
import {FROZEN_SCHEDULE_KEYS as KEYS} from '../server/ml/schedule-tokens.mjs';
const [out,data,variant='initial']=process.argv.slice(2);
if(!out||!data||!['initial','seasonal_trends'].includes(variant))throw Error('Usage: export-weather-study.mjs OUT BTS_DATA [initial|seasonal_trends]');
const months=variant==='initial'?['2025-01','2025-07','2026-01','2026-04']:
 ['2025-01','2025-04','2025-07','2025-10','2026-01','2026-02','2026-03','2026-04','2026-05','2026-06'];
const airports=new Set(['STL','ORD','ATL']);
mkdirSync(out);
const manifest=JSON.parse(readFileSync(join(data,'download-manifest.json'),'utf8'));
const sources=[],parts={train:0,calibration:0,comparison:0};
const stream=createWriteStream(join(out,'flights.csv'),{flags:'wx',mode:0o600});
stream.write(['split','date','identity',...KEYS,'cancellation','material_60','localMinute'].join(',')+'\n');
for(const month of months){
 const p=join(data,'bts_'+month.replace('-','_')+'.csv');
 const {rows,audit,sources:files}=await loadPublicCsv([p],{sampleFraction:1,maxRows:120000,includeResearchFeatures:true,selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',auditThrough:'2026-06-30'});
 if(manifest.sources.find(x=>x.month===month)?.csv_sha256!==files[0].sha256)throw Error('Source hash disagreement');
 let count=0;
 for(const row of rows){
  if(!row.tokens.some(t=>t.startsWith('origin:')&&airports.has(t.slice(7))))continue;
  const minute=row.rich?.scheduled_departure_minute;
  if(!Number.isInteger(minute)||minute<0||minute>1439)throw Error('Missing or invalid scheduled local clock');
  if(!stream.write([...compactRow(row,month),minute].join(',')+'\n'))await once(stream,'drain');
  count++;parts[role(month)]++;
 }
 sources.push({month,sha256:files[0].sha256,rawRows:files[0].rawRows,sampledRows:rows.length,airportRows:count,audit});
}
stream.end();await once(stream,'finish');
writeFileSync(join(out,'manifest.json'),JSON.stringify({status:'RETROSPECTIVE_WEATHER_STUDY_ONLY',variant,months,sources,parts,codeSha:process.env.GITHUB_SHA||null,holdoutExported:false,receiptVerified:false},null,2)+'\n',{flag:'wx'});
console.log('WEATHER_COHORT',JSON.stringify(parts));
