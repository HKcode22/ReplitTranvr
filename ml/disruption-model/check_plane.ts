// Replays a BTS fixture (plane_fixture.py) through aircraftDay.ts and compares
// the plane inputs (the earlier flights, and the flight right before this
// one) with the trainer's.
//   node --experimental-strip-types ml/disruption-model/check_plane.ts plane-fixture.json
import { readFileSync } from "node:fs";
import { livePlaneInputs } from "../../server/lib/disruption/trainedModel/aircraftDay.ts";
import { inboundBuckets } from "../../server/lib/disruption/trainedModel/trainedRiskModel.ts";

const fx = JSON.parse(readFileSync(process.argv[2], "utf8"));
const iso = (ms: number) => new Date(ms).toISOString().replace("T", " ").slice(0, 16) + "Z";

function planeDay(legs: any[], now: number) {
  return legs.map((l) => {
    const left = l.depDelay === null ? null : l.depUtc + l.depDelay * 60_000;
    const arrived = l.arrDelay === null || left === null ? null : l.arrUtc + l.arrDelay * 60_000;
    const status = l.cancelled ? "Canceled" : arrived !== null && arrived <= now ? "Arrived"
      : left === null ? "Unknown" : left <= now ? "EnRoute" : "Expected";
    return {
      number: l.number.replace(/^(..)/, "$1 "), status,
      departure: { airport: { iata: l.origin }, scheduledTime: { utc: iso(l.depUtc), local: l.depLocal },
        ...(left === null || l.cancelled ? {} : { revisedTime: { utc: iso(left) } }) },
      arrival: { airport: { iata: l.dest }, scheduledTime: { utc: iso(l.arrUtc) },
        ...(arrived === null || l.cancelled ? {} : { revisedTime: { utc: iso(arrived) } }) },
    };
  });
}

let ok = 0, okIn = 0;
const offIn: string[] = [];
const off: string[] = [];
const byField = { legsBack: 0, delayMinutes: 0, cancelledEarlier: 0 };
for (const s of fx.samples) {
  const both = await livePlaneInputs(
    { tailNumber: s.tail, flightNumber: s.number, originIata: s.origin, departureDate: s.date }, new Date(s.nowUtc),
    { fetchImpl: async () => new Response(JSON.stringify(planeDay(s.legs, s.nowUtc)), { status: 200 }) });
  const got = both.aircraftEarlier;
  const g = got ?? { legsBack: -1, delayMinutes: 0, cancelledEarlier: false };
  const e = s.expect;
  const same = g.legsBack === e.legsBack && Math.abs(g.delayMinutes - e.delayMinutes) < 0.5 && !!g.cancelledEarlier === e.cancelledEarlier;
  if (g.legsBack !== e.legsBack) byField.legsBack++;
  if (Math.abs(g.delayMinutes - e.delayMinutes) >= 0.5) byField.delayMinutes++;
  if (!!g.cancelledEarlier !== e.cancelledEarlier) byField.cancelledEarlier++;
  if (same) ok++;
  const ei = s.expectInbound, gi = both.inbound;
  const gb = inboundBuckets(gi);
  const sameIn = !!gi && gi.status === ei.status && Math.abs(gi.delayMinutes - ei.delayMinutes) < 0.5
    && gb.inboundBucket === ei.bucket && gb.slackBucket === ei.slack;
  if (sameIn) okIn++;
  else if (offIn.length < 12) offIn.push(`${s.H}h ${s.tail} ${s.number} ${s.origin} ${s.date}: want ${JSON.stringify(ei)} got ${JSON.stringify(gi)} ${gb.inboundBucket}/${gb.slackBucket}`);
  else if (off.length < 12) off.push(`${s.H}h ${s.tail} ${s.number} ${s.origin} ${s.date}: want ${JSON.stringify(e)} got ${JSON.stringify(got)}`);
}
console.log(`matched ${ok} of ${fx.samples.length} flights; differences by field ${JSON.stringify(byField)}`);
for (const o of off) console.log(o);
console.log(`inbound: matched ${okIn} of ${fx.samples.length} flights`);
for (const o of offIn) console.log(o);
