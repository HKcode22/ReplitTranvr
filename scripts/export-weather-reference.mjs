#!/usr/bin/env node
// Fixed earlier reference only; no April 2024, no protected future months.
import {loadPublicCsv} from '../server/ml/model.mjs';
import {compactRow,CAP} from './export-large-priority.mjs';
import {FROZEN_SCHEDULE_KEYS as KEYS} from '../server/ml/schedule-tokens.mjs';
import {createWriteStream,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {once} from 'node:events';
import {join} from 'node:path';
const months=['2024-01','2024-02','2024-03'];
const [out,data]=process.argv.slice(2);
if(!out||!data)throw Error('Usage: export-weather-reference.mjs OUT BTS_DATA');
const dm=JSON.parse(readFileSync(join(data,'download-manifest.json'),'utf8'));
mkdirSync(out);
const sources=[];
for(const month of months){
 const file='bts_'+month.replace('-','_')+'.csv';
 const {rows,sources:files,audit}=await loadPublicCsv([join(data,file)],{sampleFraction:1,maxRows:CAP,selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',auditThrough:'2024-03-31'});
 const s=files[0];
 if(s.expectedMonth!==month||dm.sources.find(x=>x.month===month)?.csv_sha256!==s.sha256)throw Error('Reference source mismatch');
 const csv=join(out,file);
 const f=createWriteStream(csv,{flags:'wx',mode:0o600});
 f.write(['split','date','identity',...KEYS,'cancellation','material_60'].join(',')+'\n');
 for(const row of rows)if(!f.write(compactRow(row,month).join(',')+'\n'))await once(f,'drain');
 f.end();await once(f,'finish');
 sources.push({month,file,sourceSha256:s.sha256,exportSha256:createHash('sha256').update(readFileSync(csv)).digest('hex'),rows:rows.length,rawRows:s.rawRows,audit});
}
writeFileSync(join(out,'manifest.json'),JSON.stringify({codeSha:process.env.GITHUB_SHA||null,months,sources,holdoutExported:false,referenceOnly:true,capPerMonth:CAP},null,2)+'\n',{flag:'wx'});
