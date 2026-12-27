#!/usr/bin/env node
// One-off check of why the experiment's flight picker reads 0 flights from a full board.
//   node scripts/live-sample-probe.mjs ORD [YYYY-MM-DD]
// Spends about 3 AeroDataBox units (1 airport lookup, 1 half-day board). Needs the same
// key and paid-call lock as the experiment. Keeps nothing: no cache, no ledger file, no
// provider copy on disk. Prints field names, counts and drop reasons, never the key.
import { createAeroDataBox } from '../server/live/aerodatabox.mjs';
import { memoryStore, readJson, writeJson } from '../server/live/store.mjs';
import { legsFromBoard } from '../server/live/normalize.mjs';
import { readOrFetchAirport } from '../server/live/airport-record.mjs';
import { boardCensus, dropReasons, shapeKeys } from '../server/live/sample.mjs';
import { localDate } from '../server/live/util.mjs';

const apt = String(process.argv[2] || 'ORD').toUpperCase();
if (!/^[A-Z]{3}$/.test(apt)) { console.error('Usage: node scripts/live-sample-probe.mjs ORD [YYYY-MM-DD]'); process.exit(2); }
if (process.env.PILOT_LIVE_PAID_AUTHORIZED !== 'YES') { console.error('PROBE_REFUSED: PILOT_LIVE_PAID_AUTHORIZED is not YES'); process.exit(2); }
const date = process.argv[3] || localDate(Date.now() + 30 * 3_600_000, 'America/Chicago');
if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { console.error('Date must be YYYY-MM-DD'); process.exit(2); }

const adb = createAeroDataBox();
const store = memoryStore();
const ORD_SHAPE = {};
const self = await readOrFetchAirport(store, adb, apt, { readJson, writeJson,
  onFetch: (i, r) => Object.assign(ORD_SHAPE, { keys: shapeKeys(r), country: shapeKeys(r?.country), countryCode: shapeKeys(r?.countryCode) }) });
console.log('airport answer shape:', JSON.stringify(ORD_SHAPE));
console.log('airport record:', JSON.stringify({ iata: self.iata, country: self.country, countryVerified: self.countryVerified, tz: self.tz }));
const board = await adb.board(apt, `${date}T06:00`, `${date}T17:59`);
const known = { [apt]: self };
console.log('board census:', JSON.stringify(boardCensus(board)));
console.log('legs read:', legsFromBoard(board, { airport: apt, seenAt: Date.now(), known }).length);
console.log('rows:', JSON.stringify(dropReasons(board, { airport: apt, known }), null, 1));
