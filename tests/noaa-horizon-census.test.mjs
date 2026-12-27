import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {censusNoaaTafHorizons,censusNoaaStationHorizons} from '../scripts/noaa-horizon-census.mjs';

const sha=b=>createHash('sha256').update(b).digest('hex');
const canonicalRow=v=>Array.isArray(v)?
 '['+v.map(canonicalRow).join(',')+']':
 v&&typeof v==='object'?
 '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonicalRow(v[k])).join(',')+'}':
 JSON.stringify(v);
const rowSha=v=>sha(Buffer.from(canonicalRow(v),'utf8'));
const now=new Date('2026-12-20T00:00:00Z');
const epoch=s=>Date.parse(s)/1000;
function fixture({unbounded=false}={}){
 const start='2026-12-19T23:30:00Z',end='2026-12-21T11:00:00Z';
 const rawTaf={icaoId:'KSTL',issueTime:'2026-12-19T23:00:00Z',
  validTimeFrom:epoch(start),validTimeTo:epoch(end),
  fcsts:unbounded?[]:[{timeFrom:epoch(start),timeTo:epoch(end),
   fcstChange:null,wspd:14,visib:'6+'}]};
 const rawMetar={icaoId:'KSTL',obsTime:epoch('2026-12-19T22:30:00Z'),
  receiptTime:'2026-12-19T22:31:00Z'};
 const bodies={taf:Buffer.from(JSON.stringify([rawTaf])),
  metar:Buffer.from(JSON.stringify([rawMetar]))};
 const initial='2026-12-19T23:59:59.100Z',finish='2026-12-19T23:59:59.300Z',
  durable='2026-12-19T23:59:59.700Z';
 const p=(product,row)=>({product,status:'ORIGINAL_FETCHED_RESEARCH_ONLY',
  originalFile:product+'.json',originalBodySha256:sha(bodies[product]),
  originalBytes:bodies[product].length,originalBytesVerifiedAfterFsync:true,
  fetchedStartedUtc:initial,fetchedFinishedUtc:finish,durableReadbackUtc:durable,
  rows:[{stationIcao:'KSTL',originalRowSha256:rowSha(JSON.parse(bodies[product].toString('utf8'))[0]),clockCandidate:true,
   asOfFlightEligible:false,airlineScheduleAuthenticated:false,
   externalPayloadAuthenticationVerified:false,sourceRightsCommercialVerified:false,
   ...row}]});
 const manifest={schema:'travnr-pilot-noaa-research-originals-v1',
  status:'PROSPECTIVE_PUBLIC_SOURCE_CUSTODY_ONLY_NO_MODEL',
  provider:'NOAA_AWC_EXISTING_PUBLIC_SOURCE',customerReady:false,
  promotionAllowed:false,flightRecordsBound:0,qualifiedTMinusPredictions:0,
  sourceIssueClocksAuthenticatedIndependently:false,
  operatingFlightAssociationVerified:false,products:[
   p('taf',{sourceIssuedUtc:'2026-12-19T23:00:00.000Z',observedAtUtc:null,
    upstreamReceiptUtc:null,validFromUtc:'2026-12-19T23:30:00.000Z',
    validUntilUtc:'2026-12-21T11:00:00.000Z',
    clockAssessment:'TAF_BOUNDED_PROVIDER_CLOCK_CANDIDATE'}),
   p('metar',{sourceIssuedUtc:null,observedAtUtc:'2026-12-19T22:30:00.000Z',
    upstreamReceiptUtc:'2026-12-19T22:31:00.000Z',
    validFromUtc:null,validUntilUtc:null,
    clockAssessment:'METAR_OBSERVATION_AND_UPSTREAM_RECEIPT_CANDIDATE'})
  ]};
 return {manifest,bodies};
}
test('strict eight-synthetic-horizon census retains full denominator and no real flight',()=>{
 const f=fixture(),r=censusNoaaTafHorizons(f.manifest,f.bodies,now);
 assert.equal(r.total.syntheticProbes,8);
 assert.equal(r.total.wholeProductTimeCandidates,4);
 assert.equal(r.total.boundedDecodedSegments,4);
 assert.equal(r.total.tafSegmentAbstentions,4);
 assert.equal(r.total.metarTimeCandidates,4);
 assert.equal(r.byHorizon.T_MINUS_6.syntheticProbes,2);
 assert.equal(r.byHorizon.T_MINUS_2.syntheticProbes,2);
 assert.equal(r.byHorizon.T_MINUS_2.boundedDecodedSegments,1);
 assert.equal(r.byHorizon.T_MINUS_24.boundedDecodedSegments,1);
 assert.equal(r.probes.filter(x=>x.stationIcao==='KBOS'&&x.boundedDecodedSegment).length,0);
 assert.equal(r.actualFlights,0);assert.equal(r.actualPredictionLabels,0);
 assert.equal(r.qualifiedModelFeatures,0);assert.equal(r.customerReady,false);
});
test('missing forecast segment yields explicit abstentions without losing NOAA source receipt evidence',()=>{
 const f=fixture({unbounded:true});
 const r=censusNoaaTafHorizons(f.manifest,f.bodies,now);
 assert.equal(r.total.wholeProductTimeCandidates,4);
 assert.equal(r.total.boundedDecodedSegments,0);
 assert.equal(r.total.tafSegmentAbstentions,8);
 assert.equal(r.status,'REAL_SOURCE_RESEARCH_ONLY_FICTIONAL_SCHEDULES_NO_ML');
});
test('tampered original bytes and invalid decision clock cannot create coverage',()=>{
 const f=fixture();
 assert.throws(()=>censusNoaaTafHorizons(f.manifest,{...f.bodies,taf:Buffer.from('[]')},now),/SHA/);
 assert.throws(()=>censusNoaaTafHorizons(f.manifest,f.bodies,new Date('invalid')),/decision clock/);
});
test('the eight-probe source census rejects a forged original row fingerprint',()=>{
 const f=fixture();
 f.manifest.products[0].rows[0].originalRowSha256='f'.repeat(64);
 assert.throws(()=>censusNoaaTafHorizons(f.manifest,f.bodies,now),
  /Original row SHA mismatch/);
});

test('expanded seven-station horizon census has 28 source-only clock probes and keeps missing stations',()=>{
 const f=fixture();
 f.manifest.schema='travnr-pilot-noaa-research-originals-v2';
 f.manifest.requestedStations=['KSTL','KBOS','KORD','KATL','KDEN','KDFW','KLAX'];
 const r=censusNoaaStationHorizons(f.manifest,f.bodies,now);
 assert.equal(r.total.stationHorizonProbes,28);assert.equal(r.total.wholeProductTimeCandidates,4);
 assert.equal(r.total.boundedDecodedSegments,4);assert.equal(r.total.tafSegmentAbstentions,24);
 assert.equal(r.total.metarTimeCandidates,4);assert.equal(r.byHorizon.T_MINUS_90.stationHorizonProbes,7);
 assert.equal(r.probes.filter(p=>p.stationIcao==='KLAX').length,4);
 assert.equal(r.probes.filter(p=>p.stationIcao==='KLAX'&&p.boundedDecodedSegment).length,0);
 assert.equal(r.actualFlights,0);assert.equal(r.syntheticFlights,0);assert.equal(r.qualifiedModelFeatures,0);
 assert.equal(r.customerReady,false);assert.equal(r.modelInferencePerformed,false);
 assert.equal(censusNoaaStationHorizons(fixture().manifest,fixture().bodies,now).total.stationHorizonProbes,8);
});
test('station-only census refuses altered original bytes and excludes products durable after decision',()=>{
 const f=fixture();
 f.manifest.products[0].durableReadbackUtc='2026-12-20T00:00:01.000Z';
 const r=censusNoaaStationHorizons(f.manifest,f.bodies,now);
 assert.equal(r.total.stationHorizonProbes,8);assert.equal(r.total.wholeProductTimeCandidates,0);
 assert.equal(r.total.boundedDecodedSegments,0);assert.equal(r.total.metarTimeCandidates,4);
 assert.throws(()=>censusNoaaStationHorizons(f.manifest,{...f.bodies,taf:Buffer.from('[]')},now),/SHA/);
 assert.throws(()=>censusNoaaStationHorizons(f.manifest,f.bodies,new Date('invalid')),/decision clock/);
});
