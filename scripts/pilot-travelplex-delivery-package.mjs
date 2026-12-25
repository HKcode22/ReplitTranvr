#!/usr/bin/env node
// Release handoff generated only from real LOCAL historical-model/synthetic-advisor CI.
// It never fetches provider/customer data, activates alerts or changes a booking.
import {readFileSync,mkdirSync,openSync,writeFileSync,closeSync,fsyncSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export const DEADLINE={local:'Monday December 28 2026, 11:59 PM America/Los_Angeles (PST)',
 utc:'2026-12-29T07:59:00Z'};
const requireEvidence=(yes,why)=>{
 if(!yes)throw Error('TRAVELPLEX_DELIVERY_EVIDENCE_REFUSED: '+why);
};
export function makeTravelplexHandoff(preview,proof,{sha=null}={}){
 requireEvidence(sha===null||typeof sha==='string'&&/^[a-f0-9]{40}$/.test(sha),
  'Exact original pilot code SHA');
 requireEvidence(preview?.status==='PILOT_PREVIEW_PASS'&&preview.modelVerified===true&&
  preview.modelRunId===50011607358&&preview.liveProvider===false&&
  preview.scoring==='HISTORICAL_ONLY'&&preview.agencyPreview==='SYNTHETIC_ONLY',
  'Verified registered historical-model HTTP preview');
 requireEvidence(proof?.status==='SUNDAY_PROOF_PASS_IN_LOCAL_NODE_SERVER'&&
  proof.scope==='SUNDAY_SYNTHETIC_PILOT_ONLY'&&proof.customerReady===false&&
  proof.replitRunButtonSelectionVerified===false,'Real local synthetic-only service');
 const b=proof.booking,m=proof.model,a=proof.travelplexShadow;
 requireEvidence(b?.status==='PASS'&&b.syntheticOnly===true&&
  b.realMailboxesConnected===false&&b.syntheticItineraries===2&&
  b.scheduledLegs===3&&b.duplicateIdempotent===true&&
  b.privateIndexRetained===false,'Private synthetic booking import/deduplication');
 requireEvidence(m?.status==='PASS'&&m.historicalOnly===true&&m.modelVerified===true&&
  m.trainingRunId===50011607358&&m.syntheticAgencyPreview===true&&
  m.sourceLinkedResearchScoreboard===true,'Original model/scoreboard provenance');
 requireEvidence(a?.status==='PASS_SYNTHETIC_HUMAN_ADVISOR_WORKFLOW_ONLY'&&
  a.fictionalPrioritizationCases===5&&a.fictionalSelectedForReview===1&&
  Number.isSafeInteger(a.advisorRulesOptionsChecked)&&a.advisorRulesOptionsChecked>=1&&
  a.everyTicketWaiverFareAndSeatRequiresHumanVerification===true&&
  a.realPartnerConsentOrDataConnected===false&&
  a.airlineChangesOrTravelerMessagesSent===false&&a.customerReady===false,
  'Five-case human advisor/rules check or customer authorization boundary');
 // Copy only allowlisted, non-personal fields, never raw email, PNR or model input.
 return {
  schema:'travnr-travelplex-internal-regression-handoff-v2',
  deadline:DEADLINE,exactPilotGitSha:sha,
  deliveryStatus:'VERIFIED_SYNTHETIC_DEMO_ONLY',
  customerReleaseStatus:'LIVE_CUSTOMER_HOLD',
  customerDeliverable:false,
  evidencePurpose:'INTERNAL_REGRESSION_ONLY',
  customerReady:false,liveCustomerTrialAuthorized:false,
  modelClass:'RETROSPECTIVE_RESEARCH_ONLY_NOT_LIVE_FORECAST',
  syntheticEvidence:{
   registeredModelSourceRun:50011607358,syntheticItineraries:2,
   scheduledLegs:3,fictionalAdvisorCases:5,fictionalAdvisorReviews:1,
   fictionalRulesOptions:a.advisorRulesOptionsChecked,bookingDeduplicationPassed:true,
   liveProviderUsed:false,realCustomerMailAccess:false,travelerMessagesSent:0,
   bookingsOrTicketChanges:0
  },
  remainingCustomerTrialDependencies:[
   'TravelPlex and traveler opt-in, privacy scope, data retention and permission',
   'Original permitted current airline schedules and operating-flight receipt at cutoff',
   'Licensed provider rights and proof of original event and durable source clocks',
   'Human advisor workflow, hosting/access/security and support acceptance',
   'Prospective independent outcome and actual advisor value evidence'
  ],
  noAutomaticAlerts:true,noAutomaticRebooking:true,noPaidSourceSpend:true,
  fallback:'Report LIVE_CUSTOMER_HOLD with actual verified evidence, missing real requirements and owner actions; internal regression evidence is not a customer deliverable'
 };
}
export function makeReadme(x){
 return '# TravelPlex — internal regression evidence, customer release HOLD\n\n'+
 '**Hard deadline:** '+x.deadline.local+' ('+x.deadline.utc+')\n\n'+
 '**Actual status:** '+x.deliveryStatus+'; **customerReady=false**. This does NOT authorize live prediction or a real traveler trial.\n\n'+
 '**Customer release:** LIVE_CUSTOMER_HOLD. This artifact is internal regression evidence, not a customer deliverable or acceptance milestone.\n\n'+
 '## Proven in the same GitHub Actions run\n\n'+
 '- Actual registered historical model HTTP response, two fictional itineraries, three fictional legs and duplicate-safe local import.\n'+
 '- Five synthetic advisor scenarios; one selected for human review; '+
 x.syntheticEvidence.fictionalRulesOptions+' fictional ticket/rules options all require agent verification.\n'+
 '- Zero traveler emails, zero new bookings, zero paid provider, no real customer data.\n\n'+
 '## Requirements still open for a real customer pilot\n\n'+
 x.remainingCustomerTrialDependencies.map(s=>'- '+s).join('\n')+'\n\n'+
 'Do not deliver this internal artifact as a substitute for real customer readiness. Partner-authorized live use requires separately verified permissions and operational source evidence. Do not silently change HOLD to GO on deadline day.\n';
}
function safeRead(p){const b=readFileSync(p);requireEvidence(b.length<=128*1024,
 'Oversize/unreviewed evidence input');return JSON.parse(b.toString('utf8'));}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.length!==5)throw Error('Usage: node scripts/pilot-travelplex-delivery-package.mjs preview.json synthetic.json NEW_DIR');
 const output=makeTravelplexHandoff(safeRead(process.argv[2]),safeRead(process.argv[3]),{
  sha:process.env.GITHUB_SHA??null});
 mkdirSync(process.argv[4]);
 for(const [n,c] of [
  ['TravelPlex-2026-12-28-internal-regression-status.json',JSON.stringify(output,null,2)+'\n'],
  ['TravelPlex-2026-12-28-internal-regression-handoff.md',makeReadme(output)]
 ]){
  const fd=openSync(resolve(process.argv[4],n),'wx',0o600);
  try{writeFileSync(fd,c);fsyncSync(fd)}finally{closeSync(fd);}
 }
 console.log('TRAVELPLEX_INTERNAL_SYNTHETIC_REGRESSION_RECEIPT_VERIFIED',
  output.deliveryStatus,'customerReady='+output.customerReady);
}
