#!/usr/bin/env node
// Fully synthetic schedule, generated relative to the actual current clock.
// No airline status, carrier receipt, traveler or model inference.
import {prospectiveObservation,appendProspectiveObservation} from '../server/ml/prospective-observation.mjs';
const now=new Date();
const sixHours=new Date(now.getTime()+6*3600_000).toISOString().replace(/\.\d{3}Z$/,'Z');
const input={schema:'travnr-pilot-schedule-capture-v1',sourceKind:'SYNTHETIC_EXAMPLE',
 flight:{operatingCarrier:'ZZ',flightNumber:'9999',origin:'STL',dest:'BOS',scheduledDepartureUtc:sixHours}};
const observation=prospectiveObservation(input);
const saved=appendProspectiveObservation(observation);
console.log(JSON.stringify({status:saved.status,synthetic:true,observedAtUtc:saved.observedAtUtc,
 horizonWindowCandidates:saved.horizonWindowCandidates,
 qualifiedTMinusForecast:false,modelInferencePerformed:false,liveProvider:false},null,2));
