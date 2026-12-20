#!/usr/bin/env node
// Recreate ONLY the old model's reference/calibration/development members.
// Never load any training or protected holdout outcome for this calibration experiment.
import {createWriteStream,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {once} from 'node:events';
import {loadPublicCsv} from '../server/ml/model.mjs';
import {CAP,compactRow} from './export-large-priority.mjs';
import {FROZEN_SCHEDULE_KEYS as KEYS} from '../server/ml/schedule-tokens.mjs';
export const MONTHS=Object.freeze(['2024-01','2024-02','2024-03','2026-01','2026-02','2026-03','2026-04','2026-05','2026-06']);
const PRIOR='15776940159adfbd49e8b3b8c7e70b18c58ec111';
export function verifyPriorMonth(x,old,month){
 if(!x||!old||x.month!==month||old.month!==month||
  x.rawRows!==old.rawRows||x.sampledRows!==old.sampledRows||
  x.sha256!==old.sha256||x.role!==old.role)
  throw Error('Historical model original month identity or selection mismatch: '+month);
}
async function main(){
 const [out,data,priorPath]=process.argv.slice(2);
 if(!out||!data||!priorPath)throw Error('Usage: export-large-recalibration.mjs OUT PUBLIC_DATA PREVIOUS_REPORT');
 const prior=JSON.parse(readFileSync(priorPath,'utf8'));
 if(prior.status!=='HISTORICAL_DEVELOPMENT_ONLY'||prior.source?.codeSha!==PRIOR||
  prior.source?.holdoutExported!==false||prior.source?.capPerMonth!==CAP)
  throw Error('Unrecognized protected prior model/report');
 const official=JSON.parse(readFileSync(join(data,'download-manifest.json'),'utf8'));
 mkdirSync(out);const sources=[],parts={history:0,calibration:0,comparison:0};
 for(const month of MONTHS){
  const file='bts_'+month.replace('-','_')+'.csv';
  const {rows,sources:files,audit}=await loadPublicCsv([join(data,file)],{
   sampleFraction:1,maxRows:CAP,selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',auditThrough:'2026-06-30'});
  const s=files[0];
  if(s.expectedMonth!==month||official.sources.find(x=>x.month===month)?.csv_sha256!==s.sha256)
   throw Error('Official source SHA mismatch '+month);
  const role=month.startsWith('2024')?'history':month<='2026-03'?'calibration':'comparison';
  const meta={month,role,rawRows:s.rawRows,sampledRows:rows.length,sha256:s.sha256};
  verifyPriorMonth(meta,prior.source.sources.find(x=>x.month===month),month);
  const f=createWriteStream(join(out,file),{flags:'wx',mode:0o600});
  f.write(['split','date','identity',...KEYS,'cancellation','material_60'].join(',')+'\n');
  for(const row of rows)if(!f.write(compactRow(row,month).join(',')+'\n'))await once(f,'drain');
  f.end();await once(f,'finish');
  const sha=createHash('sha256').update(readFileSync(join(out,file))).digest('hex');
  sources.push({...meta,exportSha256:sha,audit});parts[role]+=rows.length;
  console.log('RECALIBRATION_MATCHED_OLD_SOURCE',month,s.rawRows,rows.length,role);
 }
 writeFileSync(join(out,'manifest.json'),JSON.stringify({
  status:'FROZEN_LARGE_MODEL_CALIBRATION_ONLY',codeSha:process.env.GITHUB_SHA,
  originalModelCodeSha:PRIOR,months:MONTHS,parts,sources,capPerMonth:CAP,
  trainingOrHoldoutRowsExported:false,customerReady:false},null,2)+'\n',{flag:'wx'});
}
if(process.argv[1]&&new URL('file://'+process.argv[1]).href===import.meta.url)await main();
