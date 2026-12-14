// Replays a BTS fixture (board_fixture.py) through airportBoard.ts and compares
// every count with the trainer's.
//   node --experimental-strip-types ml/disruption-model/check_board.ts board-fixture.json
import { readFileSync } from "node:fs";
import { liveBoardInputs } from "../../server/lib/disruption/trainedModel/airportBoard.ts";
import { localToUtc } from "../../server/lib/disruption/trainedModel/airportTimeZones.ts";

const fx = JSON.parse(readFileSync(process.argv[2], "utf8"));
const iso = (ms: number) => new Date(ms).toISOString().replace("T", " ").slice(0, 16) + "Z";
let calls = 0;

function board(url: string, now: number) {
  calls++;
  const m = /iata\/([A-Z]+)\/(\d{4}-\d{2}-\d{2})T(\d\d):(\d\d)\/\d{4}-\d{2}-\d{2}T(\d\d):(\d\d)\?direction=Both/.exec(url)!;
  const [, ap, date, fh, fm, th, tmn] = m;
  const from = localToUtc(ap, date, +fh, +fm)!.getTime(), to = localToUtc(ap, date, +th, +tmn)!.getTime() + 59_999;
  const deps: any[] = [], arrs: any[] = [];
  for (const f of fx.flights) {
    const depAct = f.depUtc + f.depDelay * 60_000, arrAct = f.arrUtc + f.arrDelay * 60_000;
    let status = "Expected";
    if (f.cancelled) status = "Canceled";
    else if (f.diverted) status = depAct <= now ? "Diverted" : "Expected";
    else if (arrAct <= now) status = "Arrived";
    else if (depAct <= now) status = "EnRoute";
    const item = {
      number: `${f.carrier} 1`, status, codeshareStatus: "IsOperator", isCargo: false, airline: { iata: f.carrier },
      departure: { airport: { iata: f.origin }, scheduledTime: { utc: iso(f.depUtc), local: f.depLocal },
        ...(f.cancelled ? {} : { revisedTime: { utc: iso(depAct) } }) },
      arrival: { airport: { iata: f.dest }, scheduledTime: { utc: iso(f.arrUtc), local: f.arrLocal },
        ...(f.cancelled || f.diverted ? {} : { revisedTime: { utc: iso(arrAct) } }) },
    };
    if (f.origin === ap && f.depUtc >= from && f.depUtc <= to) deps.push(item);
    if (f.dest === ap && f.arrUtc >= from && f.arrUtc <= to) arrs.push(item);
  }
  return { departures: deps, arrivals: arrs };
}

let ok = 0, bad = 0;
const off: string[] = [];
for (const s of fx.samples) {
  const now = new Date(s.nowUtc);
  const got: any = await liveBoardInputs(
    { originIata: s.origin, destinationIata: s.dest, carrierIata: s.carrier, departureDate: s.date }, now,
    { fetchImpl: async (u) => new Response(JSON.stringify(board(u, s.nowUtc)), { status: 200 }) });
  for (const [k, [n, b]] of Object.entries(s.expect) as any) {
    const g = got[k] ?? { scheduled: 0, disrupted: 0 };
    if (g.scheduled === n && g.disrupted === b) ok++;
    else { bad++; if (off.length < 15) off.push(`${s.H}h ${s.origin}-${s.dest} ${s.date} ${k}: want ${n}/${b} got ${g.scheduled}/${g.disrupted}`); }
  }
}
console.log(`matched ${ok} of ${ok + bad} counts across ${fx.samples.length} flights; board calls ${calls}`);
for (const o of off) console.log(o);
