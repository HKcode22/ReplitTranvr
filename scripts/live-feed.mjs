#!/usr/bin/env node
// Live flight feed for the TravelPlex shadow pilot.
//   node scripts/live-feed.mjs              one cycle: pull, log outcomes, score, freeze 24/6/2 h scores, update alerts, grade
//   node scripts/live-feed.mjs --loop       a cycle every LIVE_CYCLE_MINUTES (default 15)
//   node scripts/live-feed.mjs --status     units spent today, last cycle, saved-score chain check, grades
//   node scripts/live-feed.mjs --dry-run    the whole pipeline on SYNTHETIC data, no key and no network
// Reads AERODATABOX_API_KEY from the environment (Replit Secrets). Watched flights come from the private booking
// index (pilot-private/booking-index.json) and, optionally, LIVE_WATCHLIST (a schedule-only JSON file).
import { openStore, memoryStore, storeLedger, readJson } from '../server/live/store.mjs';
import { createAeroDataBox } from '../server/live/aerodatabox.mjs';
import { createFeed } from '../server/live/feed.mjs';
import { verifyChain, savedModelIdentity } from '../server/live/scoring.mjs';
import { readTrips } from '../server/booking/store.mjs';
import { acquirePilotFeedLease } from '../server/live/lease.mjs';
import { createOriginalReceiptWriter } from '../server/live/source-receipt.mjs';

const args = process.argv.slice(2);
// Exactly one mode; an unrecognized flag must never fall through to paid I/O.
if(args.length>1 || args.some(x=>!['--dry-run','--status','--grade','--loop'].includes(x))){
  console.error('PILOT_FEED_MODE_REFUSED: use exactly one of --dry-run, --status, --grade, --loop, or no flag for one approved cycle.');
  process.exit(2);
}
const say = (...a) => console.log(new Date().toISOString(), ...a);

if (args.includes('--dry-run')) {
  const { fakeAdb, fakeFetch, FAKE_NOW, FAKE_WATCHLIST } = await import('../server/live/fake-sources.mjs');
  const store = memoryStore();
  const { adb, calls } = fakeAdb();
  const feed = createFeed({ adb, store, fetch: fakeFetch(), now: () => FAKE_NOW, readTrips: () => FAKE_WATCHLIST.trips, env: {}, log: say });
  // Fail on ANY unexpected global fetch. The fixture adapters are explicitly
  // injected; no provider key or real private watchlist is read in this mode.
  globalThis.fetch=async()=>{throw Error('PILOT_DRY_RUN_UNEXPECTED_NETWORK');};
  const model=savedModelIdentity();
  const report = await feed.runCycle();
  const alerts = Object.values(await readJson(store, 'alerts/current.json', {}));
  const chain=await verifyChain(store);
  const passed=report.errors.length===0 && report.watched===1 && report.scored===1 &&
    report.frozen===1 && chain.ok===true && chain.count===1 && alerts.length===1;
  console.log(JSON.stringify({ note: 'SYNTHETIC dry run: made-up flights and weather, no AeroDataBox key, no network',
    mode:'SYNTHETIC_ONLY',passed,model,paidCalls:0,realFlightRows:0,independentOutcomeRows:0,
    storage:'memory',customerReady:false,prospectiveAccuracyMeasured:false,
    report, fakeCalls: calls.length, alerts: alerts.map(a => ({ flight: a.flight, level: a.level, headline: a.headline, reasons: a.reasons,
      coverage: a.coverage, missingInputs: a.missingInputs, frozen: a.frozenHorizons })), chain }, null, 2));
  process.exit(passed ? 0 : 1);
}

// The newly merged feed can incur paid AeroDataBox units and send advisor email.
// A configured Replit secret is NOT owner authorization to commission paid/live
// activity. Dry run and read-only status continue to work without approval.
if (!args.includes('--dry-run') && !args.includes('--status') && !args.includes('--grade')) {
  if (process.env.PILOT_LIVE_PAID_AUTHORIZED !== 'YES') {
    console.error('PILOT_LIVE_PAID_NOT_AUTHORIZED: research-only pilot. No paid calls, no scoring loop. Explicitly approved owner-controlled commissioning required.');
    process.exit(2);
  }
  if (process.env.ALERT_EMAIL_MODE === 'send' &&
      process.env.PILOT_ADVISOR_EMAIL_SEND_AUTHORIZED !== 'YES') {
    console.error('PILOT_ADVISOR_EMAIL_NOT_AUTHORIZED: outbound advisor email is disabled until a separate approved shadow-delivery scope.');
    process.exit(2);
  }
}
// Existing source rights must cover original-body retention before any paid acquisition.
if (!args.includes('--status') && !args.includes('--grade') && process.env.PILOT_ADB_ORIGINAL_RETENTION_AUTHORIZED !== 'YES') {
  console.error('PILOT_ADB_RETENTION_NOT_AUTHORIZED: no paid acquisition until the approved source scope permits original receipt retention.');
  process.exit(2);
}
const minutes = Number(process.env.LIVE_CYCLE_MINUTES || 15);
if(args.includes('--loop') && (!Number.isSafeInteger(minutes)||minutes<15||minutes>1440)){
  console.error('PILOT_FEED_INTERVAL_REFUSED: LIVE_CYCLE_MINUTES must be an integer between 15 and 1440.');
  process.exit(2);
}
const store = await openStore();
if (args.includes('--status')) {
  const day = new Date().toISOString().slice(0, 10);
  console.log(JSON.stringify({ store: store.kind, keySet: Boolean(process.env.AERODATABOX_API_KEY),
    unitsToday: await readJson(store, `ledger/units-${day}.json`, { units: 0 }), lastCycle: await readJson(store, 'status/last-cycle.json', null),
    savedScores: await verifyChain(store), grades: await readJson(store, 'grades/summary.json', null) }, null, 2));
  process.exit(0);
}

// The pilot-local unit JSON ledger is not an atomic distributed counter. Until
// proper provider/account-wide admission exists, refuse object-store workers and
// hold one OS-exclusive local lease across the full paid loop or --grade mutation.
if (store.kind !== 'fs') {
  console.error('PILOT_FEED_LEASE_UNSUPPORTED: distributed object-store counter is not atomic. No live paid loop.');
  process.exit(2);
}
let releasePilotLease;
try { releasePilotLease=acquirePilotFeedLease(store.root); }
catch(e) {console.error(e.message);process.exit(2);}
process.once('exit',()=>releasePilotLease());
const originalReceipt = args.includes('--grade') ? undefined : createOriginalReceiptWriter(store.root);
const adb = createAeroDataBox({ ledger: storeLedger(store), originalReceipt });
if (!adb.configured) { console.error('AERODATABOX_API_KEY is not set in this runtime. Ask the authorized credential custodian; do not paste keys. (Use --dry-run without a key.)'); process.exit(2); }
const feed = createFeed({ adb, store, readTrips, log: say });
if (args.includes('--grade')) { await feed.gradeAll(); process.exit(0); }
do {
  try {
    const r = await feed.runCycle(); for (const e of r.errors) say('note:', e);
    if (!args.includes('--loop') && r.errors.length) process.exitCode=1;
  }
  catch (e) {
    say('cycle failed:', e.message);
    if (!args.includes('--loop')) process.exitCode=1;
  }
  if (!args.includes('--loop')) break;
  await new Promise(r => setTimeout(r, minutes * 60_000));
} while (true);
