#!/usr/bin/env node
// Original current NOAA public-source feasibility only, not an airline
// prediction, 2026 historical receiver proof or customer-ready source.
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {openSync,closeSync,fsyncSync,writeFileSync,mkdirSync} from 'node:fs';
import {fetchWeather,metarAt,tafAt} from '../server/live/weather.mjs';
export const STATIONS=Object.freeze(['KATL','KORD','KDFW','KLAX','KDEN','KJFK']);
const H=3600_000;
export function scoreHubCoverage(data,T,{stations=STATIONS}={}) {
 if(!Number.isFinite(T))throw Error('Original HTTP receipt cutoff required');
 const rows={};
 for(const station of stations){
  const weather=data?.[station]??{};
  const metar=metarAt(weather.metars,T);
  const taf2=tafAt(weather.tafs,T,T+2*H);
  const taf6=tafAt(weather.tafs,T,T+6*H);
  rows[station]={
   metarObserved3h:metar.known===true,
   metarObservedAt:Number.isFinite(metar.obsTime)?metar.obsTime:null,
   metarState:metar.cat,
   metarConflict:metar.sourceConflict===true,
   tafIssuedAndExplicitlyValidAtPlus2h:taf2.known===true,
   tafIssuedAndExplicitlyValidAtPlus6h:taf6.known===true,
   tafIssueTime:Number.isFinite(taf2.issueTime)?taf2.issueTime:
     Number.isFinite(taf6.issueTime)?taf6.issueTime:null,
   tafFutureOrAmbiguous:taf2.sourceConflict===true||taf6.sourceConflict===true,
   noAirlineAssignmentVerified:true,
   noHistoricalReceiptEvidence:true
  };
 }
 const arr=Object.values(rows);
 return {
  testedAirports:stations.length,
  metarObserved3h:arr.filter(x=>x.metarObserved3h).length,
  tafValidTPlus2h:arr.filter(x=>x.tafIssuedAndExplicitlyValidAtPlus2h).length,
  tafValidTPlus6h:arr.filter(x=>x.tafIssuedAndExplicitlyValidAtPlus6h).length,
  perStation:rows};
}
export async function probeSixHub({
  fetchImpl=globalThis.fetch,now=()=>Date.now(),
  sleep=ms=>new Promise(r=>setTimeout(r,ms)),stations=STATIONS,requestDeadlineMs=9000
}={}){
 if(!Array.isArray(stations)||stations.length>6||!stations.length ||
   new Set(stations).size!==stations.length ||
   stations.some(x=>!STATIONS.includes(x)))throw Error('One bounded known six-hub public-source scope only');
 const receipts=[];
 const tracedFetch=async(url,options)=>{
  const rec={family:url.includes('/metar?')?'METAR':'TAF',startedAt:now(),
    httpCode:null,receivedAt:null,returnedArray:false,returnedRows:null,
    disposition:'REQUEST_STARTED'};
  receipts.push(rec);
  const terminal=(status)=>{
    if(rec.disposition!=='REQUEST_STARTED')return;
    rec.disposition=status;rec.receivedAt=now();
  };
  options.signal?.addEventListener('abort',()=>terminal('ABORTED_BEFORE_COMPLETE'),{once:true});
  try {
    const res=await fetchImpl(url,options);
    if(rec.disposition==='REQUEST_STARTED')rec.httpCode=res.status;
    if(res.status!==200)terminal(res.status===204?'NO_DATA':'HTTP_STATUS');
    return {ok:res.ok,status:res.status,json:async()=>{
      try {
        const content=await res.json();
        if(rec.disposition==='REQUEST_STARTED'){
          rec.returnedArray=Array.isArray(content);
          rec.returnedRows=rec.returnedArray?content.length:null;
          terminal(rec.returnedArray?'JSON_ARRAY_RECEIVED':'INVALID_JSON_SHAPE');
        }
        return content;
      } catch(e){terminal('JSON_DECODE_FAILED');throw e;}
    }};
  } catch(e){terminal('TRANSPORT_FAILED');throw e;}
 };
 const startedAt=now();
 // One bounded attempt per family, with its own 9s window after the rate gap.
 const weather=await fetchWeather(stations,{fetch:tracedFetch,receivedAt:now,
   serialGapMs:1100,sleep,maxAttempts:1,requestDeadlineMs});
 const cutoff=now();
 const coverage=scoreHubCoverage(weather,cutoff,{stations});
 const requestOk=receipts.length===2 && receipts.every(r=>r.httpCode===200 && r.returnedArray && r.returnedRows>0 && r.disposition==='JSON_ARRAY_RECEIVED' &&
   r.receivedAt>=r.startedAt && r.receivedAt<=cutoff);
 return {
  schema:'travnr-public-awc-six-hub-original-current-issue-vs-receipt-v1',
  status:requestOk?'CURRENT_PUBLIC_SOURCE_RECEIVED_FOR_SIX_HUBS':
    'PUBLIC_SOURCE_PARTIAL_OR_UNAVAILABLE',
  startedAt,receiverCutoff:cutoff,stationNamesOnly:true,
  noPaidAPI:true,sourceAccessAtThisCurrentProbe:requestOk,
  historicalT2T6IssuedReceivedDurablyQualified:false,
  airlineFlightAndTailAssignmentQualified:false,
  commercialRightsAndPartnerConsentQualified:false,
  customerReady:false,modelPromotion:false,
  originalPublicFetches:receipts.map(r=>({...r})),coverage
 };
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const output=process.argv[2];
 if(!output||process.argv.length!==3)throw Error('Usage: node scripts/pilot_awc_six_hub_source_coverage.mjs aggregate.json');
 const c=await probeSixHub();
 mkdirSync(dirname(output),{recursive:true});
 const fd=openSync(output,'wx',0o600);
 try{writeFileSync(fd,JSON.stringify(c,null,2)+'\n');fsyncSync(fd)}finally{closeSync(fd)}
 console.log('PILOT_SIX_HUB_GENUINE_CURRENT_NOAA_PUBLIC_SOURCE',c.status,
  'METAR_3H',c.coverage.metarObserved3h,'TAF_PLUS2H',c.coverage.tafValidTPlus2h,
  'TAF_PLUS6H',c.coverage.tafValidTPlus6h,'STATIONS',c.coverage.testedAirports);
 if(c.status!=='CURRENT_PUBLIC_SOURCE_RECEIVED_FOR_SIX_HUBS')process.exitCode=2;
}
