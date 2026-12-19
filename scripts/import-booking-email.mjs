#!/usr/bin/env node
// Operator explicitly saves an authorized itinerary .eml file locally.
// No mailbox credentials, server, SMTP inbox, PNR storage or public demo integration.
import {readFileSync} from 'node:fs';
import {importEmail} from '../server/booking/store.mjs';
const file=process.argv[2];
if(!file||file.startsWith('-'))throw Error('Usage: node scripts/import-booking-email.mjs AUTHORIZED_EMAIL.eml');
const result=importEmail(readFileSync(file),{secret:process.env.BOOKING_IMPORT_KEY});
console.log(JSON.stringify({imported:!result.duplicate,duplicate:result.duplicate,
 id:result.trip.id,flightCount:result.trip.flightCount,total:result.total,
 status:'UNVERIFIED_SCHEDULE_ONLY',scheduleMetadataSensitive:true,passengerDetailsDiscarded:true},null,2));
