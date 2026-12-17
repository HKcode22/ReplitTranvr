// Single common assessment for CLI and local-only advisor demonstration.
import { MODEL_SCHEMA,normalizeFlight,probability } from './model.mjs';

export function assessFlight(model,flight) {
  if (model?.schema !== MODEL_SCHEMA || model?.dimensions !== 8192 || model?.weights?.length !== 8192)
    throw new Error('Incompatible pilot model');
  const r=normalizeFlight(flight);
  if(!r)throw new Error('Missing or invalid predeparture scheduled flight fields');
  const p=probability(model.weights,r.tokens);
  const waiver=flight.waiverVerified===true;
  const original=String(flight.Reporting_Airline || flight.OperatingCarrier || '').toUpperCase();
  const replacement=String(flight.proposedCarrier || original).toUpperCase();
  const crossAirline=original!==replacement;
  return {
    schema:MODEL_SCHEMA,flightDate:r.flightDate,
    riskProbability:Math.round(p*10000)/10000,
    riskBand:p>=0.55?'HIGH':p>=0.35?'REVIEW':'LOW',
    advisorReviewSuggested:p>=0.35,
    alert:'Human advisor review only; no autonomous rebooking',
    limitations:'Historical US domestic static-schedule proxy; NOT live flight status, T-6h forecast or customer-calibrated risk',
    policy:{
      corporatePolicy:'CHECK_REQUIRED',
      airlineWaiver:waiver?'VERIFIED_BY_INPUT_ONLY':'UNKNOWN_CHECK_AIRLINE',
      changeCost:waiver?'VERIFY_EXACT_WAIVER_SCOPE':'FARE_DIFFERENCE_OR_FEES_MAY_APPLY',
      crossAirline:crossAirline?'SEPARATE_TICKET_AND_POLICY_APPROVAL_REQUIRED':'SAME_CARRIER',
      bookingAction:'NO_AUTOMATIC_PURCHASE_OR_REISSUE'
    }
  };
}
