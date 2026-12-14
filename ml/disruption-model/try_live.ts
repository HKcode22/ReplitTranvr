// Scores one real flight end to end with the live services, the way the app
// would, and prints what the trained model got and gave.
//
//   npx tsx ml/disruption-model/try_live.ts FLIGHT ORIGIN DEST DATE [LOCAL_TIME]
//   npx tsx ml/disruption-model/try_live.ts AA100 JFK LAX 2026-12-13 08:00
//
// Run it from the repo root where AERODATABOX_API_KEY is already set (on
// Replit: Secrets). It never prints the key. It makes about 7 AeroDataBox
// calls: flight status, the flight's last 14 days, two half-day boards at
// each airport, and the plane's day. The day must be today or tomorrow for
// the airport boards and plane lookup to matter.
import { scoreFlightRisk } from "../../server/lib/disruption/riskScorer";
import { getHistoricalOtp } from "../../server/lib/disruption/historicalOtp";

const [flightNumber, originIata, destinationIata, departureDate, departureTime] = process.argv.slice(2);
if (!flightNumber || !originIata || !destinationIata || !/^\d{4}-\d{2}-\d{2}$/.test(departureDate ?? "")) {
  console.log("usage: npx tsx ml/disruption-model/try_live.ts FLIGHT ORIGIN DEST YYYY-MM-DD [HH:MM local]");
  process.exit(1);
}
if (!process.env.AERODATABOX_API_KEY) {
  console.log("AERODATABOX_API_KEY is not set here, so the live inputs would all be empty. Set it as a secret first.");
  process.exit(1);
}

const carrierIata = flightNumber.replace(/\s+/g, "").toUpperCase().slice(0, 2);
const history = await getHistoricalOtp(flightNumber, departureDate);
const r = await scoreFlightRisk({
  flightNumber, carrierIata, departureDate, departureTime: departureTime ?? null,
  originIata: originIata.toUpperCase(), destinationIata: destinationIata.toUpperCase(),
  historicalOtpCache: history,
});
const s = r.signals;
console.log("\n--- result ---");
console.log(`score ${r.score} (${r.tier}) from ${s.scoreSource}; rules alone: ${s.ruleScore} (${s.ruleTier})`);
console.log(`model ${s.trainedModelVersion ?? "off"} for ${s.trainedHorizonHours ?? "-"}h out, chance of disruption ` +
  (s.trainedProbability == null ? "-" : `${Math.round(s.trainedProbability * 100)}%`));
console.log(`hours to departure ${s.hoursUntilDeparture?.toFixed(1)}; live inputs ${JSON.stringify(s.trainedLiveInputs)}`);
console.log(`flight status: ${r.flightStatus?.status ?? "none"}, plane ${r.flightStatus?.tailNumber ?? "unknown"}; ` +
  `history ${s.historicalOtpSampleSize} flights (${s.historicalOtpSource})`);
process.exit(0);
