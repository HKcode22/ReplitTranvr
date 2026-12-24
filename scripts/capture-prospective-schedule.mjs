#!/usr/bin/env node
// This script records the real system-clock time. It never accepts a caller
// claimed past capture timestamp. No provider, database or customer mailbox.
import {readScheduleCaptureInput} from './read-schedule-capture-input.mjs';
import {prospectiveObservation,appendProspectiveObservation} from '../server/ml/prospective-observation.mjs';
const argv=process.argv.slice(2);
if(argv.length!==1)throw Error('Usage: node scripts/capture-prospective-schedule.mjs SCHEDULE.json');
const json=readScheduleCaptureInput(argv[0]);
const observation=prospectiveObservation(json);
const saved=appendProspectiveObservation(observation);
console.log(JSON.stringify({...saved,scheduleOnly:true,independentlyVerifiedSource:false,
 notice:'Not a verified T-minus data point, predictor or flight status. Stored locally and ignored by git.'},null,2));
