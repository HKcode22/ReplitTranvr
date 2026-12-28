#!/usr/bin/env node
// Dec 28: plane facts for retraining. Training (scripts/combined-round2/build_extra_hist.py) joins each DOT
// on-time row's tail number to an FAA registry table (data/faa/tails.parquet: tail, mfr, model, seats, year, eng).
// That table was not kept, and the FAA site refuses downloads from the training machine. This script runs where
// the registry can be downloaded (the Repl), keeps only tails that fly in the DOT files
// (models/combined/aircraft-model/bts-tail-flights.json.gz) and writes a small file the trainer can read.
//   node scripts/export-tail-facts.mjs --download [--out airline-tail-facts.json.gz]
//   node scripts/export-tail-facts.mjs --registry ReleasableAircraft.zip [--out ...]
// Public FAA data only (no owner names or addresses). Prints the file's size and SHA-256.
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { readZip, buildVerifiedList, FAA_REGISTRY_URL, loadTailFlights } from '../server/live/faa-registry.mjs';

const args = process.argv.slice(2);
const at = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const out = at('--out') ?? 'airline-tail-facts.json.gz';

/** { refs: [[mfr, model, seats, eng]], tails: { tail: [refIndex or -1, year or null] } } for the DOT tails only. */
export function tailFacts(registry, tailFlights) {
  const refs = [], refIdx = new Map(), tails = {};
  for (const tail of Object.keys(tailFlights.tails)) {
    if (tail === '<NA>') continue;
    const r = registry.get(tail);
    if (!r) continue;
    let i = -1;
    if (r.mfr !== null) {
      const k = JSON.stringify([r.mfr, r.model, r.seats, r.eng]);
      i = refIdx.get(k);
      if (i === undefined) { i = refs.length; refIdx.set(k, i); refs.push([r.mfr, r.model, r.seats, r.eng]); }
    }
    tails[tail] = [i, r.year ?? null];
  }
  return { refs, tails };
}

async function main() {
  let buf, from;
  if (args.includes('--download')) {
    const r = await fetch(FAA_REGISTRY_URL);
    if (!r.ok) { console.error(`FAA registry download refused: HTTP ${r.status}`); process.exit(2); }
    buf = Buffer.from(await r.arrayBuffer()); from = FAA_REGISTRY_URL;
  } else if (at('--registry')) { buf = readFileSync(at('--registry')); from = at('--registry'); }
  else { console.error('usage: --download | --registry <ReleasableAircraft.zip> [--out file]'); process.exit(2); }
  const files = readZip(buf, ['MASTER.TXT', 'ACFTREF.TXT', 'DEREG.TXT']);
  const v = buildVerifiedList({ MASTER: files['MASTER.TXT'].text, ACFTREF: files['ACFTREF.TXT'].text, DEREG: files['DEREG.TXT']?.text });
  if (!v.registry) { console.error('no registry build reproduces the saved training plane facts; nothing written'); process.exit(1); }
  const tf = loadTailFlights();
  const facts = tailFacts(v.registry, tf);
  const doc = { schema: 'travnr-airline-tail-facts-v1', registry: v.registryName, list: v.list,
    source: { url: FAA_REGISTRY_URL, from, fileDate: files['MASTER.TXT'].modified, sha256: createHash('sha256').update(buf).digest('hex') },
    dotTails: Object.keys(tf.tails).length - 1, ...facts };
  const gz = gzipSync(JSON.stringify(doc), { level: 9 });
  writeFileSync(out, gz);
  console.log(`wrote ${out}: ${Object.keys(facts.tails).length} tails, ${facts.refs.length} types, ${gz.length} bytes, sha256 ${createHash('sha256').update(gz).digest('hex')}`);
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch(e => { console.error(e); process.exit(1); });
