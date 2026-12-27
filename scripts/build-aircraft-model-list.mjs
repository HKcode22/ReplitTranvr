#!/usr/bin/env node
// Dec 27: rebuild the training aircraft-model list (z_model) from public data and check it against
// the 40 saved training rows. See models/combined/aircraft-model/README.md.
//
//   node scripts/build-aircraft-model-list.mjs --registry path/to/ReleasableAircraft.zip
//   node scripts/build-aircraft-model-list.mjs --download          (fetches the FAA zip first)
//
// Writes models/combined/aircraft-model/model-list.json only when every passing candidate agrees
// and all 40 training rows match. Makes no paid call.
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { readZip, buildVerifiedList, FAA_REGISTRY_URL, modelListPath, loadTailFlights } from '../server/live/faa-registry.mjs';

const args = process.argv.slice(2);
const at = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
let buf, from, fetchedAt;
if (args.includes('--download')) {
  const r = await fetch(FAA_REGISTRY_URL);
  if (!r.ok) { console.error(`FAA registry download refused: HTTP ${r.status}. Download ${FAA_REGISTRY_URL} in a browser and pass it with --registry.`); process.exit(2); }
  buf = Buffer.from(await r.arrayBuffer()); from = FAA_REGISTRY_URL; fetchedAt = new Date().toISOString();
} else if (at('--registry')) {
  buf = readFileSync(at('--registry')); from = at('--registry'); fetchedAt = statSync(from).mtime.toISOString();
} else { console.error('usage: --registry <ReleasableAircraft.zip> | --download'); process.exit(2); }

const files = readZip(buf, ['MASTER.TXT', 'ACFTREF.TXT', 'DEREG.TXT']);
for (const f of ['MASTER.TXT', 'ACFTREF.TXT']) if (!files[f]) { console.error(`${f} missing from the zip`); process.exit(2); }
const fileDate = files['MASTER.TXT'].modified;
const r = buildVerifiedList({ MASTER: files['MASTER.TXT'].text, ACFTREF: files['ACFTREF.TXT'].text, DEREG: files['DEREG.TXT']?.text });

console.log(`FAA registry file dated ${fileDate}, ${buf.length} bytes, sha256 ${createHash('sha256').update(buf).digest('hex').slice(0, 16)}`);
for (const c of r.results) {
  const m = c.parity.match;
  console.log(`${c.parity.allMatch ? 'PASS' : 'fail'}  ${c.registry.padEnd(15)} ${c.window.padEnd(55)} z_model ${m.z_model}/${c.parity.withTail} seats ${m.z_seats} mfr ${m.z_mfr} age ${m.z_age} eng ${m.z_eng}`);
}
const best = r.passing[0] ?? r.results.sort((a, b) => b.parity.match.z_model - a.parity.match.z_model)[0];
if (!r.passing.length) {
  console.log('\nNo candidate reproduces all 40 training rows. Closest candidate mismatches:');
  for (const x of best.parity.mismatches.slice(0, 20)) console.log(' ', JSON.stringify(x));
}
console.log('\nrank  flights  mfr|model  (ranks within 1% of the next are marked *)');
best.counts.forEach(([s, n], i) => {
  const next = best.counts[i + 1]?.[1];
  console.log(`${String(i).padStart(3)} ${String(n).padStart(9)} ${next && (n - next) / n < 0.01 ? '*' : ' '} ${s}`);
});
if (!r.agree) {
  console.log(r.passing.length ? `\nPassing candidates disagree at positions ${r.unsettled.join(', ')}; list not written.` : '\nList not written.');
  process.exit(1);
}
const t = loadTailFlights();
const out = {
  schema: 'travnr-aircraft-model-list-v1',
  list: r.list, otherCode: 80,
  source: {
    dotCounts: { file: 'models/combined/aircraft-model/bts-tail-flights.json.gz', months: `${t.months[0]}..${t.months.at(-1)}`, source: 'US DOT BTS Reporting Carrier On-Time Performance' },
    faaRegistry: { url: FAA_REGISTRY_URL, from, fileDate, fetchedAt, sha256: createHash('sha256').update(buf).digest('hex') },
    passingCandidates: r.passing.map(c => `${c.registry}; ${c.window}`),
  },
  parityCheck: { rows: best.parity.rows, matched: best.parity.match },
  builtAt: new Date().toISOString(),
};
writeFileSync(modelListPath, JSON.stringify(out, null, 1) + '\n');
console.log(`\nwrote ${modelListPath}: ${r.passing.length} passing candidate(s) agree on all 80 positions`);
