#!/usr/bin/env node
// Strict same-cleaning-code, fixed May/June 2024 temporal transfer exporter.
// Does not touch sealed April or use future outcomes as model predictors.
import {mkdirSync,createWriteStream,writeFileSync} from 'node:fs';
import {basename,join} from 'node:path';
import {once} from 'node:events';
import {loadPublicCsv} from '../server/ml/model.mjs';
import {exportFamilyDevelopmentRow} from './export-family-cohort.mjs';
import {FAMILY_NAMES} from '../server/ml/family-training.mjs';
const [out,...files]=process.argv.slice(2);
if(!out||files.length!==2||files.map(p=>basename(p)).join(',')!=='bts_2024_05.csv,bts_2024_06.csv')
 throw Error('Usage: export-family-transfer.mjs OUT bts_2024_05.csv bts_2024_06.csv');
const {rows,audit,sources}=await loadPublicCsv(files,{
 selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',sampleFraction:0.25,
 maxRows:120000,auditThrough:'2024-06-30'});
if(rows.length<1000||audit.sourceOutcomeAudit?.protectedHoldoutOutcomesAudited!==false||
   Object.keys(audit.sourceOutcomeAudit.byServiceMonth).some(m=>!['2024-05','2024-06'].includes(m)))
 throw Error('Wrong external source, low coverage or April source audit contamination');
mkdirSync(out,{recursive:true});
const stream=createWriteStream(join(out,'external.jsonl'),{flags:'wx',mode:0o600});
const eligible=Object.fromEntries(FAMILY_NAMES.map(k=>[k,0]));
for(const row of rows){
 const record=exportFamilyDevelopmentRow(row,'temporal_transfer');
 for(const k of FAMILY_NAMES)if(record.labels[k]!==null)eligible[k]++;
 if(!stream.write(JSON.stringify(record)+'\n'))await once(stream,'drain');
}
stream.end();await once(stream,'finish');
const manifest={
 status:'FIXED_MAY_JUNE_2024_EXTERNAL_RETROSPECTIVE_TRANSFER_NO_PROMOTION',
 sourceSelectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',
 sampleFraction:0.25,reservoirCap:120000,rows:rows.length,
 sourceRows:audit.parsed,sourceAudit:audit,
 sourceSha256:sources.map(x=>({filename:basename(x.filename),sha256:x.sha256,rawRows:x.rawRows})),
 eligibleByFamily:eligible,dates:'2024-05-01..2024-06-30',
 mayJuneNotPristineAcrossEarlier34MonthProject:true,
 aprilProtectedTestRead:false,liveSourceIssueTimeKnown:false,customerReady:false};
writeFileSync(join(out,'external-manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx',mode:0o600});
console.log(JSON.stringify({status:manifest.status,rows:manifest.rows,eligibleByFamily:eligible,
 protectedAprilRead:false,sourceRows:audit.parsed}));
