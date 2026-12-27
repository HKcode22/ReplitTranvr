#!/usr/bin/env node
// Bounded real public NOAA weather endpoint smoke: no travel or paid provider data.
import {createHash} from 'node:crypto';
import {writeFileSync,mkdirSync,openSync,closeSync,fsyncSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
export const BASES=['/api/site','/api/data'];
export const TYPES=['metar','taf'];
const ORIGIN='https://aviationweather.gov',STATION='KSTL';
export function assessResponse({status,body,kind,station=STATION,receivedAt}) {
 if(status===204)return {status:'NO_STATION_DATA',records:0,clockEligible:0};
 if(status!==200)return {status:'HTTP_'+status,records:0,clockEligible:0};
 if(!Array.isArray(body))return {status:'MALFORMED_JSON_SHAPE',records:0,clockEligible:0};
 const rows=body.filter(r=>r&&r.icaoId===station);
 if(rows.length!==body.length)return {status:'WRONG_STATION_IN_RESPONSE',records:body.length,clockEligible:0};
 let qualified=0,future=0,missing=0,segments=0;
 for(const x of rows){
  const at=kind==='metar'?(Number.isFinite(x.obsTime)?x.obsTime*1000:NaN):Date.parse(x.issueTime);
  if(!Number.isFinite(at))missing++;
  else if(at>receivedAt)future++;
  else qualified++;
  if(kind==='taf'&&Array.isArray(x.fcsts)&&x.fcsts.some(g=>
   Number.isFinite(g.timeFrom)&&Number.isFinite(g.timeTo)&&g.timeTo>g.timeFrom))segments++;
 }
 return {status:rows.length?'RESPONSE_ARRAY_SEEN':'EMPTY_ARRAY',records:rows.length,
  clockEligible:qualified,futureDated:future,missingIssuerClock:missing,boundedForecastRows:segments};
}
export async function probeAviationWeather({
 fetchImpl=globalThis.fetch,now=()=>Date.now(),
 sleep=ms=>new Promise(r=>setTimeout(r,ms)),station=STATION,pauseMs=1100
}={}){
 if(!/^K[A-Z]{3}$/.test(station))throw Error('Only one anonymous US ICAO station is permitted');
 const requests=[];
 for(const base of BASES)for(const kind of TYPES){
  if(requests.length)await sleep(pauseMs);
  const url=ORIGIN+base+'/'+kind+'?ids='+station+'&format=json',startedAt=now();
  try{
   const res=await fetchImpl(url,{headers:{'user-agent':'Travnr-pilot-public-AWC-research/1.0',
    accept:'application/json'},signal:AbortSignal.timeout(15000)});
   const raw=res.status===204?'':await res.text(),receivedAt=now();
   const bytes=Buffer.from(raw,'utf8'),sha=createHash('sha256').update(bytes).digest('hex');
   let json=null;if(res.status===200)try{json=JSON.parse(raw)}catch{}
   requests.push({base,kind,httpStatus:res.status,startedAt,receivedAt,responseBytes:bytes.length,
    originalTransientBodySha256:sha,...assessResponse({status:res.status,body:json,kind,station,receivedAt})});
  }catch(e){requests.push({base,kind,startedAt,receivedAt:now(),status:'FETCH_FAILED',
    errorClass:e?.name||'Error',records:0,clockEligible:0})}
 }
 const eligible=base=>requests.filter(x=>x.base===base).every(x=>
  x.httpStatus===200&&x.status==='RESPONSE_ARRAY_SEEN'&&x.records>0&&x.clockEligible>0);
 const site=eligible('/api/site'),legacy=eligible('/api/data');
 return {schema:'travnr-pilot-public-awc-api-smoke-v1',
  status:site?'SITE_API_VERIFIED_AT_PROBE_TIME':legacy?'LEGACY_API_VERIFIED_AT_PROBE_TIME':
   'NO_COMPLETE_LIVE_SOURCE_API_VERIFIED',
  station,requestedOnlyPublicWeather:true,actualPaidRequests:0,
  sourceReceiverObservedOnlyAtCurrentProbe:true,retrospectiveOriginalT2T6ReceiptsVerified:false,
  originalCommercialRightsReviewed:false,flightTailQualified:false,
  customerReady:false,modelWeightsChanged:false,requests};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const target=process.argv[2];if(!target||process.argv.length!==3)throw Error('Usage: node scripts/pilot_awc_endpoint_probe.mjs output.json');
 const result=await probeAviationWeather();
 mkdirSync(dirname(target),{recursive:true});
 const fd=openSync(target,'wx',0o600);
 try{writeFileSync(fd,JSON.stringify(result,null,2)+'\n');fsyncSync(fd)}finally{closeSync(fd)}
 console.log('PILOT_CURRENT_PUBLIC_NOAA_AWC_ENDPOINT_PROBE',result.status,
  result.requests.map(x=>x.base+'/'+x.kind+':HTTP'+(x.httpStatus||'?')+':'+x.status+':'+x.clockEligible).join(' '));
 if(result.status==='NO_COMPLETE_LIVE_SOURCE_API_VERIFIED')process.exitCode=2;
}
