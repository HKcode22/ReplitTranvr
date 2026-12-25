import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {reviewNoaaForSchedule,reviewNoaaAtScheduleClock} from '../server/ml/noaa-shadow-join.mjs';
import {prospectiveObservation} from '../server/ml/prospective-observation.mjs';
import {createOriginalReceiptWriter} from '../server/live/source-receipt.mjs';
import {auditFlightWeatherAtCutoffs,auditFlightScheduleVersions,auditFlightWeatherInventory,selectWeatherInventoryProduct,flightWeatherHorizonPlan,selectFlightReceiptAtCutoff} from '../scripts/audit-flight-weather-cutoffs.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const now=new Date('2026-12-20T00:00:00Z');
const canonicalRow=v=>Array.isArray(v)?
 '['+v.map(canonicalRow).join(',')+']':
 v&&typeof v==='object'?
 '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonicalRow(v[k])).join(',')+'}':
 JSON.stringify(v);
const rowSha=v=>sha(Buffer.from(canonicalRow(v),'utf8'));
const manual=(time='2026-12-19T23:59:50Z',kind='MANUAL_OPERATOR_ENTRY',departure='2026-12-20T06:00:00Z')=>
 prospectiveObservation({schema:'travnr-pilot-schedule-capture-v1',sourceKind:kind,
 flight:{operatingCarrier:'AA',flightNumber:'1234',origin:'STL',dest:'BOS',
  scheduledDepartureUtc:departure}},new Date(time));
function fixtures(){
 const taf=Buffer.from(JSON.stringify([{icaoId:'KSTL',
  issueTime:'2026-12-19T23:00:00Z',
  validTimeFrom:'2026-12-19T23:30:00Z',validTimeTo:'2026-12-20T11:00:00Z',
  rawTAF:'TEST ORIGINAL'}]));
 const metar=Buffer.from(JSON.stringify([{icaoId:'KSTL',
  obsTime:'2026-12-19T22:30:00Z',receiptTime:'2026-12-19T22:31:00Z',
  rawOb:'TEST METAR'}]));
 const start='2026-12-19T23:59:59.100Z',end='2026-12-19T23:59:59.300Z',durable='2026-12-19T23:59:59.700Z';
 const product=(name,raw,row)=>({product:name,status:'ORIGINAL_FETCHED_RESEARCH_ONLY',
  originalFile:name+'.json',originalBodySha256:sha(raw),originalBytes:raw.length,
  originalBytesVerifiedAfterFsync:true,fetchedStartedUtc:start,fetchedFinishedUtc:end,
  durableReadbackUtc:durable,rows:[{stationIcao:'KSTL',originalRowSha256:rowSha(JSON.parse(raw.toString('utf8'))[0]),
    clockCandidate:true,asOfFlightEligible:false,airlineScheduleAuthenticated:false,
    externalPayloadAuthenticationVerified:false,sourceRightsCommercialVerified:false,...row}]});
 const manifest={schema:'travnr-pilot-noaa-research-originals-v1',
  status:'PROSPECTIVE_PUBLIC_SOURCE_CUSTODY_ONLY_NO_MODEL',
  provider:'NOAA_AWC_EXISTING_PUBLIC_SOURCE',
  customerReady:false,promotionAllowed:false,flightRecordsBound:0,
  qualifiedTMinusPredictions:0,operatingFlightAssociationVerified:false,
  sourceIssueClocksAuthenticatedIndependently:false,products:[
   product('taf',taf,{sourceIssuedUtc:'2026-12-19T23:00:00.000Z',
    observedAtUtc:null,upstreamReceiptUtc:null,
    validFromUtc:'2026-12-19T23:30:00.000Z',
    validUntilUtc:'2026-12-20T11:00:00.000Z',
    clockAssessment:'TAF_BOUNDED_PROVIDER_CLOCK_CANDIDATE'}),
   product('metar',metar,{sourceIssuedUtc:null,
    observedAtUtc:'2026-12-19T22:30:00.000Z',
    upstreamReceiptUtc:'2026-12-19T22:31:00.000Z',
    validFromUtc:null,validUntilUtc:null,
    clockAssessment:'METAR_OBSERVATION_AND_UPSTREAM_RECEIPT_CANDIDATE'})]};
 return {manifest,bodies:{taf,metar}};
}
const T=Date.parse('2026-12-19T23:59:59Z'),D=Date.parse('2026-12-20T06:00:00Z');
const args=['AA1234','2026-12-20','STL','BOS'];
const path='/flights/number/AA1234/2026-12-20?dateLocalRole=Departure&withAircraftImage=false&withLocation=false';
const flight={number:'AA1234',airline:{iata:'AA',icao:'AAL'},
 departure:{airport:{iata:'STL',countryCode:'US',timeZone:'America/Chicago'},scheduledTime:{utc:'2026-12-20 06:00Z'}},
 arrival:{airport:{iata:'BOS',countryCode:'US',timeZone:'America/New_York'},scheduledTime:{utc:'2026-12-20 08:00Z'}}};
function local(fn){const root=mkdtempSync(join(tmpdir(),'pilot-cutoff-pair-'));try{fn(root)}finally{rmSync(root,{recursive:true,force:true})}}
function save(root,at=T,rows=[flight]){
 return createOriginalReceiptWriter(root,()=>at)({provider:'apimarket',kind:'flight',path,status:200,
  requestedAt:at-2,receivedAt:at-1,body:Buffer.from(JSON.stringify(rows))});
}
function audit(root,r,f,at=D){return auditFlightWeatherAtCutoffs(root,r.receiptId,args,f.manifest,f.bodies,{at})}
test('actual original writer and weather original verification at exact T6/T2 cutoffs',()=>local(root=>{
 const f=fixtures(),a=audit(root,save(root),f);
 assert.equal(a.horizons.length,2);
 assert.equal(a.horizons[0].cutoffUtc,'2026-12-20T00:00:00.000Z');
 assert.equal(a.horizons[1].cutoffUtc,'2026-12-20T04:00:00.000Z');
 assert.equal(a.horizons[0].tafWholeProductCandidates,1);
 assert.equal(a.horizons[0].metarObservationCandidates,1);
 assert.equal(a.horizons[1].tafWholeProductCandidates,1);
 assert.equal(a.horizons[1].metarObservationCandidates,0);
 assert.equal(a.actualPredictionsIssued,0);assert.equal(a.customerReady,false);
}));
test('late original airline schedule cannot be backfilled and future cutoff is not evaluated',()=>local(root=>{
 const f=fixtures(),r=save(root,T+2000);
 const a=audit(root,r,f,Date.parse('2026-12-20T00:10:00Z'));
 assert.equal(a.horizons[0].status,'AIRLINE_ORIGINAL_AFTER_CUTOFF');
 assert.equal(a.horizons[1].status,'CUTOFF_NOT_REACHED');
 assert.equal(a.horizons[0].tafWholeProductCandidates,0);
}));
test('weather written after T6 cutoff cannot be borrowed from T2; bad original bytes refuse',()=>local(root=>{
 const f=fixtures(),r=save(root);
 f.manifest.products[0].durableReadbackUtc='2026-12-20T00:00:01.000Z';
 const a=audit(root,r,f);
 assert.equal(a.horizons[0].weatherSelection.taf,'BODY_NOT_AVAILABLE_AT_DECISION');
 assert.equal(a.horizons[0].tafWholeProductCandidates,0);
 assert.equal(a.horizons[1].tafWholeProductCandidates,1);
 f.bodies.taf=Buffer.from('[]');assert.throws(()=>audit(root,r,f),/SHA/);
}));
test('duplicate original schedule never joins even with valid weather',()=>local(root=>{
 const a=audit(root,save(root,T,[flight,flight]),fixtures());
 assert.equal(a.status,'HOLD_NO_UNIQUE_ORIGINAL_SCHEDULE');assert.deepEqual(a.horizons,[]);
 assert.equal(a.qualifiedTMinusPredictions,0);
}));

test('bounded original TAF segment is counted separately from whole product and overlapping TEMPO abstains',()=>local(root=>{
 const f=fixtures(),r=save(root),p=f.manifest.products[0];
 const raw=JSON.parse(f.bodies.taf.toString('utf8'))[0];
 const lo=Date.parse(raw.validTimeFrom)/1000,hi=Date.parse(raw.validTimeTo)/1000;
 raw.validTimeFrom=lo;raw.validTimeTo=hi;
 raw.fcsts=[{timeFrom:lo,timeTo:hi,fcstChange:null,wspd:12,visib:'6+'}];
 function replaceBody(){
  f.bodies.taf=Buffer.from(JSON.stringify([raw]));
  p.originalBytes=f.bodies.taf.length;p.originalBodySha256=sha(f.bodies.taf);
  p.rows[0].originalRowSha256=rowSha(raw);
 }
 replaceBody();
 const a=audit(root,r,f);
 assert.equal(a.horizons[0].boundedTafSegmentCandidates,1);
 assert.equal(a.horizons[1].boundedTafSegmentCandidates,1);
 assert.equal(a.qualifiedDynamicModelFeatures,0);
 raw.fcsts.push({timeFrom:D/1000-1800,timeTo:D/1000+1800,fcstChange:'TEMPO'});
 replaceBody();
 const b=audit(root,r,f);
 assert.equal(b.horizons[0].tafWholeProductCandidates,1);
 assert.equal(b.horizons[0].boundedTafSegmentCandidates,0);
 assert.equal(b.horizons[0].tafSegmentStatus,'ACTIVE_TEMPORARY_OR_PROBABILITY_OVERLAY');
}));
test('legacy manual and shared schedule clock review retain distinct provenance wording',()=>{
 const f=fixtures(),m=manual();
 const a=reviewNoaaForSchedule(m,f.manifest,now);
 const b=reviewNoaaAtScheduleClock({origin:'STL',availableAtUtc:m.observedAtUtc,
  scheduledDepartureUtc:m.flight.scheduledDepartureUtc},f.manifest,now);
 assert.equal(a.manualScheduleOnly,true);assert.match(a.note,/manual or synthetic/);
 assert.equal(Object.hasOwn(b,'manualScheduleOnly'),false);assert.doesNotMatch(b.note,/manual or synthetic/);
 assert.equal(a.tafWholeProductValidityCandidates,b.tafWholeProductValidityCandidates);
});

function destinationFixture(f,{validUntil='2026-12-20T09:00:00Z',late=false}={}){
 for(const p of f.manifest.products){
  const raw=JSON.parse(f.bodies[p.product].toString('utf8'))[0];
  raw.icaoId='KBOS';p.rows[0].stationIcao='KBOS';
  if(p.product==='taf'){
   raw.validTimeTo=validUntil;p.rows[0].validUntilUtc=new Date(validUntil).toISOString();
   const lo=Date.parse(raw.validTimeFrom)/1000,hi=Date.parse(validUntil)/1000;
   raw.validTimeFrom=lo;raw.validTimeTo=hi;
   raw.fcsts=[{timeFrom:lo,timeTo:hi,fcstChange:null,wspd:12,visib:'6+'}];
  }
  f.bodies[p.product]=Buffer.from(JSON.stringify([raw]));
  p.originalBytes=f.bodies[p.product].length;
  p.originalBodySha256=sha(f.bodies[p.product]);p.rows[0].originalRowSha256=rowSha(raw);
  if(late)p.durableReadbackUtc='2026-12-20T00:00:01.000Z';
 }
 return f;
}
test('destination TAF at scheduled arrival and destination METAR at departure cutoff remain separate from origin',()=>local(root=>{
 const a=audit(root,save(root),destinationFixture(fixtures()));
 const h=a.horizons[0];
 assert.equal(h.tafWholeProductCandidates,0);
 assert.equal(h.destinationWeather.stationIcao,'KBOS');
 assert.equal(h.destinationWeather.forecastValidityTargetUtc,'2026-12-20T08:00:00.000Z');
 assert.equal(h.destinationWeather.tafWholeProductCandidates,1);
 assert.equal(h.destinationWeather.boundedTafSegmentCandidates,1);
 assert.equal(h.destinationWeather.metarObservationCandidates,1);
 assert.equal(a.horizons[1].destinationWeather.metarObservationCandidates,0);
 assert.equal(a.qualifiedDynamicModelFeatures,0);assert.equal(a.customerReady,false);
}));
test('destination validity at departure alone is insufficient',()=>local(root=>{
 const a=audit(root,save(root),destinationFixture(fixtures(),{validUntil:'2026-12-20T07:00:00Z'}));
 assert.equal(a.horizons[0].destinationWeather.tafWholeProductCandidates,0);
 assert.equal(a.horizons[0].destinationWeather.boundedTafSegmentCandidates,0);
}));
test('destination TAF validity end is exclusive and post-cutoff receipt cannot be backfilled',()=>local(root=>{
 const r=save(root);
 const ended=audit(root,r,destinationFixture(fixtures(),{validUntil:'2026-12-20T08:00:00Z'}));
 assert.equal(ended.horizons[0].destinationWeather.tafWholeProductCandidates,0);
 const late=audit(root,r,destinationFixture(fixtures(),{late:true}));
 assert.equal(late.horizons[0].destinationWeather.weatherSelection.taf,'BODY_NOT_AVAILABLE_AT_DECISION');
 assert.equal(late.horizons[0].destinationWeather.tafWholeProductCandidates,0);
 assert.equal(late.horizons[1].destinationWeather.tafWholeProductCandidates,1);
}));

test('fixed reference cutoffs select only latest then-available original; later revision cannot backfill T6',()=>local(root=>{
 const early=save(root),later=save(root,Date.parse('2026-12-20T01:00:00Z'),[
  {...flight,departure:{...flight.departure,scheduledTime:{utc:'2026-12-20 07:00Z'}}}]);
 const f=fixtures(),a=auditFlightScheduleVersions(root,[early.receiptId,later.receiptId],args,f.manifest,f.bodies,{at:D});
 assert.equal(a.horizons[0].status,'UNCHANGED_RETAINED_VERSION_RESEARCH_ONLY');
 assert.equal(a.horizons[0].originalsAvailable,1);
 assert.equal(a.horizons[1].cutoffUtc,'2026-12-20T04:00:00.000Z');
 assert.equal(a.horizons[1].status,'SCHEDULE_REVISION_HOLD_AT_FIXED_REFERENCE_CUTOFF');
 assert.equal(a.horizons[1].weatherReplay,null);assert.equal(a.customerReady,false);
 assert.throws(()=>auditFlightScheduleVersions(root,[later.receiptId,early.receiptId],args,f.manifest,f.bodies,{at:D}),/earliest/);
}));
test('latest unqualified or tied original cannot be rescued by older unique schedule',()=>local(root=>{
 const early=save(root),late=save(root,Date.parse('2026-12-20T01:00:00Z'),[flight,flight]);
 const f=fixtures();
 const run=ids=>auditFlightScheduleVersions(root,ids,args,f.manifest,f.bodies,{at:D});
 assert.equal(run([early.receiptId,late.receiptId]).horizons[1].status,'LATEST_ORIGINAL_SCHEDULE_UNQUALIFIED');
 const tie=save(root,Date.parse('2026-12-20T01:00:00Z'));
 assert.equal(run([early.receiptId,late.receiptId,tie.receiptId]).horizons[1].status,'AMBIGUOUS_LATEST_RECEIPT_CLOCK');
 assert.throws(()=>run([early.receiptId,early.receiptId]),/Unique bounded/);
}));

function laterWeather({missingTaf=false}={}){
 const f=fixtures();
 for(const p of f.manifest.products){
  p.fetchedStartedUtc='2026-12-20T03:55:00.000Z';
  p.fetchedFinishedUtc='2026-12-20T03:55:01.000Z';
  p.durableReadbackUtc='2026-12-20T03:55:02.000Z';
  if(p.product==='metar'){
   const raw=JSON.parse(f.bodies.metar)[0];
   raw.obsTime='2026-12-20T03:30:00Z';raw.receiptTime='2026-12-20T03:31:00Z';
   p.rows[0].observedAtUtc='2026-12-20T03:30:00.000Z';p.rows[0].upstreamReceiptUtc='2026-12-20T03:31:00.000Z';
   f.bodies.metar=Buffer.from(JSON.stringify([raw]));
   p.originalBytes=f.bodies.metar.length;p.originalBodySha256=sha(f.bodies.metar);p.rows[0].originalRowSha256=rowSha(raw);
  }
  if(p.product==='taf'&&missingTaf){
   p.status='SOURCE_UNAVAILABLE';p.rows=[];p.originalFile=null;p.originalBytesVerifiedAfterFsync=false;
   p.durableReadbackUtc=null;delete f.bodies.taf;
  }
 }
 return f;
}
test('separate original NOAA captures preserve T6 and admit newer T2 METAR only at T2',()=>local(root=>{
 const early=fixtures(),late=laterWeather(),receipt=save(root);
 const a=auditFlightWeatherInventory(root,[receipt.receiptId],args,[early,late],{at:D});
 assert.equal(a.horizons.length,2);
 const [h6,h2]=a.horizons.map(h=>h.weatherReplay.products.metar);
 assert.equal(h6.originalBodySha256,early.manifest.products[1].originalBodySha256);
 assert.equal(h2.originalBodySha256,late.manifest.products[1].originalBodySha256);
 assert.equal(h6.availableOriginals,1);assert.equal(h2.availableOriginals,2);
 assert.equal(h6.originTimeCandidates,1);assert.equal(h2.originTimeCandidates,1);
 assert.equal(a.qualifiedTMinusPredictions,0);assert.equal(a.customerReady,false);
 const r=auditFlightWeatherInventory(root,[receipt.receiptId],args,[late,early],{at:D});
 assert.deepEqual(r,a);
}));
test('unorderable missing TAF holds only TAF; no fallback, METAR and original denominator retained',()=>local(root=>{
 const a=auditFlightWeatherInventory(root,[save(root).receiptId],args,[fixtures(),laterWeather({missingTaf:true})],{at:D});
 for(const h of a.horizons){
  assert.equal(h.weatherReplay.products.taf.status,'UNORDERED_MISSING_PRODUCT_ATTEMPT_HOLD');
  assert.equal(h.weatherReplay.products.taf.originTimeCandidates,0);
  assert.equal(h.weatherReplay.products.metar.originTimeCandidates,1);
 }
 assert.equal(a.weatherOriginals.originalFiles,3);
 assert.equal(a.customerReady,false);
}));
test('tied or overlapping requests cannot rescue older weather; invalid bytes and scope hold',()=>local(root=>{
 const e=fixtures(),l=laterWeather(),id=save(root).receiptId;
 const run=b=>auditFlightWeatherInventory(root,[id],args,b,{at:D});
 const a=run([e,l,l]);
 assert.equal(a.horizons[0].weatherReplay.products.metar.originTimeCandidates,1);
 assert.equal(a.horizons[1].weatherReplay.products.metar.status,'AMBIGUOUS_LATEST_PRODUCT_REQUEST_HOLD');
 const overlap=laterWeather();overlap.manifest.products[1].fetchedStartedUtc='2026-12-19T23:59:59.200Z';
 // Make this earlier-overlapping METAR internally unqualified but still original bytes.
 const p=overlap.manifest.products[1];p.rows[0].clockCandidate=false;p.rows[0].clockAssessment='METAR_UNQUALIFIED_CLOCK_OR_STATION';
 assert.equal(run([e,overlap]).horizons[1].weatherReplay.products.metar.status,'AMBIGUOUS_LATEST_PRODUCT_REQUEST_HOLD');
 const bad=laterWeather();bad.bodies.metar=Buffer.from('[]');assert.throws(()=>run([e,bad]),/SHA/);
 const wrong=fixtures();wrong.manifest.schema='travnr-pilot-noaa-research-originals-v2';
 wrong.manifest.requestedStations=['KSTL','KBOS','KORD','KATL','KDEN','KDFW','KLAX'];
 assert.throws(()=>run([e,wrong]),/scope differs/);
 assert.throws(()=>run([]),/One to eight/);
}));
test('fixed original schedule revision still blocks T2 weather inventory',()=>local(root=>{
 const early=save(root),late=save(root,Date.parse('2026-12-20T01:00:00Z'),[
  {...flight,departure:{...flight.departure,scheduledTime:{utc:'2026-12-20 07:00Z'}}}]);
 const a=auditFlightWeatherInventory(root,[early.receiptId,late.receiptId],args,[fixtures(),laterWeather()],{at:D});
 assert.equal(a.horizons[0].status,'UNCHANGED_RETAINED_VERSION_RESEARCH_ONLY');
 assert.equal(a.horizons[1].status,'SCHEDULE_REVISION_HOLD_AT_FIXED_REFERENCE_CUTOFF');
 assert.equal(a.horizons[1].weatherReplay,null);
}));

test('ordered later NOAA failure cannot erase earlier original; later cutoff holds without fallback',()=>local(root=>{
 const e=fixtures(),l=laterWeather({missingTaf:true});
 l.manifest.attemptClockPolicy='LOCAL_ATTEMPT_CLOCKS_V1';
 const p=l.manifest.products[0];p.originalBodySha256=null;p.originalBytes=0;
 const r=auditFlightWeatherInventory(root,[save(root).receiptId],args,[e,l],{at:D});
 assert.equal(r.horizons[0].weatherReplay.products.taf.originTimeCandidates,1);
 assert.equal(r.horizons[1].weatherReplay.products.taf.status,'LATEST_OBSERVED_MISSING_PRODUCT_ATTEMPT_HOLD');
 assert.equal(r.horizons[1].weatherReplay.products.taf.availableOriginals,1);
 assert.equal(r.horizons[1].weatherReplay.products.metar.originTimeCandidates,1);
 assert.equal(r.customerReady,false);
 p.fetchedFinishedUtc='2026-12-20T03:54:00.000Z';
 assert.throws(()=>auditFlightWeatherInventory(root,[save(root).receiptId],args,[e,l],{at:D}),/attempt clock/);
}));
test('ordered missing attempt crossing cutoff holds; later non-overlapping original supersedes it',()=>{
 const original=fixtures(),failed=laterWeather({missingTaf:true}),next=laterWeather();
 failed.manifest.attemptClockPolicy='LOCAL_ATTEMPT_CLOCKS_V1';
 const p=failed.manifest.products[0];
 p.fetchedStartedUtc='2026-12-20T03:50:00.000Z';p.fetchedFinishedUtc='2026-12-20T03:52:00.000Z';
 const entries=[original,failed,next];
 assert.equal(selectWeatherInventoryProduct(entries,'taf',Date.parse('2026-12-20T03:51:00Z')).status,'LATEST_OBSERVED_MISSING_PRODUCT_ATTEMPT_HOLD');
 assert.equal(selectWeatherInventoryProduct(entries,'taf',Date.parse('2026-12-20T04:00:00Z')).index,2);
});

test('explicit all-horizons plan keeps legacy T6/T2 and adds exact T24/T90',()=>{
 assert.deepEqual(flightWeatherHorizonPlan(D).map(x=>x.horizon),['T_MINUS_6','T_MINUS_2']);
 assert.deepEqual(flightWeatherHorizonPlan(D,true),[
  {horizon:'T_MINUS_24',cutoff:D-1440*60000},{horizon:'T_MINUS_6',cutoff:D-360*60000},
  {horizon:'T_MINUS_2',cutoff:D-120*60000},{horizon:'T_MINUS_90',cutoff:D-90*60000}
 ]);
 assert.throws(()=>flightWeatherHorizonPlan(D,'true'),/Invalid horizon/);
});
test('all-horizons single original does not backfill T24 and does not evaluate future T90',()=>local(root=>{
 const f=fixtures(),r=save(root);
 const a=auditFlightWeatherAtCutoffs(root,r.receiptId,args,f.manifest,f.bodies,{at:Date.parse('2026-12-20T04:10:00Z'),allHorizons:true});
 assert.equal(a.horizons.length,4);
 assert.equal(a.horizons[0].status,'AIRLINE_ORIGINAL_AFTER_CUTOFF');
 assert.equal(a.horizons[0].tafWholeProductCandidates,0);
 assert.equal(a.horizons[3].cutoffUtc,'2026-12-20T04:30:00.000Z');
 assert.equal(a.horizons[3].status,'CUTOFF_NOT_REACHED');
 assert.equal(a.actualPredictionsIssued,0);assert.equal(a.customerReady,false);
}));
test('all-horizons fixed schedule revision between T120 and T90 cannot rewrite earlier horizon',()=>local(root=>{
 const early=save(root),late=save(root,Date.parse('2026-12-20T04:15:00Z'),[
  {...flight,departure:{...flight.departure,scheduledTime:{utc:'2026-12-20 07:00Z'}}}]);
 const f=fixtures(),a=auditFlightScheduleVersions(root,[early.receiptId,late.receiptId],args,f.manifest,f.bodies,{at:D,allHorizons:true});
 assert.equal(a.horizons[0].status,'NO_ORIGINAL_AVAILABLE_AT_REFERENCE_CUTOFF');
 assert.equal(a.horizons[2].status,'UNCHANGED_RETAINED_VERSION_RESEARCH_ONLY');
 assert.equal(a.horizons[3].status,'SCHEDULE_REVISION_HOLD_AT_FIXED_REFERENCE_CUTOFF');
 assert.equal(a.horizons[3].weatherReplay,null);
 assert.equal(a.qualifiedTMinusPredictions,0);assert.equal(a.customerReady,false);
}));
test('all-horizons inventory admits new original weather at T90 only',()=>local(root=>{
 const early=fixtures(),late=laterWeather(),receipt=save(root);
 for(const p of late.manifest.products){
  p.fetchedStartedUtc='2026-12-20T04:20:00.000Z';
  p.fetchedFinishedUtc='2026-12-20T04:20:01.000Z';
  p.durableReadbackUtc='2026-12-20T04:20:02.000Z';
 }
 const a=auditFlightWeatherInventory(root,[receipt.receiptId],args,[early,late],{at:D,allHorizons:true});
 assert.equal(a.horizons[0].weatherReplay,null);
 const h2=a.horizons[2].weatherReplay.products.metar,h90=a.horizons[3].weatherReplay.products.metar;
 assert.equal(h2.originalBodySha256,early.manifest.products[1].originalBodySha256);
 assert.equal(h90.originalBodySha256,late.manifest.products[1].originalBodySha256);
 assert.equal(h90.originTimeCandidates,1);
 assert.equal(h2.availableOriginals,1);assert.equal(h90.availableOriginals,2);
 assert.equal(a.qualifiedTMinusPredictions,0);assert.equal(a.customerReady,false);
}));

test('completed overlapping flight requests cannot assert latest schedule; future receipts do not rewrite prior cutoff',()=>local(root=>{
 const early=save(root),at=Date.parse('2026-12-20T01:00:00Z');
 const overlap=createOriginalReceiptWriter(root,()=>at)({provider:'apimarket',kind:'flight',path,status:200,
  requestedAt:T-1,receivedAt:at-1,body:Buffer.from(JSON.stringify([flight]))});
 const f=fixtures(),run=ids=>auditFlightScheduleVersions(root,ids,args,f.manifest,f.bodies,{at:D,allHorizons:true});
 const a=run([early.receiptId,overlap.receiptId]);
 assert.equal(a.horizons[1].status,'UNCHANGED_RETAINED_VERSION_RESEARCH_ONLY');
 assert.equal(a.horizons[1].originalsAvailable,1);
 assert.equal(a.horizons[2].status,'OVERLAPPING_FLIGHT_RECEIPT_REQUESTS_HOLD');
 assert.equal(a.horizons[2].weatherReplay,null);assert.equal(a.horizons[2].originalsAvailable,2);
 const newer=save(root,Date.parse('2026-12-20T04:15:00Z'));
 const b=run([early.receiptId,overlap.receiptId,newer.receiptId]);
 assert.equal(b.horizons[2].status,'OVERLAPPING_FLIGHT_RECEIPT_REQUESTS_HOLD');
 assert.equal(b.horizons[3].status,'UNCHANGED_RETAINED_VERSION_RESEARCH_ONLY');
 assert.equal(b.horizons[3].originalsAvailable,3);assert.equal(b.customerReady,false);
 const inventory=auditFlightWeatherInventory(root,[early.receiptId,overlap.receiptId],args,[f,laterWeather()],{at:D,allHorizons:true});
 assert.equal(inventory.horizons[2].status,'OVERLAPPING_FLIGHT_RECEIPT_REQUESTS_HOLD');
 assert.equal(inventory.horizons[2].weatherReplay,null);
}));
test('flight receipt selector refuses inverted or missing request clocks',()=>{
 const r={originalRequestedAtUtc:new Date(T-2).toISOString(),assessedAtOriginalDurableClock:new Date(T).toISOString()};
 assert.equal(selectFlightReceiptAtCutoff([r],T).selected,r);
 assert.equal(selectFlightReceiptAtCutoff([r],T-1).selected,null);
 assert.throws(()=>selectFlightReceiptAtCutoff([{...r,originalRequestedAtUtc:new Date(T+1).toISOString()}],T),/ordering clocks/);
 assert.throws(()=>selectFlightReceiptAtCutoff([{...r,originalRequestedAtUtc:undefined}],T),/ordering clocks/);
});
