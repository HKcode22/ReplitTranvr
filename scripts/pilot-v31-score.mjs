#!/usr/bin/env node
// Scores a matrix of rows (JSON lines: first line {"features":[...names]}, then one array per row; null = missing) with the OFFICIAL
// V3.1 2-hour material head, exactly as server/ml/combined does (LightGBM then isotonic). No change to the model.
// Usage: node scripts/pilot-v31-score.mjs matrix.json probabilities.json
import { createReadStream, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { loadCombined } from '../server/ml/combined/combined-model.mjs';
import { probability, isotonic } from '../server/ml/combined/lightgbm-text.mjs';
const [matrixPath, outPath] = process.argv.slice(2);
const bundle = loadCombined(new URL('../models/combined/v3', import.meta.url).pathname);
const comp = bundle.horizons.find(h => h.hours === 2).heads.material[0];
const want = comp.meta.features;
const lines = createInterface({ input: createReadStream(matrixPath), crlfDelay: Infinity });
const probabilities = []; let features = null;
for await (const line of lines) {
  if (!line) continue;
  if (features === null) {
    ({ features } = JSON.parse(line));
    if (features.length !== want.length || features.some((f, i) => f !== want[i])) throw Error('Matrix columns are not the model input order');
    continue;
  }
  probabilities.push(isotonic(comp.meta.isotonic, probability(comp.model, JSON.parse(line).map(v => v === null ? NaN : v))));
}
writeFileSync } from 'node:fs';
import { loadCombined } from '../server/ml/combined/combined-model.mjs';
import { probability, isotonic } from '../server/ml/combined/lightgbm-text.mjs';
const [matrixPath, outPath] = process.argv.slice(2);
const bundle = loadCombined(new URL('../models/combined/v3', import.meta.url).pathname);
const comp = bundle.horizons.find(h => h.hours === 2).heads.material[0];
const { features, rows } = JSON.parse(readFileSync(matrixPath, 'utf8'));
const want = comp.meta.features;
if (features.length !== want.length || features.some((f, i) => f !== want[i])) throw Error('Matrix columns are not the model input order');
const probabilities = rows.map(r => isotonic(comp.meta.isotonic, probability(comp.model, r.map(v => v === null ? NaN : v))));
writeFileSync(outPath, JSON.stringify(probabilities));
console.log(JSON.stringify({ rows: probabilities.length, inputs: want.length }));
