#!/usr/bin/env node
// E04: original-source BTS six-origin census, separate from national reservoir.
// Counts only schedule/identity validity, never selects by labels or writes PNRs.
import {writeFileSync} from 'node:fs';
import {loadPublicCsv} from '../server/ml/model.mjs';
import {MONTHS,HUBS,role} from './export-pilot-e04-month.mjs';

async function main() {
 const [month,source,expectedSha,out]=process.argv.slice(2);
 const split=role(month); // protected month refusal before disk or provider access
 if(!MONTHS.includes(month)||
    !source?.endsWith('/bts_'+month.replace('-','_')+'.csv')||
    !/^[0-9a-f]{64}$/.test(expectedSha??'')||!out?.endsWith('.json'))
   throw Error('E04 exact month/source/hash/output required');
 // The loader streams all original eligible source rows, and counts origin
 // identities before any national reservoir selection. Its one-row reservoir
 // is thrown away; no model fitting, historical targets or private schedules
 // are emitted as artifacts.
 const {audit,sources}=await loadPublicCsv([source],{
  selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',
  sampleFraction:1,maxRows:1,includeResearchFeatures:false,
  sealedOutcomeFrom:'2026-04-01',
  originHubCensus:{hubs:HUBS,maxDistinct:1000000}
 });
 const c=audit.originHubCensus,s=sources[0];
 if(!c||s.sha256!==expectedSha||s.expectedMonth!==month||
    audit.outcomeSelectionPerformed!==false||
    c.countedBeforeSampling!==true||c.sourceOutcomeSelectionPerformed!==false||
    c.originHubs.join('|')!==HUBS.join('|')||
    c.eligibleOriginalHubRows>audit.scheduleIdentityEligible||
    c.distinctOriginalHubIdentities+c.repeatedOriginalHubRows!==c.eligibleOriginalHubRows||
    c.sourceAsOfReceiptVerified!==false||c.allProviderSourcesCovered!==false)
   throw Error('E04 original-source eligible origin hub census not conserved');
 const report={
  schema:'travnr-e04-full-original-bts-origin-hub-census-v1',
  month,split,sourceSha256:s.sha256,originalSourceRowsScanned:s.rawRows,
  nationallyEligibleSourceRows:audit.scheduleIdentityEligible,
  originHubCensus:c,sourceSelectionUsesLabels:false,
  originalBtsSourceIdentityCensusEstablished:true,
  fullAllProviderScheduleCensusEstablished:false,
  historicalReceiverClockVerified:false,independentOutcomeVerified:false,
  customerReady:false,promotionAllowed:false,
 };
 writeFileSync(out,JSON.stringify(report,null,2)+'\n',{flag:'wx',mode:0o600});
 console.log('E04_ORIGIN_CENSUS_MONTH',month,JSON.stringify({
   rawHubRows:c.eligibleOriginalHubRows,distinctHubIdentities:c.distinctOriginalHubIdentities,
   repeatedHubRows:c.repeatedOriginalHubRows,sourceSha256:expectedSha
 }));
}
if(process.argv[1]&&new URL('file://'+process.argv[1]).href===import.meta.url)
 await main();
