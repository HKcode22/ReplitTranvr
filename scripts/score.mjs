#!/usr/bin/env node
// Human-review-only local CLI, no network status lookup or automatic booking.
import { readFileSync } from 'node:fs';
import { assessFlight } from '../server/ml/assessment.mjs';
if (process.argv.length !== 4) throw new Error('Usage: node scripts/score.mjs PATH_TO_MODEL_JSON PATH_TO_FLIGHT_JSON');
const model=JSON.parse(readFileSync(process.argv[2],'utf8'));
const flight=JSON.parse(readFileSync(process.argv[3],'utf8'));
console.log(JSON.stringify(assessFlight(model,flight),null,2));
