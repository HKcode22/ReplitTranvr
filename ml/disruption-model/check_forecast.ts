// Checks forecastSignal.ts against past forecasts decoded the way training
// decoded them (Iowa State Mesonet archive). Run from the repo root:
//   node --experimental-strip-types ml/disruption-model/check_forecast.ts [cases.json]
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { forecastAt, parseTaf } from "../../server/lib/disruption/trainedModel/forecastSignal.ts";

const here = dirname(fileURLToPath(import.meta.url));
const path = process.argv[2] ?? join(here, "parity", "forecast-cases.json");
const cases = JSON.parse(readFileSync(path, "utf8"));
const keys = ["flightCategory", "hasThunderstorm", "hasFreezing", "windy", "temporaryThunderstorm", "temporaryIfr"] as const;
const wrong: Record<string, number> = Object.fromEntries(keys.map((k) => [k, 0]));
let anyWrong = 0;
const examples: string[] = [];
for (const c of cases) {
  const issued = new Date(c.issued);
  const taf = parseTaf(c.raw, new Date(issued.getTime() + 3_600_000));
  if (!taf) throw new Error(`not parsed: ${c.raw}`);
  const f = forecastAt(taf, new Date(c.at));
  const got = { ...f, windy: (f.gustSpeedKt ?? 0) >= 25 || (f.windSpeedKt ?? 0) >= 30 };
  let bad = false;
  for (const k of keys) {
    const same = k === "flightCategory" ? got[k] === c.expect[k] : Boolean(got[k]) === Boolean(c.expect[k]);
    if (!same) { wrong[k]++; bad = true; }
  }
  if (bad) { anyWrong++; if (examples.length < 8) examples.push(`${c.at} ${JSON.stringify(c.expect)} got ${JSON.stringify(got)}\n${c.raw}`); }
}
const share = anyWrong / cases.length;
console.log(`${cases.length} cases, ${anyWrong} differ (${(share * 100).toFixed(2)}%)`, wrong);
for (const e of examples) console.log("---\n" + e);
if (share > 0.005) { console.error("FORECAST CHECK FAILED"); process.exit(1); }
console.log("FORECAST CHECK OK");
