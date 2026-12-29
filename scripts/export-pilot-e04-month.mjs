#!/usr/bin/env node
// E04 successor: fixed role allowlist checked before original source read.
import {createWriteStream,writeFileSync} from 'node:fs';
import {once} from 'node:events';
import {loadPublicCsv} from '../server/ml/model.mjs';
import {compactRow} from './export-large-priority.mjs';
import {FROZEN_SCHEDULE_KEYS as KEYS} from '../server/ml/schedule-tokens.mjs';
export const MONTHS=Object.freeze([...Array.from({length:12},(_,i)=>'2025-'+String(i+1).padStart(2,'0')),'2026-01','2026-02','2026-03']);
export const HUBS=Object.freeze(['STL','ORD','ATL','DEN','DFW','LAX']);
// National sampling happens BEFORE six-hub filtering. This is not a six-hub census.
export const NATIONAL_MONTHLY_SAMPLE_CAP=120000;
export function role(m){
 if(!MONTHS.includes(m))throw Error('E04 unapproved source month');
 return m.startsWith('2025-')?'train':m==='2026-01'?'calibration':'development';
}
export function rowFields(row,m){
 const split=role(m), minute=row?.rich?.scheduled_departure_minute;
 if(!Number.isInteger(minute)||minute<0||minute>=1440)throw Error('Invalid original local schedule minute');
 if(!row.tokens.some(t=>HUBS.some(a=>t==='origin:'+a)))throw Error('Outside six-hub roster');
 const r=compactRow(row,m);r[0]=split;return [...r,minute];
}
function eligibleScheduleCount(audit){
 const n=audit?.scheduleIdentityEligible;
 if(!Number.isSafeInteger(n)||n<0)throw Error('E04 national eligible schedule count missing');
 return n;
}
async function main(){
 const [month,source,expected,out,report]=process.argv.slice(2);const split=role(month);
 if(!source?.endsWith('/bts_'+month.replace('-','_')+'.csv')||!/^[0-9a-f]{64}$/.test(expected??'')||!out||!report)throw Error('Exact source and output required');
 const {rows,audit,sources}=await loadPublicCsv([source],{sampleFraction:1,maxRows:NATIONAL_MONTHLY_SAMPLE_CAP,includeResearchFeatures:true,selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',auditThrough:'2026-03-31',sealedOutcomeFrom:'2026-04-01'});
 const s=sources[0];
 if(s.sha256!==expected||s.expectedMonth!==month||audit.outcomeSelectionPerformed!==false)throw Error('E04 original source mismatch');
 const f=createWriteStream(out,{flags:'wx',mode:0o600});f.write(['split','date','identity',...KEYS,'cancellation','material_60','localMinute'].join(',')+'\n');
 const counts=Object.fromEntries(HUBS.map(a=>[a,0]));
 for(const row of rows){const a=HUBS.find(x=>row.tokens.includes('origin:'+x));if(!a)continue;
  if(!f.write(rowFields(row,month).join(',')+'\n'))await once(f,'drain');counts[a]++;}
 f.end();await once(f,'finish');
 if(Object.values(counts).some(n=>n<100))throw Error('Insufficient six-hub monthly support');
 writeFileSync(report,JSON.stringify({month,split,sourceSha256:s.sha256,rawRows:s.rawRows,sampledNationalSchedules:rows.length,selectedSixHubSchedules:Object.values(counts).reduce((a,b)=>a+b,0),
  nationalEligibleScheduleRows:eligibleScheduleCount(audit),nationalMonthlySampleCap:NATIONAL_MONTHLY_SAMPLE_CAP,
  samplingFrame:'CAPPED_NATIONAL_RESERVOIR_BEFORE_SIX_HUB_FILTER',sourcePopulationIsSampled:true,
  sixHubEligibleCensusEstablished:false,hubCounts:counts,audit,sourceSelectionUsesLabels:false},null,2)+'\n',{flag:'wx'});
 console.log('E04_BTS_MONTH',month,JSON.stringify(counts));
}
if(process.argv[1]&&new URL('file://'+process.argv[1]).href===import.meta.url)await main();
