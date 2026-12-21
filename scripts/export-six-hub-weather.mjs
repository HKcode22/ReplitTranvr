#!/usr/bin/env node
// NEW six-US-airport original BTS/METAR research cohort. The original
// three-airport historical weather source workflow is unchanged.
import {createWriteStream,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {once} from 'node:events';
import {join} from 'node:path';
import {loadPublicCsv} from '../server/ml/model.mjs';
import {compactRow,role} from './export-large-priority.mjs';
import {FROZEN_SCHEDULE_KEYS as KEYS} from '../server/ml/schedule-tokens.mjs';
export const MONTHS=Object.freeze(['2025-01','2025-04','2025-07','2025-10',
 '2026-01','2026-02','2026-03','2026-04','2026-05','2026-06']);
export const AIRPORTS=Object.freeze(['STL','ORD','ATL','DEN','DFW','LAX']);
export const PER_MONTH_SOURCE_SAMPLE_CAP=120000;
export function sixHubRow(row,month){
 if(!MONTHS.includes(month)||!Array.isArray(row?.tokens)||
  !row.tokens.some(x=>AIRPORTS.some(code=>x==='origin:'+code)))
  throw Error('Six-hub original scheduled route or month rejected');
 const minute=row.rich?.scheduled_departure_minute;
 if(!Number.isInteger(minute)||minute<0||minute>=1440)
  throw Error('Invalid original BTS scheduled local departure minute');
 return [...compactRow(row,month),minute];
}
async function main(){
 const [out,data]=process.argv.slice(2);
 if(!out||!data||process.argv.length!==4)throw Error('Usage: export-six-hub-weather.mjs NEW_DIR BTS_DIR');
 mkdirSync(out);
 const dm=JSON.parse(readFileSync(join(data,'download-manifest.json'),'utf8'));
 const fp=join(out,'flights.csv'),stream=createWriteStream(fp,{flags:'wx',mode:0o600});
 stream.write(['split','date','identity',...KEYS,'cancellation','material_60','localMinute'].join(',')+'\n');
 const sources=[],parts={train:0,calibration:0,comparison:0},airportTotals=Object.fromEntries(AIRPORTS.map(k=>[k,0]));
 for(const month of MONTHS){
  const file=join(data,'bts_'+month.replace('-','_')+'.csv');
  const {rows,audit,sources:src}=await loadPublicCsv([file],{
   sampleFraction:1,maxRows:PER_MONTH_SOURCE_SAMPLE_CAP,
   includeResearchFeatures:true,selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',
   auditThrough:'2026-06-30'});
  const original=src[0],record=dm.sources.find(x=>x.month===month);
  if(!record||record.csv_sha256!==original.sha256||original.expectedMonth!==month)
    throw Error('Original official BTS source SHA differs '+month);
  const airports=Object.fromEntries(AIRPORTS.map(k=>[k,0]));
  for(const row of rows){
   const airport=AIRPORTS.find(k=>row.tokens.includes('origin:'+k));
   if(!airport)continue;
   const line=sixHubRow(row,month);
   if(!stream.write(line.join(',')+'\n'))await once(stream,'drain');
   airports[airport]++;airportTotals[airport]++;parts[role(month)]++;
  }
  sources.push({month,originalCsvSha256:original.sha256,rawSourceRows:original.rawRows,
   sampledFromAllOriginAirports:rows.length,byAirport:airports,sourceAudit:audit});
  console.log('SIX_HUB_ORIGINAL_BTS_MONTH',month,JSON.stringify(airports));
 }
 stream.end();await once(stream,'finish');
 if(Object.values(parts).some(x=>x<100)||Object.values(airportTotals).some(x=>x<100))
  throw Error('Six-hub original source missing meaningful per-partition/airport coverage');
 const fileBytes=readFileSync(fp);
 writeFileSync(join(out,'manifest.json'),JSON.stringify({
  status:'SIX_HUB_ORIGINAL_BTS_SCHEDULE_OUTCOME_BLIND_RESEARCH_ONLY',
  codeSha:process.env.GITHUB_SHA||null,
  sourceMonths:MONTHS,airports:AIRPORTS,originalSourceCount:10,
  originalFlightCohortSha256:createHash('sha256').update(fileBytes).digest('hex'),
  sources,parts,airportTotals,
  scheduleFinalPublicationVersionQualified:false,
  originalWeatherReceiverClockVerified:false,
  noProtectedJulOct2026Dates:true,noOutcomeBiasedRowSelection:true,
  customerReady:false,holdoutEvaluated:false},null,2)+'\n',{flag:'wx'});
 console.log('SIX_HUB_BTS_NO_FUTURE_LABELS',JSON.stringify({parts,airportTotals}));
}
if(import.meta.url===new URL('file://'+process.argv[1]).href)await main();
