/**
 * Adds, lists and removes flights for tracking from the Shell, for testing
 * without the agency screen (the callback-only server doesn't serve it).
 * Flight details only: no traveler, booking or agency contact details.
 *
 *   npx tsx ml/disruption-model/track_flight.ts list
 *   npx tsx ml/disruption-model/track_flight.ts add AA1 JFK LAX 2026-12-15 09:00 --agency 1           shows the row
 *   npx tsx ml/disruption-model/track_flight.ts add AA1 JFK LAX 2026-12-15 09:00 --agency 1 --apply   adds it
 *   npx tsx ml/disruption-model/track_flight.ts remove 12 --apply                                     stops tracking it
 *
 * The time is the local departure time at the origin and can be left out;
 * tracking then looks it up first. --agency is the agency the flight belongs
 * to (every monitored flight needs one); `list` shows agencies the database
 * login can see. --test marks the flight as a test, which keeps it out of
 * the model's retraining. Removing sets the flight to archived, so its saved
 * scores stay; nothing is deleted.
 * Tracking scores flights leaving between yesterday and two days from now.
 */
import { pathToFileURL } from "node:url";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "../../server/db";
import { monitoredFlights, riskScoreHistory } from "@shared/schema";

export interface AddArgs {
  flightNumber: string;
  carrierIata: string;
  originIata: string;
  destinationIata: string;
  departureDate: string;
  departureTime: string | null;
  agencyId: number;
  isTest: boolean;
}

/** Checks and normalizes `add` arguments; returns an error message or the row. */
export function parseAdd(args: string[]): AddArgs | string {
  const flags = new Map<string, string>();
  const pos: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === "--agency") { flags.set("agency", args[i + 1] ?? ""); i += 1; }
    else if (a.startsWith("--")) flags.set(a.slice(2), "1");
    else pos.push(a);
  }
  const [rawNumber, rawOrigin, rawDest, date, time] = pos;
  const flightNumber = String(rawNumber ?? "").replace(/\s+/g, "").toUpperCase();
  if (!/^[A-Z0-9]{2}\d{1,4}$/.test(flightNumber)) return "Flight number should look like AA1 or DL2045.";
  const originIata = String(rawOrigin ?? "").toUpperCase();
  const destinationIata = String(rawDest ?? "").toUpperCase();
  if (!/^[A-Z]{3}$/.test(originIata) || !/^[A-Z]{3}$/.test(destinationIata)) return "Origin and destination should be airport codes like JFK LAX.";
  if (originIata === destinationIata) return "Origin and destination are the same.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? "") || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) return "Date should be YYYY-MM-DD.";
  let departureTime: string | null = null;
  if (time !== undefined) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(time);
    if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return "Time should be the local departure time as HH:MM, like 09:00.";
    departureTime = `${m[1].padStart(2, "0")}:${m[2]}`;
  }
  const agencyId = Number(flags.get("agency"));
  if (!Number.isInteger(agencyId) || agencyId <= 0) return "Add --agency <id> (run `list` to see agencies).";
  return {
    flightNumber,
    carrierIata: flightNumber.slice(0, 2),
    originIata,
    destinationIata,
    departureDate: date!,
    departureTime,
    agencyId,
    isTest: flags.has("test"),
  };
}

async function list(): Promise<void> {
  const flights = await db.select().from(monitoredFlights).where(eq(monitoredFlights.status, "active"));
  if (flights.length === 0) console.log("No flights are being tracked.");
  else {
    const counts = new Map<number, number>();
    const rows = await db
      .select({ id: riskScoreHistory.monitoredFlightId })
      .from(riskScoreHistory)
      .where(inArray(riskScoreHistory.monitoredFlightId, flights.map((f: any) => f.id)));
    for (const r of rows) counts.set(r.id, (counts.get(r.id) ?? 0) + 1);
    console.log("id  flight  route    date        time   score  saved scores  test");
    for (const f of flights as any[]) {
      console.log(
        `${String(f.id).padEnd(3)} ${f.flightNumber.padEnd(7)} ${f.originIata}-${f.destinationIata}  ${f.departureDate}  ${(f.departureTime ?? "?").padEnd(5)}  ` +
          `${String(f.riskScore ?? "-").padEnd(5)}  ${String(counts.get(f.id) ?? 0).padEnd(12)}  ${f.isTest ? "yes" : "no"}`,
      );
    }
  }
  try {
    const r: any = await db.execute(
      sql`select id, name from agency_accounts order by id limit 20`, // id and name only
    );
    const agencies = r?.rows ?? r ?? [];
    if (agencies.length) console.log(`Agencies: ${agencies.map((a: any) => `${a.id} ${a.name}`).join(", ")}`);
  } catch {
    console.log("(This database login can't read agencies; ask whoever set up the agency for its id.)");
  }
}

async function add(args: string[], apply: boolean): Promise<void> {
  const parsed = parseAdd(args);
  if (typeof parsed === "string") { console.log(parsed); process.exitCode = 1; return; }
  const same = await db
    .select({ id: monitoredFlights.id })
    .from(monitoredFlights)
    .where(
      and(
        eq(monitoredFlights.flightNumber, parsed.flightNumber),
        eq(monitoredFlights.departureDate, parsed.departureDate),
        eq(monitoredFlights.originIata, parsed.originIata),
        eq(monitoredFlights.status, "active"),
      ),
    );
  if (same.length) { console.log(`Already tracked as id ${same[0].id}.`); return; }
  const when = parsed.departureTime ? `${parsed.departureTime} local` : "time to be looked up";
  console.log(
    `${apply ? "Adding" : "Would add (run again with --apply)"}: ${parsed.flightNumber} ${parsed.originIata}-${parsed.destinationIata} ` +
      `${parsed.departureDate} ${when}, agency ${parsed.agencyId}${parsed.isTest ? ", marked test" : ""}`,
  );
  if (!apply) return;
  const [created] = await db
    .insert(monitoredFlights)
    .values({ ...parsed, status: "active" })
    .returning();
  console.log(`Added as id ${created.id}. Run run_tracking.ts to score it.`);
}

async function remove(args: string[], apply: boolean): Promise<void> {
  const id = Number(args[0]);
  if (!Number.isInteger(id) || id <= 0) { console.log("Give the flight's id from `list`."); process.exitCode = 1; return; }
  const [f] = await db.select().from(monitoredFlights).where(eq(monitoredFlights.id, id)).limit(1);
  if (!f) { console.log(`No flight with id ${id}.`); process.exitCode = 1; return; }
  console.log(`${apply ? "Stopping" : "Would stop (run again with --apply)"} tracking ${f.flightNumber} ${f.originIata}-${f.destinationIata} ${f.departureDate}; its saved scores stay.`);
  if (!apply) return;
  await db.update(monitoredFlights).set({ status: "archived" }).where(eq(monitoredFlights.id, id));
  console.log("Done.");
}

export async function main(argv: string[]): Promise<void> {
  const [cmd, ...rest] = argv;
  const apply = rest.includes("--apply");
  const args = rest.filter((a) => a !== "--apply");
  if (cmd === "list") await list();
  else if (cmd === "add") await add(args, apply);
  else if (cmd === "remove") await remove(args, apply);
  else console.log("Use: list | add FLIGHT ORIGIN DEST YYYY-MM-DD [HH:MM] --agency ID [--test] [--apply] | remove ID [--apply]");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then(() => process.exit(0)).catch((err) => {
    console.error("Failed:", err?.message || err);
    process.exit(1);
  });
}
