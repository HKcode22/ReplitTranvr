// Dec 27: the FAA aircraft registry, the training plane facts and the aircraft-model code.
//
// Training (scripts/combined-round2/build_extra_hist.py) joined every US DOT on-time row's tail
// number to a local FAA registry table (data/faa/tails.parquet: tail, mfr, model, seats, year, eng)
// and set, for each flight:
//   z_seats = registry seats, z_age = flight year - year built (NaN outside 0..60), z_eng = engines,
//   z_mfr = 1 Boeing, 2 Airbus, 3 Embraer, 4 Bombardier/Canadair/Mitsubishi, 5 McDonnell/Douglas, else 0,
//   z_model = index of "mfr|model" in the 80 most common strings over all DOT rows, 80 for any other,
//   all NaN when the tail is not in the registry.
// That table and its 80-string list were not kept, so the list is rebuilt here from the same public
// sources: DOT flight counts per tail (models/combined/aircraft-model/bts-tail-flights.json.gz) and
// the FAA's own registry download, then checked against the 40 saved training rows whose z_model,
// z_seats, z_mfr, z_age and z_eng values came out of the original table.
import { inflateRawSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

export const FAA_REGISTRY_URL = 'https://registry.faa.gov/database/ReleasableAircraft.zip';
const DIR = new URL('../../models/combined/aircraft-model/', import.meta.url);
export const OTHER_CODE = 80;

/** Read the entries of a zip file (stored or deflated) into { name: { text, modified } }. */
export function readZip(buf, wanted = null) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('not a zip file');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const out = {};
  for (let k = 0; k < count; k++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('bad zip directory');
    const method = buf.readUInt16LE(p + 10), time = buf.readUInt16LE(p + 12), date = buf.readUInt16LE(p + 14);
    const csize = buf.readUInt32LE(p + 20), nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString('latin1', p + 46, p + 46 + nlen);
    p += 46 + nlen + xlen + clen;
    const base = name.split('/').pop().toUpperCase();
    if (wanted && !wanted.includes(base)) continue;
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + csize);
    if (method !== 0 && method !== 8) throw new Error(`zip entry ${name}: unsupported compression ${method}`);
    // DOS date/time of the file inside the zip: the day the FAA wrote it
    const modified = `${1980 + (date >> 9)}-${String((date >> 5) & 15).padStart(2, '0')}-${String(date & 31).padStart(2, '0')}T${String(time >> 11).padStart(2, '0')}:${String((time >> 5) & 63).padStart(2, '0')}:00`;
    // inflated only when read, so one large file is in memory at a time
    out[base] = { modified, get text() { return (method === 0 ? raw : inflateRawSync(raw)).toString('latin1'); } };
  }
  return out;
}

const norm = h => h.replace(/^(\uFEFF|\u00EF\u00BB\u00BF)/, '').trim().toUpperCase().replace(/[-\s]+/g, ' ');
/** Parse one FAA registry text file (comma separated, header row, padded fields) into row objects,
 *  keeping only the named columns. */
export function parseRegistryText(text, cols = null, optional = []) {
  let end = text.indexOf('\n'); if (end < 0) end = text.length;
  const head = text.slice(0, end).split(',').map(norm);
  const keep = head.map((h, j) => [h, j]).filter(([h]) => h && (!cols || cols.includes(h) || optional.includes(h)));
  if (cols) for (const c of cols) if (!head.includes(c)) throw new Error(`FAA registry file has no ${c} column`);
  const rows = [];
  let p = end + 1;
  while (p < text.length) {
    let q = text.indexOf('\n', p); if (q < 0) q = text.length;
    const line = text.slice(p, q); p = q + 1;
    if (!line.trim()) continue;
    const f = line.split(',');
    const r = {};
    for (const [h, j] of keep) r[h] = (f[j] ?? '').trim();
    rows.push(r);
  }
  return rows;
}

const num = v => { const n = Number(v); return v !== '' && v !== undefined && Number.isFinite(n) ? n : null; };
/** Registry table: tail ("N" + N-number) -> { mfr, model, seats, year, eng }. MASTER rows first; DEREG
 *  rows only for tails MASTER lacks (keep the first, as the training table's drop_duplicates('tail')). */
const COLS = ['N NUMBER', 'MFR MDL CODE'];
export const parseAcftref = text => parseRegistryText(text, ['CODE', 'MFR', 'MODEL', 'NO ENG', 'NO SEATS']);
export const parseMaster = text => parseRegistryText(text, COLS, ['YEAR MFR']);
export function buildRegistry({ master, acftref, dereg = null }) {
  const ref = new Map();
  for (const r of (typeof acftref === 'string' ? parseAcftref(acftref) : acftref)) ref.set(r.CODE, { mfr: r.MFR, model: r.MODEL, seats: num(r['NO SEATS']), eng: num(r['NO ENG']) });
  const tails = new Map();
  const put = (rows, codeKey, yearKey) => {
    for (const r of rows) {
      const n = r['N NUMBER']; if (!n) continue;
      const tail = `N${n}`; if (tails.has(tail)) continue;
      const a = ref.get(r[codeKey]);
      tails.set(tail, a ? { ...a, year: num(r[yearKey]) } : { mfr: null, model: null, seats: null, eng: null, year: num(r[yearKey]) });
    }
  };
  put(typeof master === 'string' ? parseMaster(master) : master, 'MFR MDL CODE', 'YEAR MFR');
  if (dereg) put(typeof dereg === 'string' ? parseMaster(dereg) : dereg, 'MFR MDL CODE', 'YEAR MFR');
  return tails;
}

/** The training string for one tail: "mfr|model", or "?|?" when the tail or its type is not in the registry. */
export const modelString = (reg, registry) => {
  const r = registry.get(reg);
  return (r?.mfr ?? '?').trim() + '|' + (r?.model ?? '?').trim();
};

export const mfrCode = mfr => {
  if (mfr === null || mfr === undefined) return null;
  const m = String(mfr).toUpperCase();
  return /BOEING/.test(m) ? 1 : /AIRBUS/.test(m) ? 2 : /EMBRAER/.test(m) ? 3 : /BOMBARDIER|CANADAIR|MITSUBISHI/.test(m) ? 4 : /MCDONNELL|DOUGLAS/.test(m) ? 5 : 0;
};

/**
 * Dec 29: the same table as buildRegistry, built straight into the packed form compactRegistry uses
 * (tail -> type index and year) without keeping a row object per tail. buildVerifiedList builds two
 * registries (MASTER, MASTER + DEREG); as row objects that peaked near 1.2 GB, which on the 2 GiB
 * deployment slowed one new run's first cycle from 1 min to 24 min. get(tail) answers are identical.
 */
function eachRow(text, cols, optional, fn) {
  let end = text.indexOf('\n'); if (end < 0) end = text.length;
  const head = text.slice(0, end).split(',').map(norm);
  for (const c of cols) if (!head.includes(c)) throw new Error(`FAA registry file has no ${c} column`);
  const idx = Object.fromEntries([...cols, ...optional].map(c => [c, head.indexOf(c)]));
  let p = end + 1;
  while (p < text.length) {
    let q = text.indexOf('\n', p); if (q < 0) q = text.length;
    const line = text.slice(p, q); p = q + 1;
    if (!line.trim()) continue;
    const f = line.split(',');
    fn(c => idx[c] < 0 ? '' : (f[idx[c]] ?? '').trim());
  }
}
export function buildPackedRegistry({ master, acftref, dereg = null }) {
  const refs = [], refIdx = new Map(), code = new Map();
  for (const r of (typeof acftref === 'string' ? parseAcftref(acftref) : acftref)) {
    const v = [r.MFR, r.MODEL, num(r['NO SEATS']), num(r['NO ENG'])];
    const k = v.join('\u0000');
    let i = refIdx.get(k);
    if (i === undefined) { i = refs.length; refIdx.set(k, i); refs.push(v); }
    code.set(r.CODE, i);
  }
  const m = new Map();
  const put = text => eachRow(text, COLS, ['YEAR MFR'], get => {
    const n = get('N NUMBER'); if (!n) return;
    const tail = `N${n}`; if (m.has(tail)) return;
    const i = code.get(get('MFR MDL CODE'));
    const y = num(get('YEAR MFR'));
    m.set(tail, ((i === undefined ? -1 : i) + 1) * 10000 + (Number.isInteger(y) && y > 0 && y < 10000 ? y : 0));
  });
  put(master);
  const reg = packedView(refs, m);
  if (!dereg) return reg;
  // MASTER rows first, DEREG only for tails MASTER lacks
  const m2 = new Map(m);
  eachRow(dereg, COLS, ['YEAR MFR'], get => {
    const n = get('N NUMBER'); if (!n) return;
    const tail = `N${n}`; if (m2.has(tail)) return;
    const i = code.get(get('MFR MDL CODE'));
    const y = num(get('YEAR MFR'));
    m2.set(tail, ((i === undefined ? -1 : i) + 1) * 10000 + (Number.isInteger(y) && y > 0 && y < 10000 ? y : 0));
  });
  return { master: reg, both: packedView(refs, m2) };
}
function packedView(refs, m) {
  const decode = v => {
    const i = Math.floor(v / 10000) - 1, y = v % 10000, year = y === 0 ? null : y;
    if (i < 0) return { mfr: null, model: null, seats: null, eng: null, year };
    const [mfr, model, seats, eng] = refs[i];
    return { mfr, model, seats, eng, year };
  };
  return {
    size: m.size, packed: { refs, map: m },
    has: t => m.has(t),
    get: t => { const v = m.get(t); return v === undefined ? undefined : decode(v); },
    *[Symbol.iterator]() { for (const [t, v] of m) yield [t, decode(v)]; },
  };
}

/** DOT flight counts per tail number, Jan 2025 - Oct 2026 (committed, built by scripts/build-aircraft-model-list.mjs --counts). */
export function loadTailFlights() {
  return JSON.parse(gunzipSync(readFileSync(new URL('bts-tail-flights.json.gz', DIR))).toString());
}
export function loadParityTails() { return JSON.parse(readFileSync(new URL('parity-tails.json', DIR), 'utf8')); }

/**
 * Rank "mfr|model" strings by DOT flights over the chosen months (training: value_counts over every
 * row of raw_all, rows with no tail or an unregistered tail counting as "?|?"). Returns the top 80 and
 * the counts around each rank, so close calls are visible.
 */
export function rankModels(tailFlights, registry, months, weights = null) {
  const idx = months.map(m => tailFlights.months.indexOf(m));
  if (idx.some(i => i < 0)) throw new Error(`months not in the DOT counts: ${months.filter((m, k) => idx[k] < 0)}`);
  const counts = new Map();
  for (const [tail, per] of Object.entries(tailFlights.tails)) {
    let n = 0; idx.forEach((i, k) => { n += per[i] * (weights ? weights[k] : 1); });
    if (!n) continue;
    const s = tail === '<NA>' ? '?|?' : modelString(tail, registry);
    counts.set(s, (counts.get(s) ?? 0) + n);
  }
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  return { list: ranked.slice(0, 80).map(r => r[0]), counts: ranked.slice(0, 90) };
}

/** Plane facts exactly as training computed them, from the registry; NaN (null) when the tail is not in it. */
export function registryFacts(reg, registry, flightYear, list) {
  const r = reg ? registry.get(reg) : null;
  if (!r) return { inRegistry: false, z_seats: null, z_age: null, z_eng: null, z_mfr: null, z_model: null, model: null };
  // age comes from the registry row's year even when its type code is missing from the type table
  let age = r.year === null ? null : flightYear - r.year;
  if (age !== null && (age < 0 || age > 60)) age = null;
  if (r.mfr === null) return { inRegistry: true, z_seats: null, z_age: age, z_eng: null, z_mfr: null, z_model: null, model: null };
  const s = modelString(reg, registry);
  const i = list ? list.indexOf(s) : -1;
  return { inRegistry: true, z_seats: r.seats, z_age: age, z_eng: r.eng, z_mfr: mfrCode(r.mfr), z_model: list ? (i >= 0 ? i : OTHER_CODE) : null, model: s };
}

/** Check a list and registry against the saved training rows. Returns per-field match counts and mismatches. */
export function checkParity(parity, registry, list) {
  const fields = ['z_model', 'z_seats', 'z_mfr', 'z_age', 'z_eng'];
  const res = { rows: 0, withTail: 0, match: Object.fromEntries(fields.map(f => [f, 0])), mismatches: [] };
  for (const p of parity) {
    res.rows++;
    if (!p.tail) continue;
    res.withTail++;
    const f = registryFacts(p.tail, registry, Number(p.date.slice(0, 4)), list);
    for (const k of fields) {
      const a = p[k] ?? null, b = f[k] ?? null;
      if (a === b || (a !== null && b !== null && Math.abs(a - b) < 1e-6)) res.match[k]++;
      else res.mismatches.push({ flight: p.flight, date: p.date, tail: p.tail, field: k, training: a, rebuilt: b });
    }
  }
  res.allMatch = fields.every(k => res.match[k] === res.withTail) && res.withTail === res.rows;
  return res;
}

/** The candidate DOT month windows for the training table (see the runbook for why there are several). */
export function candidateWindows(months) {
  const range = (a, b) => months.filter(m => m >= a && m <= b);
  const full = range('2025_01', '2026_10');
  return [
    { name: 'Jan 2025 - Oct 2026', months: full },
    { name: 'Jan 2025 - Sep 2026', months: range('2025_01', '2026_09') },
    { name: 'Jan 2025 - Aug 2026', months: range('2025_01', '2026_08') },
    { name: 'Jan 2025 - Oct 2026, Oct 2025 - Sep 2026 counted twice', months: full,
      weights: full.map(m => (m >= '2025_10' && m <= '2026_09') ? 2 : 1) },
  ];
}

/**
 * Build the list from the registry and check it. Tries each candidate window with MASTER alone and with
 * MASTER + DEREG; keeps the ones whose list reproduces every saved training row. Returns the list only
 * when all passing candidates agree on all 80 positions; otherwise reports the disagreement.
 */
export function buildVerifiedList(files, { tailFlights = loadTailFlights(), parity = loadParityTails() } = {}) {
  const results = [];
  // Dec 29: packed registries (same get answers as buildRegistry, a fraction of the memory)
  const built = buildPackedRegistry({ master: files.MASTER, acftref: files.ACFTREF, dereg: files.DEREG ?? null });
  const registries = [{ name: 'MASTER', reg: files.DEREG ? built.master : built }];
  if (files.DEREG) registries.push({ name: 'MASTER + DEREG', reg: built.both });
  for (const R of registries) for (const w of candidateWindows(tailFlights.months)) {
    const { list, counts } = rankModels(tailFlights, R.reg, w.months, w.weights);
    const parityResult = checkParity(parity, R.reg, list);
    results.push({ registry: R.name, window: w.name, list, counts, parity: parityResult, reg: R.reg });
  }
  const passing = results.filter(r => r.parity.allMatch);
  const agree = passing.length > 0 && passing.every(r => r.list.join('\n') === passing[0].list.join('\n'));
  // positions where any two passing candidates differ
  const unsettled = passing.length > 1 ? passing[0].list.map((s, i) => passing.some(r => r.list[i] !== s) ? i : null).filter(i => i !== null) : [];
  // plane facts (seats, maker, age, engines) need only the registry join, not the list
  const factsOk = r => ['z_seats', 'z_mfr', 'z_age', 'z_eng'].every(k => r.parity.match[k] === r.parity.withTail) && r.parity.withTail === r.parity.rows;
  const factsPass = results.filter(factsOk);
  return { results, passing, agree, unsettled, list: agree ? passing[0].list : null,
    registry: passing[0]?.reg ?? factsPass[0]?.reg ?? null, registryName: (passing[0] ?? factsPass[0])?.registry ?? null };
}

export const modelListPath = fileURLToPath(new URL('model-list.json', DIR));

/**
 * Dec 28: a compact copy of the checked registry, small enough to keep in each feed cycle. The full
 * build (both registry files parsed, eight rankings) needs over a gigabyte at its peak; doing it in
 * every 15-minute cycle, on top of 60 days of national boards, ran the feed out of memory on Dec 27.
 * Packed value: (type index + 1) * 10000 + year built (0 = unknown); type index -1 = type code missing.
 */
export function compactRegistry(registry) {
  const refs = [], refIdx = new Map(), tails = [], packed = [];
  for (const [tail, r] of registry) {
    let i = -1;
    if (r.mfr !== null) {
      const k = `${r.mfr}\u0000${r.model}\u0000${r.seats}\u0000${r.eng}`;
      i = refIdx.get(k);
      if (i === undefined) { i = refs.length; refIdx.set(k, i); refs.push([r.mfr, r.model, r.seats, r.eng]); }
    }
    tails.push(tail); packed.push((i + 1) * 10000 + (Number.isInteger(r.year) && r.year > 0 && r.year < 10000 ? r.year : 0));
  }
  return { refs, tails, packed };
}

/** A registry with the same get(tail) answers as buildRegistry, from compactRegistry's output. */
export function expandRegistry({ refs, tails, packed }) {
  if (!Array.isArray(refs) || !Array.isArray(tails) || !Array.isArray(packed) || tails.length !== packed.length)
    throw new Error('compact FAA registry is malformed');
  const m = new Map();
  for (let k = 0; k < tails.length; k++) m.set(tails[k], packed[k]);
  return {
    size: m.size,
    has: t => m.has(t),
    get(t) {
      const v = m.get(t); if (v === undefined) return undefined;
      const i = Math.floor(v / 10000) - 1, y = v % 10000;
      const year = y === 0 ? null : y;
      if (i < 0) return { mfr: null, model: null, seats: null, eng: null, year };
      const [mfr, model, seats, eng] = refs[i];
      return { mfr, model, seats, eng, year };
    },
  };
}
