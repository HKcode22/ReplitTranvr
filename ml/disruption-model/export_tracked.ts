// Exports travnr's own scored flights as training rows for the monthly
// retrain (retrain.py --tracked FILE).
//
//   npx tsx ml/disruption-model/export_tracked.ts OUT.jsonl [--since YYYY-MM-DD] [--max-lookups 300] [--count-only]
//
// Run it from the repo root on Replit, where DATABASE_URL and
// AERODATABOX_API_KEY are set. It never prints the key.
//
// To read the published app's flights from the workspace, put a login to the
// published database in the TRACKED_DATABASE_URL secret. The export only reads:
// its one query runs in a read-only transaction, whichever login is given.
//
// Reads saved scores (risk_score_history) that carry the model's exact input
// (signals.trainedInput, saved since the model was connected), for
// non-test agency flights that departed at least two days ago. For each such
// flight it looks up once how the flight ended (one AeroDataBox call per
// flight, at most --max-lookups per run; answers are kept in
// OUT.outcomes.json so a later run doesn't ask again) and labels it the way
// the training data is labelled: arrived 15+ minutes late, cancelled or
// diverted.
//
// Each line of OUT.jsonl: {"input": {...}, "hoursUntilDeparture": h,
// "scoredAt": "...", "label": 0|1}. Only flight details: no traveler, agency
// or booking information is read or written.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import pg from "pg";
import { getFlightStatus } from "../../server/lib/disruption/flightStatus";
import { trainingOutcome, type TrainingOutcome } from "../../server/lib/disruption/trainedModel/trackedOutcome";

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--") && !/^\d/.test(a));
const opt = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const since = opt("--since") ?? "2026-01-01";
const maxLookups = Number(opt("--max-lookups") ?? 300);
const countOnly = args.includes("--count-only");
if (!out || !/^\d{4}-\d{2}-\d{2}$/.test(since)) {
  console.log("usage: npx tsx ml/disruption-model/export_tracked.ts OUT.jsonl [--since YYYY-MM-DD] [--max-lookups 300] [--count-only]");
  process.exit(1);
}

const cutoff = new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10);
const source = process.env.TRACKED_DATABASE_URL || process.env.DATABASE_RUNTIME_URL || process.env.DATABASE_URL;
if (!source) {
  console.log("No database login set (TRACKED_DATABASE_URL or DATABASE_URL).");
  process.exit(1);
}
console.log(`Reading tracked flights from ${process.env.TRACKED_DATABASE_URL ? "the published database (TRACKED_DATABASE_URL)" : "this workspace's database"}`);
const pool = new pg.Pool({ connectionString: source, max: 1 });
const client = await pool.connect();
let res: any;
try {
  await client.query("BEGIN READ ONLY");
  res = await client.query(
    `SELECT f.id AS flight_id, f.flight_number, f.departure_date, f.origin_iata, f.destination_iata,
            h.scored_at, h.signals -> 'trainedInput' AS input,
            (h.signals ->> 'hoursUntilDeparture')::float AS hours
       FROM risk_score_history h
       JOIN monitored_flights f ON f.id = h.monitored_flight_id
      WHERE f.is_test = false
        AND h.signals ? 'trainedInput'
        AND jsonb_typeof(h.signals -> 'trainedInput') = 'object'
        AND f.departure_date >= $1 AND f.departure_date < $2
      ORDER BY f.id, h.scored_at`,
    [since, cutoff],
  );
  await client.query("COMMIT");
} finally {
  client.release();
}
const rows: any[] = (res as any).rows ?? (res as any);
const flights = new Map<number, any>();
for (const r of rows) if (!flights.has(r.flight_id)) flights.set(r.flight_id, r);
console.log(`${rows.length} saved scores with the model's input, on ${flights.size} flights (departed ${since} to ${cutoff})`);
if (countOnly) {
  await pool.end();
  process.exit(0);
}

const cachePath = `${out}.outcomes.json`;
const cache: Record<string, TrainingOutcome> = existsSync(cachePath) ? JSON.parse(readFileSync(cachePath, "utf8")) : {};
let lookups = 0;
for (const [id, f] of flights) {
  const key = String(id);
  if (cache[key]?.label === 0 || cache[key]?.label === 1) continue;
  if (lookups >= maxLookups) break;
  lookups++;
  const st = await getFlightStatus(f.flight_number, f.departure_date, f.origin_iata, f.destination_iata).catch(() => null);
  cache[key] = st ? trainingOutcome(st.raw) : { label: null, status: "Unknown", arrivalDelayMinutes: null };
}
writeFileSync(cachePath, JSON.stringify(cache));

let written = 0;
const lines: string[] = [];
for (const r of rows) {
  const o = cache[String(r.flight_id)];
  if (!o || (o.label !== 0 && o.label !== 1)) continue;
  const input = typeof r.input === "string" ? JSON.parse(r.input) : r.input;
  lines.push(JSON.stringify({ input, hoursUntilDeparture: r.hours, scoredAt: r.scored_at, label: o.label }));
  written++;
}
writeFileSync(out, lines.join("\n") + (lines.length ? "\n" : ""));
const labelled = Object.values(cache).filter((o) => o.label === 0 || o.label === 1);
const pending = [...flights.keys()].filter((id) => !(cache[String(id)]?.label === 0 || cache[String(id)]?.label === 1)).length;
console.log(`${lookups} outcome lookups this run; ${labelled.length} flights with a known outcome, ` +
  `${labelled.filter((o) => o.label === 1).length} of them disrupted; ${pending} still unknown`);
console.log(`wrote ${written} rows to ${out}`);
await pool.end();
