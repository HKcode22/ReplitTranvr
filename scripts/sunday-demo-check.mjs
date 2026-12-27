#!/usr/bin/env node
// One Sunday proof, entirely synthetic partner records plus live local historical HTTP.
// Never reads a customer's mailbox, writes production, publishes, or uses a paid source.
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
import {importEmail,readTrips} from '../server/booking/store.mjs';
import {CASES,rankReviewCases} from '../server/demo/decision-lab.mjs';
import {rulesCheck} from '../server/booking/rules-engine.mjs';
import {publicResult} from '../server/booking/rules-routes.mjs';
const ORIGIN='http://127.0.0.1:8800';
async function response(path){
 const r=await fetch(ORIGIN+path,{signal:AbortSignal.timeout(4000)});
 if(!r.ok)throw Error(path+' HTTP '+r.status);
 return r;
}
export async function sundayProof({origin=ORIGIN,fetcher=fetch}={}){
 if(origin!==ORIGIN)throw Error('Sunday proof only accepts local pilot 8800');
 const tmp=mkdtempSync(join(tmpdir(),'travnr-sunday-')),secret=randomBytes(32).toString('hex'),file=join(tmp,'bookings.json');
 const evidence={scope:'SUNDAY_SYNTHETIC_PILOT_ONLY',customerReady:false,
  booking:{syntheticOnly:true,realMailboxesConnected:false},
  model:{historicalOnly:true,trainingRunId:50011607358},
  replitRunButtonSelectionVerified:false};
 try{
  const email=readFileSync(new URL('../examples/itinerary-synthetic.eml',import.meta.url));
  const viewtrip=readFileSync(new URL('../examples/itinerary-viewtrip-synthetic.eml',import.meta.url));
  const one=importEmail(email,{secret,path:file}),dupe=importEmail(email,{secret,path:file});
  const two=importEmail(viewtrip,{secret,path:file});
  const all=readTrips(file);
  if(one.duplicate||!dupe.duplicate||two.duplicate||all.length!==2||
     all[0].flights.length!==1||all[1].flights.length!==2)
   throw Error('Local synthetic booking intake or idempotency failed');
  const encoded=JSON.stringify(all);
  for(const word of ['@','FAKE-PNR','passengerEmail','importedBodyHash'])
   if(encoded.includes(word))throw Error('Unexpected sensitive field in index');
  evidence.booking={...evidence.booking,status:'PASS',syntheticItineraries:2,scheduledLegs:3,
   duplicateIdempotent:true,privateIndexRetained:false};
  const get=async(path)=>{
   const r=await fetcher(origin+path,{signal:AbortSignal.timeout(4000)});
   if(!r.ok)throw Error(path+' HTTP '+r.status);return r;
  };
  const h=await (await get('/healthz')).json();
  if(h.service!=='travnr-independent-pilot'||h.modelVerified!==true||h.customerReady!==false)
   throw Error('Wrong or unverified HTTP service');
  const model=await (await get('/api/model-info')).json();
  if(model.verified!==true||model.runId!==50011607358||model.customerReady!==false||
     model.liveStatus!==false)throw Error('Wrong or unregistered historical model');
  const [home,agency,research]=await Promise.all(['/', '/agency-preview','/research'].map(async p=>(await get(p)).text()));
  if(!home.includes('Agency dashboard concept')||!agency.includes('SYNTHETIC ONLY')||
     !research.includes('What actually trained?')||!research.includes('0.163130'))
   throw Error('Public evidence/agency frontend missing');
  evidence.model={...evidence.model,status:'PASS',modelVerified:true,
   syntheticAgencyPreview:true,sourceLinkedResearchScoreboard:true};
  // One TravelPlex-style shadow walkthrough must exercise the human-advisor
  // decision/rules route as well as loading a webpage. All values are invented.
  const decision=rankReviewCases(CASES,2);
  if(decision.cases.length!==5||decision.reviewQueue.length!==1||
     decision.cases.some(c=>c.actionAuthorized||!c.existingMonitoringContinues||!c.nextStep)||
     decision.customerReady!==false||decision.riskOnly.join(',')==='B')
   throw Error('Five fictional advisor prioritization scenarios not safely handled');
  const fixture=JSON.parse(readFileSync(new URL('../examples/rules-check-synthetic.json',import.meta.url),'utf8'));
  const rules=rulesCheck(fixture.trip,fixture.check,fixture.asOf);
  if(!rules.ok)throw Error('Historical synthetic ticket-rule example did not execute');
  const checked=publicResult(rules.result);
  if(!checked.options.length||checked.options.some(o=>o.verdict!=='agent_must_verify'||
       o.money?.costToCompanyUsd!==null||o.pnrNotes?.length!==0)||
     checked.matchedWaiverIds?.length!==0||checked.federal?.refundRight!=='agent_must_verify')
   throw Error('Unverified waiver/fare/seat/rebooking was incorrectly presented as a confirmed customer option');
  evidence.travelplexShadow={
   status:'PASS_SYNTHETIC_HUMAN_ADVISOR_WORKFLOW_ONLY',
   fictionalPrioritizationCases:decision.cases.length,
   fictionalSelectedForReview:decision.reviewQueue.length,
   preemptiveAndRecoveryRoutingTested:true,
   advisorRulesOptionsChecked:checked.options.length,
   everyTicketWaiverFareAndSeatRequiresHumanVerification:true,
   realPartnerConsentOrDataConnected:false,
   incumbentStatusFeedCompared:false,
   airlineChangesOrTravelerMessagesSent:false,
   customerReady:false
  };
  evidence.status='SUNDAY_PROOF_PASS_IN_LOCAL_NODE_SERVER';
  return evidence;
 }finally{rmSync(tmp,{recursive:true,force:true})}
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href){
 try{console.log(JSON.stringify(await sundayProof(),null,2))}
 catch(e){console.error('SUNDAY_PROOF_FAIL: '+e.message);
  console.error('Requires a running Node pilot on 8800. For a temporary end-to-end check run npm run sunday:selftest; to keep the site open run npm run demo:public in a dedicated Shell. Replit Run-button selection is separate.');
  process.exitCode=1}
}
