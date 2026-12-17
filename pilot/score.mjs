#!/usr/bin/env node
// Human-review-only: no GDS, booking, airline, customer messaging or DB writes.
import { readFileSync } from 'node:fs';
import { MODEL_SCHEMA,normalizeFlight,probability } from './model.mjs';
if(process.argv.length!==4)throw new Error('Usage: node pilot/score.mjs PATH_TO_MODEL_JSON PATH_TO_FLIGHT_JSON');
const model=JSON.parse(readFileSync(process.argv[2],'utf8'));
const flight=JSON.parse(readFileSync(process.argv[3],'utf8'));
if(model.schema!==MODEL_SCHEMA||model.dimensions!==8192||model.weights?.length!==8192)
  throw new Error('Incompatible pilot model');
const row=normalizeFlight(flight);
if(!row)throw new Error('Missing/invalid predeparture scheduled flight fields');
const risk=probability(model.weights,row.tokens);
const high=risk>=0.35;
const waiver=flight.waiverVerified===true;
const sameCarrier=flight.proposedCarrier===undefined ||
 String(flight.proposedCarrier).toUpperCase()===String(flight.Reporting_Airline||flight.OperatingCarrier||'').toUpperCase();
const output={
 schema:MODEL_SCHEMA,flightDate:row.flightDate,riskProbability:Math.round(risk*10000)/10000,
 riskBand:risk>=0.55?'HIGH':high?'REVIEW':'LOW',
 alert:'Human advisor review only; no autonomous rebooking',
 advisorReviewSuggested:high,
 limitations:'Historical US domestic static-schedule proxy; not live T-6h prediction, not calibrated for this customer, and not flight status',
 policy:{
   corporatePolicy:'CHECK_REQUIRED',
   airlineWaiver:waiver?'VERIFIED_BY_INPUT_ONLY':'UNKNOWN_CHECK_AIRLINE',
   changeCost:waiver?'VERIFY_EXACT_WAIVER_SCOPE':'FARE_DIFFERENCE_OR_FEES_MAY_APPLY',
   crossAirline:sameCarrier?'SAME_CARRIER':'SEPARATE_TICKET_AND_POLICY_APPROVAL_REQUIRED',
   bookingAction:'NO_AUTOMATIC_PURCHASE_OR_REISSUE'
 }
};
console.log(JSON.stringify(output,null,2));
