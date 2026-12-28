#!/usr/bin/env node
// Reuse the existing source-normalization, label and duplicate-quarantine contracts.
// One original eligible month at a time; no protected month is opened.
import {createWriteStream,writeFileSync} from 'node:fs';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import {loadPublicCsv} from '../server/ml/model.mjs';
import {familyLabel} from '../server/ml/family-training.mjs';
import {parseFrozenScheduleTokens,FROZEN_SCHEDULE_KEYS as KEYS} from '../server/ml/schedule-tokens.mjs';
export const MONTHS=Object.freeze([...Array.from({length:36},(_,i)=>String(2023+Math.floor(i/12))+'-'+String(i%12+1).padStart(2,'0')),'2026-01','2026-02','2026-03']);
export const CAP=150000;
export function role(month){
 if(month==='2024-04')throw Error('HOLD: April 2024 protected role conflict; do not read source');
 if(!MONTHS.includes(month))throw Error('Unapproved source month');
 return month<'2026-01'?'train':month==='2026-01'?'calibration':'development';
}
export function rowFields(row,month){
 role(month);
 if(typeof row?.identity!=='string'||!row.identity||row.flightDate.slice(0,7)!==month)throw Error('Source month mismatch');
 const f=parseFrozenScheduleTokens(row.tokens);
 if(Number(f.month)!==Number(month.slice(5)))throw Error('Schedule month mismatch');
 return [row.flightDate,createHash('sha256').update(row.identity).digest('hex'),...KEYS.map(k=>f[k]),familyLabel(row,'cancellation')??'',familyLabel(row,'material_60')??''];
}
async function main(){
 const [month,source,expected,out,report]=process.argv.slice(2);role(month);
 if(!source?.endsWith('/bts_'+month.replace('-','_')+'.csv')||!/^[0-9a-f]{64}$/.test(expected??'')||!out||!report)throw Error('Exact source manifest and new output required');
 const {rows,audit,sources}=await loadPublicCsv([source],{sampleFraction:1,maxRows:CAP,selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',auditThrough:'2026-03-31',sealedOutcomeFrom:'2026-04-01'});
 const src=sources[0];
 if(src.sha256!==expected||src.expectedMonth!==month||audit.outcomeSelectionPerformed!==false||audit.fullPopulationDeduplicated!==false)throw Error('Source or sampling contract mismatch');
 const f=createWriteStream(out,{flags:'wx',mode:0o600});
 f.write(['date','identity',...KEYS,'cancellation','material_60'].join(',')+'\n');
 for(const row of rows)if(!f.write(rowFields(row,month).join(',')+'\n'))await once(f,'drain');
 f.end();await once(f,'finish');
 writeFileSync(report,JSON.stringify({month,role:role(month),rawRows:src.rawRows,sampledSchedules:rows.length,sourceSha256:src.sha256,cap:CAP,audit,sourceSelectionUsesLabels:false},null,2)+'\n',{flag:'wx'});
 console.log('SCALE_MONTH',month,src.rawRows,rows.length);
}
if(process.argv[1]&&new URL('file://'+process.argv[1]).href===import.meta.url)await main();
