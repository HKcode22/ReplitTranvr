#!/usr/bin/env node
// Source qualification matrix for 163 REAL saved combined team model features.
// NEVER infer model input column names imply full original 20M row coverage or
// live T2/T6 receiver custody. Pure saved metadata; no external provider call.
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {buildFeatureAtlas} from './report-combined-feature-atlas.mjs';

export const GROUP_RISK=Object.freeze({
 STATIC_SCHEDULE_NEEDS_ISSUED_VERSION:{
   class:'STATIC_BTS_SCHEDULE_FINAL_VERSION_PROXY',source:'BTS original monthly reported schedule',
   finding:'Final public BTS schedule available for retrospective research; independently archived airline publication version before T2/T6 NOT proven'},
 PAST_OUTCOME_SOURCE_NEEDS_PUBLICATION_CUTOFF:{
   class:'HISTORICAL_LABEL_PUBLICATION_TIME_REQUIRED',source:'Prior BTS historical flight outcomes',
   finding:'Previously completed flights must be published and durably available before scored flight cutoff; future/newer monthly labels cannot be used'},
 SAME_DAY_OPERATOR_EVENTS_NEED_RECEIPTS:{
   class:'ACTUAL_OPERATION_RECEIPT_REQUIRED',source:'Other same-day flight event history',
   finding:'Avoid postdeparture same-day BTS outcomes and hypothetical source event times; require original provider receipt evidence'},
 AIRCRAFT_ASSIGNMENT_AND_PREV_LEG_NEEDS_ASOF:{
   class:'ACTUAL_AIRCRAFT_ID_AT_CUTOFF_MISSING',source:'Airline-assigned tail / previous leg / historical aircraft type',
   finding:'Final recorded BTS tail is not a T2 assigned aircraft, no aviation original + receiver proof for all expected flight rows'},
 INBOUND_OPERATING_TAIL_SCHEDULE_AND_STATUS_NEEDS_ASOF:{
   class:'INBOUND_LIVE_ASSIGNMENT_AND_RECEIPT_REQUIRED',source:'Assigned predecessor scheduled leg and its observed state',
   finding:'Only predeparture independently received predecessor plane/leg facts qualify; final flight rotations cannot be backdated'},
 FAA_ISSUED_ADVISORY_NEEDS_RECEIPT:{
   class:'PARTIAL_BTS_FAA_ORIGINAL_MATCH_3_HUBS_7_DAYS',source:'FAA ATCSCC original operational notices',
   finding:'A separate 14,764-flight 3-airport 7-day source study has 26 combined FAA/TAF fields. No demonstrated all-20m original FAA coverage or T2 receiver time for these exact saved v3 columns'},
 FAA_INBOUND_ORIGIN_ISSUED_ADVISORY_NEEDS_RECEIPT:{
   class:'INBOUND_FAA_LEG_AND_RECEIPT_REQUIRED',source:'FAA ATCSCC notices at predecessor origin',
   finding:'Needs original assigned predecessor identity + actual prior FAA notice published/received by cutoff'},
 NWS_SPC_ISSUED_SOURCE_NEEDS_RECEIPT:{
   class:'NWS_ISSUANCE_AND_RECEIPT_REQUIRED',source:'NOAA NWS/SPC advisories',
   finding:'Saved feature names and source builder exist, but project-wide matched-original value and receiver timing not certified'},
 NWS_SPC_INBOUND_ORIGIN_ISSUED_SOURCE_NEEDS_RECEIPT:{
   class:'INBOUND_NWS_ISSUANCE_AND_RECEIPT_REQUIRED',source:'NOAA NWS/SPC advisories at predecessor origin',
   finding:'Needs independently assigned previous leg + qualified advisory validity and receipt'},
 METAR_OBSERVATION_RECEIPT:{
   class:'PARTIAL_IEM_METAR_ORIGINAL_3_HUBS;_SIX_HUB_STUDY_PENDING',source:'IEM original archived METAR/ASOS observations',
   finding:'Prior original 3-airport 10-month weather study exists; 6-airport 10-month expansion source+fit CI pending. Historical archive retrieval today is not original 2025/26 receipt'},
 TAF_ISSUANCE_VALIDITY_AND_RECEIPT:{
   class:'PARTIAL_IEM_ISSUED_TAF_3_HUBS_7_DAYS',source:'IEM historical original issued aerodrome forecasts',
   finding:'14,764 BTS flights from 3 origins in seven April days were source-joined at horizon proxies; actual full 20m x 163 field validity/receipt not established'},
 SCHEDULE_SNAPSHOT_OR_TRAIN_HISTORY_PROXY:{
   class:'RETROSPECTIVE_SCHEDULE_BANK_SOURCE_ONLY',source:'Old BTS scheduled carrier/route counts, public calendar holiday proximity',
   finding:'Can build outcome-blind static data with older source rows; last-published same-day schedule and airline-issued time can still be revised'},
 TRAIN_ONLY_HISTORICAL_FLEET_PROXY:{
   class:'TRAIN_OLD_FLEET_PROPENSITY_NOT_ACTUAL_ASSIGNMENT',source:'Train-derived historical aircraft-family tendencies',
   finding:'Historical fleet tendency must not be mislabeled as a confirmed operating tail at T2/T6'},
 UNCLASSIFIED_SOURCE_PROVENANCE_BLOCKER:{
   class:'UNQUALIFIED_UNKNOWN_ORIGINAL_FEATURE',source:'Unknown model metadata',
   finding:'No as-of/use permission before original parser, source rights and receipt catalogued'}
});
const fail=(p,s)=>{if(!p)throw Error('PILOT_SAVED_163_SOURCE_QUALIFICATION_REFUSED: '+s)};
export function inspectSourceQualification(atlas){
 fail(atlas?.totalDistinctFieldNames===163&&atlas?.fields?.length===163&&
   atlas?.heads?.length===18,'All 18 saved metadata heads and 163 actual distinct field names required');
 const groups={};const rows=[];
 for(const field of atlas.fields){
  const risk=GROUP_RISK[field.group];
  fail(risk && field.name && Array.isArray(field.usedBy)&&field.usedBy.length,
    'Unknown or ungrouped saved model field '+field.name);
  groups[field.group]=(groups[field.group]||0)+1;
  rows.push({...field,readinessClass:risk.class,
    currentlyQualifiedForLiveT2Source:false,
    originalMatchedNonmissingRateAcross20m:null,
    providerReceiptBeforeOriginalFlightCutoffVerified:false});
 }
 fail(Object.values(groups).reduce((x,y)=>x+y,0)===163 &&
  Object.keys(groups).every(k=>GROUP_RISK[k]),
  'Unique feature grouping did not preserve exactly 163 original names');
 const versions=Object.fromEntries(['v2','v3'].map(v=>[v,atlas.heads.filter(x=>x.version===v)
  .map(x=>({horizonHours:x.horizonHours,target:x.target,
    features:x.featureColumnCount,groupCounts:x.sourceGroupCounts}))]));
 return {schema:'travnr-pilot-saved-163-source-qualification-inventory-v1',
  status:'EXACT_ARCHIVED_FEATURE_METADATA_AUDIT_NO_ASOF_ORIGINAL_SOURCE_CERTIFICATION',
  totalDistinctSourceModelFeatureNames:163,
  originalHeadMetadataCount:18,bySavedVersionAndHead:versions,
  sourceGroupCounts:groups,
  sourceGroupAssessment:Object.fromEntries(Object.entries(GROUP_RISK)
   .filter(([key])=>groups[key]).map(([key,v])=>[key,
    {...v,metadataFieldCount:groups[key]}])),
  allFields:rows,
  all20mBtsSourceRowsTrainedOnThis163FeatureMatrix:false,
  realRegisteredOriginalModelWeightsReplaced:false,
  perColumn20mHistoricalNonNullRatesMeasured:false,
  T2ReceiverQualifiedFieldsOn20mOriginalFlights:0,
  T2QualifiedOriginalFlightPopulationOn20mBtsRecords:0,
  note:'ZERO verified receiver-qualified on all 20m original BTS rows, NOT an assertion that all 163 inputs are always missing',
  dataScopeReference:{
   originalBTS34monthsRawRowsScanned:20002715,
   actualBTS34monthStaticStudySampleRows:800000,
   originalBTS34monthStaticTrainRows:563258,
   originalBTSFAA_IEM_TAF7dayOriginalDistinctFlights:14764,
   originalIEMMETARWeatherEarlier3AirportScope:true,
   authenticSixHubIEMWeatherCIComplete:false},
  productProofsNeeded:['Source original file URL/provider bytes SHA and rights',
   'Per-leg source identity and original scheduled version',
   'Issued/observed-at, published-at, received-at, durable-at <= cutoff',
   'Valid airport/time and original observed/forecast segment',
   'Actual nonmissing source feature coverage per horizon/month/airport',
   'Later untouched chronological outcomes, calibration and reviewer benefit'],
  qualifiesForLiveCustomerPrediction:false,noFlightPrivateRowsOrNewProviderFetch:true};
}
const esc=s=>String(s).replace(/\|/g,'\\|').replace(/[\r\n]/g,' ');
export function readinessMarkdown(q){
 fail(q.schema==='travnr-pilot-saved-163-source-qualification-inventory-v1',
  'Wrong source readiness report schema');
 const out=['# All original 163 LightGBM features: what is actually ready, what is not',
  '', '**Verified: saved input names and head membership only. Not verified: 163 columns actually present for 20 million originals at T−2/T−6 with real source receiver timestamps.**',
  '','This is an evidence review of the **existing teammate combined LightGBM v2/v3 saved model metadata**, not another arbitrary model with 163 trained columns. The source parser metadata and ZIP feature atlas were actually SHA-reviewed in the original pilot.',
  '','## Exact original source families','',
  '| Model feature group | Saved distinct feature names | Original source type | Is live T−2 qualified? |',
  '|---|---:|---|---|'];
 for(const [key,v] of Object.entries(q.sourceGroupAssessment))
  out.push('| `'+key+'` | '+v.metadataFieldCount+' | '+esc(v.source)+' | **No — original receiver and per-flight coverage not established** |');
 out.push('','**Total distinct feature names: '+q.totalDistinctSourceModelFeatureNames+'.** For example, the original v3 saved 2h and 6h model heads have 159 and 163 feature columns, respectively; the frozen v3 24h heads use 118. The number of columns is not evidence 20m flights were fitted on all of them.',
  '','## Why a new training run cannot automatically use all 163','',
  'The real [34-month BTS 800k sampled CPU study](PILOT_GENUINE_MULTIYEAR_RESULTS_AND_CI_TRIAGE.md) used nine source-clean static schedule feature families. The separate [21-month LGBM+CatBoost 1.14m train study](PILOT_GENUINE_MULTIYEAR_RESULTS_AND_CI_TRIAGE.md) used nine static features or 23 with older reference historical rates. The [seven-day FAA+IEM TAF match](PILOT_REAL_64_MODEL_RESULTS.md) had only 14,764 original flights and 26 FAA/TAF numeric proxies across three airports; they are not this saved 163-column matrix across the country.',
  '','Existing IEM METAR study covers three airports; a [six-hub original source expansion](PILOT_SIX_HUB_METAR_SOURCE_EXPANSION.md) is being tested separately. More weather files ≠ more correctly paired, receiver-qualified examples. Some recorded old aircraft, same-day operations and airline schedules are known only after flight; they must not silently be treated as T−2 input.',
  '','## Four practical qualification actions','',
  '1. Audit each original input name to its original source; reject target/postflight/receiver time-travel. Original full list remains [here](PILOT_ALL_163_SAVED_FEATURES.md).',
  '2. Measure date/airport/horizon/source nonmissing coverage on actual original flight joins. Preserve unknown as missing, not zero.',
  '3. Train source-specific validated branches using the same eligible flights and genuine source cutoffs. Use schedule-only fallback instead of inventing extra fields.',
  '4. Validate on a later reserved service period and compare against constant/static and the TravelPlex advisor workload; do not promote from an exposed April/June evaluation.',
  '',
  '## Each of the 163 model features, grouped by recorded source origin','',
  '| Exact original field | Original source group | Included in archived heads | Qualified as true live T2 source? |',
  '|---|---|---|---|');
 for(const x of q.allFields)
  out.push('| `'+x.name+'` | `'+x.group+'` | '+x.usedBy.join(', ')+' | **No original receiver proof** |');
 out.push('','No original source flight rows, personal customer records, trained weights, new paid provider calls or future outcomes were read to compile this inventory. The original published model feature metadata is the only source.');
 return out.join('\n')+'\n';
}
if(process.argv[1]&&new URL('file://'+process.argv[1]).href===import.meta.url){
 const out=process.argv[2];
 fail(out&&process.argv.length===3,'Usage: node scripts/audit-pilot-feature-readiness.mjs NEW_OUTPUT_DIR');
 const q=inspectSourceQualification(buildFeatureAtlas());
 mkdirSync(out);
 writeFileSync(join(out,'report.json'),JSON.stringify(q,null,2)+'\n',{flag:'wx'});
 writeFileSync(join(out,'report.md'),readinessMarkdown(q),{flag:'wx'});
 console.log('PILOT_163_SAVED_FEATURE_NAMES_SOURCE_QUALIFICATION_AUDIT_NO_LIVE_APPROVAL',
  JSON.stringify({unique:q.totalDistinctSourceModelFeatureNames,heads:q.originalHeadMetadataCount,
   groups:q.sourceGroupCounts,all20mReceiverQualified:false}));
}
