#!/usr/bin/env node
// Real BTS *final-published* scheduled-clock proxy ONLY. No labels,
// flight identities, tails, revised status, private travelers or POST exported.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,dirname,basename} from 'node:path';
import {createHash} from 'node:crypto';
import {loadPublicCsv} from '../server/ml/model.mjs';
const [source,out]=process.argv.slice(2);
if(!source||!out||process.argv.length!==4||basename(source)!=='bts_2026_04.csv')
 throw Error('Requires April 2026 official BTS CSV and new output directory');
const catalog=JSON.parse(readFileSync(join(dirname(source),'download-manifest.json'),'utf8'));
const expected=catalog.sources?.find(x=>x.month==='2026-04')?.csv_sha256;
if(!/^[0-9a-f]{64}$/.test(expected||''))throw Error('Missing official source SHA catalog');
const loaded=await loadPublicCsv([source],{
 sampleFraction:1,maxRows:120000,selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',
 includeResearchFeatures:true,auditThrough:null
});
if(loaded.sources.length!==1||loaded.sources[0].sha256!==expected||
 loaded.audit.outcomeSelectionPerformed!==false||loaded.audit.sourceOutcomeAudit!==null)
 throw Error('Outcome-blind schedule source contract mismatch');
const rows=[],counts={STL:0,ORD:0,ATL:0};
for(const row of loaded.rows){
 if(!['2026-04-01','2026-04-02'].includes(row.flightDate))continue;
 const origin=row.tokens.find(x=>x.startsWith('origin:'))?.slice(7);
 if(!Object.hasOwn(counts,origin))continue;
 const minute=row.rich?.scheduled_departure_minute;
 if(!Number.isSafeInteger(minute)||minute<0||minute>=1440)
  throw Error('Original local scheduled departure missing');
 rows.push({flightDate:row.flightDate,origin,scheduledLocalMinute:minute});
 counts[origin]++;
}
if(rows.length<10||Object.values(counts).some(n=>!n))throw Error('Too few BTS schedules');
mkdirSync(out,{recursive:false});
const bytes=rows.map(x=>JSON.stringify(x)+'\n').join('');
writeFileSync(join(out,'schedule-proxies.jsonl'),bytes,{flag:'wx',mode:0o600});
const manifest={
 schema:'travnr-pilot-bts-taf-schedule-proxy-export-v1',
 status:'FINAL_PUBLISHED_BTS_SCHEDULE_PROXY_NOT_AUTHENTIC_ISSUE_TIME',
 originalSourceSha256:expected,codeSha:process.env.GITHUB_SHA||null,
 sourceRowsParsed:loaded.audit.parsed,sampledSchedules:loaded.rows.length,
 selectedTwoDayThreeAirportRows:rows.length,byAirport:counts,
 selectedDays:['2026-04-01','2026-04-02'],sampleCap:120000,
 samplingIsNotCompleteFlightPopulation:true,selectionBeforeOutcomeInspection:true,
 sourceArchiveTailOrOutcomeExported:false,flightIdentifiersExported:false,
 sourceScheduleIssueTimeProven:false,customerReady:false,
 dataSha256:createHash('sha256').update(bytes).digest('hex')
};
writeFileSync(join(out,'schedule-proxy-manifest.json'),JSON.stringify(manifest,null,2)+'\n',
 {flag:'wx',mode:0o600});
console.log('OUTCOME_BLIND_PUBLIC_BTS_SCHEDULE_PROXY',JSON.stringify({
 rows:rows.length,byAirport:counts,sourceSha256:expected,customerReady:false}));
