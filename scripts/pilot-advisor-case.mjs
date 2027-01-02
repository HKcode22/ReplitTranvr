#!/usr/bin/env node
// node scripts/pilot-advisor-case.mjs booking.json scores.json out.html [boards.json] [watch/act]
import { readFileSync, writeFileSync } from 'node:fs';
import { advisorCase, casePage } from '../server/integration/pilot-advisor-case.mjs';
const [booking, scores, out, boards, lines] = process.argv.slice(2);
if (!out) { console.error('Usage: booking.json scores.json out.html [boards.json] [watch/act]'); process.exit(2); }
const read = f => JSON.parse(readFileSync(f, 'utf8'));
const [watch, act] = (lines ?? '').split('/').map(Number);
const result = advisorCase({ booking: read(booking), scores: read(scores), boards: boards && boards !== '-' ? read(boards) : {}, lines: lines ? { watch, act } : null });
writeFileSync(out, casePage(result));
console.log(JSON.stringify(result, null, 1));
