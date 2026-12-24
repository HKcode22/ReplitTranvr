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
import { verifyChain } from '../server/live/scoring.mjs';
import { readTrips } from '../server/booking/store.mjs';
import { acquirePilotFeedLease } from '../server/live/lease.mjs';
import { createOriginalReceiptWriter } from '../server/live/source-receipt.mjs';

const args = process.argv.slice(2);
const say = (...a) => console.log(new Date().toISOString(), ...a);

if (args.includes('--dry-run')) {
  const { fakeAdb, fakeFetch, FAKE_NOW, FAKE_WATCHLIST } = await import('../server/live/fake-sources.mjs');
  const store = memoryStore();
  const { adb, calls } = fakeAdb();
  const feed = createFeed({ adb, store, fetch: fakeFetch(), now: () => FAKE_NOW, readTrips: () => FAKE_WATCHLIST.trips, env: {}, log: say });
  const report = await feed.runCycle();
  const alerts = Object.values(await readJson(store, 'alerts/current.json', {}));
  console.log(JSON.stringify({ note: 'SYNTHETIC dry run: made-up flights and weather, no AeroDataBox key, no network',
    report, fakeCalls: calls.length, alerts: alerts.map(a => ({ flight: a.flight, level: a.level, headline: a.headline, reasons: a.reasons,
      coverage: a.coverage, missingInputs: a.missingInputs, frozen: a.frozenHorizons })), chain: await verifyChain(store) }, null, 2));
  process.exit(report.errors.length ? 1 : 0);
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
if (!adb.configured) { console.error('AERODATABOX_API_KEY is not set. Add it in Replit: Tools > Secrets. (Try --dry-run to see the pipeline without a key.)'); process.exit(2); }
const feed = createFeed({ adb, store, readTrips, log: say });
if (args.includes('--grade')) { await feed.gradeAll(); process.exit(0); }
const minutes = Number(process.env.LIVE_CYCLE_MINUTES || 15);
do {
  try { const r = await feed.runCycle(); for (const e of r.errors) say('note:', e); }
  catch (e) { say('cycle failed:', e.message); }
  if (!args.includes('--loop')) break;
  await new Promise(r => setTimeout(r, minutes * 60_000));
} while (true);
