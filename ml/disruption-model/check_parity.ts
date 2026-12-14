// Checks that the TypeScript scorer gives the same probabilities as the Python
// trainers, for every shipped model. From the repo root:
//   node --experimental-strip-types ml/disruption-model/check_parity.ts
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  predictDisruptionProbability,
  type TrainedRiskModel,
} from "../../server/lib/disruption/trainedModel/trainedRiskModel.ts";

const here = dirname(fileURLToPath(import.meta.url));
const modelsDir = join(here, "../../server/lib/disruption/trainedModel/models");
const pairs: [string, string][] = [
  ...readdirSync(modelsDir).filter((f) => f.endsWith(".json")).map((f): [string, string] => [join(modelsDir, f), f]),
  ...readdirSync(join(modelsDir, "logreg")).map((f): [string, string] => [join(modelsDir, "logreg", f), `logreg-${f}`]),
];
let failed = false;
for (const [modelPath, parityName] of pairs) {
  const model: TrainedRiskModel = JSON.parse(readFileSync(modelPath, "utf8"));
  const rows = JSON.parse(readFileSync(join(here, "parity", parityName), "utf8"));
  let worst = 0;
  for (const r of rows) worst = Math.max(worst, Math.abs(predictDisruptionProbability(model, r.input) - r.probability));
  const ok = worst <= 1e-9;
  if (!ok) failed = true;
  console.log(`${parityName}: ${rows.length} rows, largest difference ${worst.toExponential(2)} ${ok ? "OK" : "FAILED"}`);
}
process.exit(failed ? 1 : 0);
