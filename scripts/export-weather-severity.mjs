#!/usr/bin/env node
// Schedule-first sample, independent operated-delay outcome export. No protected months.
import {loadPublicCsv} from '../server/ml/model.mjs';
import {compactRow,role} from './export-large-priority.mjs';
import {FROZEN_SCHEDULE_KEYS as KEYS} from '../server/ml/schedule-tokens.mjs';
import {createWriteStream,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {once} from 'node:events';
import {join} from 'node:path';
export const MONTHS=['2025-01','2025-04','2025-07','2025-10','2026-01','2026-02','2026-03','2026-04','2026-05','2026-06'];
const airports=new Set(['STL','ORD','ATL']);
export function severityRow(row,month){
 const minute=row.rich?.scheduled_departure_minute;
 if(!Number.isInteger(minute)||minute<0||minute>1439)throw Error('Invalid scheduled local minute');
 const delay=row.cancelled===0&&Number.isFinite(row.operatedDelayMinutes)&&row.operatedDelayMinutes>=-1440&&row.operatedDelayMinutes<=2880?row.operatedDelayMinutes:'';
 return [...compactRow(row,month),minute,delay];
}
export function makeSeverityManifest({sources,parts,codeSha,exportSha256}){
 const roles=['train','calibration','comparison'];
 if(!Array.isArray(sources)||sources.length!==MONTHS.length||
   sources.map(x=>x.month).join(',')!==MONTHS.join(',')||
   !parts||roles.some(k=>!Number.isInteger(parts[k])||parts[k]<0)||
   roles.reduce((n,k)=>n+parts[k],0)!==sources.reduce((n,x)=>n+x.airportRows,0)||
   typeof codeSha!=='string'||!/^[a-f0-9]{40}$/.test(codeSha)||
   !/^[a-f0-9]{64}$/.test(exportSha256||''))
  throw Error('SEVERITY_MANIFEST_REFUSED: missing source, partition or SHA proof');
 return {status:'RETROSPECTIVE_SEVERITY_RESEARCH_ONLY',
  months:MONTHS,sources,parts,codeSha,holdoutExported:false,
  receiptVerified:false,exportSha256};
}
async function main(){
 const [out,data]=process.argv.slice(2);
 if(!out||!data)throw Error('Usage: export-weather-severity.mjs OUT BTS_DATA');
 mkdirSync(out);
 const manifest=JSON.parse(readFileSync(join(data,'download-manifest.json'),'utf8'));
 const sources=[],parts={train:0,calibration:0,comparison:0};
 const csv=join(out,'flights.csv'),stream=createWriteStream(csv,{flags:'wx',mode:0o600});
 stream.write(['split','date','identity',...KEYS,'cancellation','material_60','localMinute','delayMinutes'].join(',')+'\n');
 for(const month of MONTHS){
  const path=join(data,'bts_'+month.replace('-','_')+'.csv');
  const {rows,audit,sources:files}=await loadPublicCsv([path],{sampleFraction:1,maxRows:120000,includeResearchFeatures:true,selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',auditThrough:'2026-06-30'});
  if(files[0].expectedMonth!==month||manifest.sources.find(x=>x.month===month)?.csv_sha256!==files[0].sha256)throw Error('Source hash disagreement');
  let count=0;
  for(const row of rows){
   if(!row.tokens.some(t=>t.startsWith('origin:')&&airports.has(t.slice(7))))continue;
   if(!stream.write(severityRow(row,month).join(',')+'\n'))await once(stream,'drain');
   count++;parts[role(month)]++;
  }
  sources.push({month,sha256:files[0].sha256,rawRows:files[0].rawRows,sampledRows:rows.length,airportRows:count,audit});
 }
 stream.end();await once(stream,'finish');
 writeFileSync(join(out,'manifest.json'),JSON.stringify(makeSeverityManifest({sources,parts,codeSha:process.env.GITHUB_SHA||null,exportSha256:createHash('sha256').update(readFileSync(csv)).digest('hex')}),null,2)+'\n',{flag:'wx'});
 console.log('SEVERITY_SCHEDULE_COHORT',JSON.stringify(parts));
}
if(process.argv[1]&&new URL('file://'+process.argv[1]).href===import.meta.url)await main();
