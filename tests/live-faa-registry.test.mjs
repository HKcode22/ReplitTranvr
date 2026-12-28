import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { readZip, buildRegistry, registryFacts, rankModels, checkParity, buildVerifiedList, modelString, mfrCode,
  loadTailFlights, loadParityTails, OTHER_CODE } from '../server/live/faa-registry.mjs';
import { buildNationalDay, nationalFeatures } from '../server/live/national.mjs';
import { inputProvenance } from '../server/live/provenance.mjs';

// a minimal zip writer (deflate), enough for the reader
function zip(files, dosDate = ((2026 - 1980) << 9) | (12 << 5) | 26) {
  const locals = [], central = []; let off = 0;
  for (const [name, text] of Object.entries(files)) {
    const data = deflateRawSync(Buffer.from(text, 'utf8')), n = Buffer.from(name);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(8, 8); lh.writeUInt16LE(dosDate, 12);
    lh.writeUInt32LE(data.length, 18); lh.writeUInt16LE(n.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(8, 10); ch.writeUInt16LE(0, 12); ch.writeUInt16LE(dosDate, 14);
    ch.writeUInt32LE(data.length, 20); ch.writeUInt16LE(n.length, 28); ch.writeUInt32LE(off, 42);
    locals.push(lh, n, data); central.push(ch, n); off += 30 + n.length + data.length;
  }
  const cd = Buffer.concat(central), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(Object.keys(files).length, 8); e.writeUInt16LE(Object.keys(files).length, 10);
  e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...locals, cd, e]);
}

// FAA layouts: padded fields, trailing comma, header names with hyphens or spaces
const ACFTREF = 'CODE,MFR,MODEL,TYPE-ACFT,TYPE-ENG,AC-CAT,BUILD-CERT-IND,NO-ENG,NO-SEATS,AC-WEIGHT,SPEED,TC-DATA-SHEET,TC-DATA-HOLDER,\r\n' +
  '1384440,BOEING                        ,737-8H4            ,5,5,1,0,02,189,CLASS 3,0000,,,\r\n' +
  '2072704,EMBRAER S A                   ,ERJ 170-200 LR     ,5,5,1,0,02,088,CLASS 3,0000,,,\r\n' +
  '1384459,BOEING                        ,737-7H4            ,5,5,1,0,02,149,CLASS 3,0000,,,\r\n';
const MASTER = '\uFEFFN-NUMBER,SERIAL NUMBER,MFR MDL CODE,ENG MFR MDL,YEAR MFR,TYPE REGISTRANT,NAME,\r\n' +
  '8815L,42531        ,1384440,52037,2021,3,SOUTHWEST AIRLINES CO,\r\n' +
  '401YX,17000434     ,2072704,41520,2013,3,REPUBLIC AIRWAYS INC,\r\n' +
  '700GS,1          ,1384459,52037,1998,3,SOUTHWEST AIRLINES CO,\r\n' +
  '900ZZ,1          ,9999999,52037,2001,3,NOBODY,\r\n';
const DEREG = 'N-NUMBER,SERIAL-NUMBER,MFR-MDL-CODE,STATUS-CODE,NAME,YEAR-MFR,\r\n' +
  '777OLD,5          ,1384459,D,GONE,1997,\r\n8815L,9,2072704,D,EARLIER OWNER,1990,\r\n';

test('reads the FAA zip and builds the training registry table', () => {
  const files = readZip(zip({ 'MASTER.txt': MASTER, 'ACFTREF.txt': ACFTREF, 'DEREG.txt': DEREG, 'ENGINE.txt': 'x' }), ['MASTER.TXT', 'ACFTREF.TXT', 'DEREG.TXT']);
  assert.deepEqual(Object.keys(files).sort(), ['ACFTREF.TXT', 'DEREG.TXT', 'MASTER.TXT']);
  assert.equal(files['MASTER.TXT'].modified.slice(0, 10), '2026-12-26');
  const reg = buildRegistry({ master: files['MASTER.TXT'].text, acftref: files['ACFTREF.TXT'].text, dereg: files['DEREG.TXT'].text });
  assert.deepEqual(reg.get('N8815L'), { mfr: 'BOEING', model: '737-8H4', seats: 189, eng: 2, year: 2021 }); // MASTER row wins over DEREG
  assert.equal(reg.get('N777OLD').year, 1997);
  assert.equal(modelString('N401YX', reg), 'EMBRAER S A|ERJ 170-200 LR');
  assert.equal(modelString('N123XX', reg), '?|?');
  const master = buildRegistry({ master: MASTER, acftref: ACFTREF });
  assert.equal(master.has('N777OLD'), false);
});

test('plane facts follow build_extra_hist.py, including unknowns', () => {
  const reg = buildRegistry({ master: MASTER, acftref: ACFTREF });
  const list = ['BOEING|737-8H4', '?|?', 'EMBRAER S A|ERJ 170-200 LR'];
  assert.deepEqual(registryFacts('N8815L', reg, 2026, list), { inRegistry: true, z_seats: 189, z_age: 5, z_eng: 2, z_mfr: 1, z_model: 0, model: 'BOEING|737-8H4' });
  assert.equal(registryFacts('N401YX', reg, 2026, list).z_model, 2);
  assert.equal(registryFacts('N401YX', reg, 2026, list).z_mfr, 3);
  assert.equal(registryFacts('N700GS', reg, 2026, list).z_model, OTHER_CODE);
  // not in the registry: everything unknown, as training's NaN
  assert.deepEqual(registryFacts('N123XX', reg, 2026, list), { inRegistry: false, z_seats: null, z_age: null, z_eng: null, z_mfr: null, z_model: null, model: null });
  // type code missing from ACFTREF: maker, seats, engines and model unknown, age still from the year
  const f = registryFacts('N900ZZ', reg, 2026, list);
  assert.equal(f.z_model, null); assert.equal(f.z_mfr, null); assert.equal(f.z_age, 25);
  // age outside 0..60 is unknown
  assert.equal(registryFacts('N8815L', reg, 2019, list).z_age, null);
  assert.deepEqual(['BOEING', 'AIRBUS SAS', 'EMBRAER S A', 'BOMBARDIER INC', 'MCDONNELL DOUGLAS', 'CESSNA'].map(mfrCode), [1, 2, 3, 4, 5, 0]);
});

test('ranking counts rows with no tail and unregistered tails as ?|?', () => {
  const reg = buildRegistry({ master: MASTER, acftref: ACFTREF });
  const t = { months: ['2025_01', '2025_02'], tails: { N8815L: [10, 10], '<NA>': [7, 7], N123XX: [1, 0], N401YX: [3, 2], N700GS: [0, 4] } };
  const r = rankModels(t, reg, ['2025_01', '2025_02']);
  assert.deepEqual(r.list, ['BOEING|737-8H4', '?|?', 'EMBRAER S A|ERJ 170-200 LR', 'BOEING|737-7H4']);
  assert.deepEqual(r.counts[1], ['?|?', 15]);
  assert.deepEqual(rankModels(t, reg, ['2025_02']).list.slice(0, 2), ['BOEING|737-8H4', '?|?']);
  assert.throws(() => rankModels(t, reg, ['2025_03']), /months not in/);
});

test('the list is kept only when it reproduces the saved training rows and all passing windows agree', () => {
  const months = ['2025_01', '2025_02', '2025_03', '2025_04', '2025_05', '2025_06', '2025_07', '2025_08', '2025_09', '2025_10', '2025_11', '2025_12',
    '2026_01', '2026_02', '2026_03', '2026_04', '2026_05', '2026_06', '2026_07', '2026_08', '2026_09', '2026_10'];
  const tails = { N8815L: months.map(() => 100), '<NA>': months.map(() => 50), N401YX: months.map(() => 20), N700GS: months.map(() => 5) };
  const parity = [
    { flight: 'WN1', date: '2026-10-02', tail: 'N8815L', z_model: 0, z_seats: 189, z_mfr: 1, z_age: 5, z_eng: 2 },
    { flight: 'YX1', date: '2026-10-17', tail: 'N401YX', z_model: 2, z_seats: 88, z_mfr: 3, z_age: 13, z_eng: 2 },
  ];
  const ok = buildVerifiedList({ MASTER, ACFTREF, DEREG }, { tailFlights: { months, tails }, parity });
  assert.equal(ok.agree, true);
  assert.deepEqual(ok.list.slice(0, 4), ['BOEING|737-8H4', '?|?', 'EMBRAER S A|ERJ 170-200 LR', 'BOEING|737-7H4']);
  assert.ok(ok.registry.has('N8815L'));
  // a training row the rebuilt list puts at another code: no list, but the registry join still checks out
  const bad = buildVerifiedList({ MASTER, ACFTREF }, { tailFlights: { months, tails }, parity: [{ ...parity[0] }, { ...parity[1], z_model: 1 }] });
  assert.equal(bad.list, null); assert.equal(bad.agree, false);
  assert.ok(bad.registry);
  // windows that pass but order models differently: no list
  const close = { ...tails, N700GS: months.map(m => m === '2026_10' ? 400 : 0) };
  const split = buildVerifiedList({ MASTER, ACFTREF }, { tailFlights: { months, tails: close }, parity: [parity[0]] });
  assert.ok(split.passing.length >= 2); assert.equal(split.agree, false); assert.equal(split.list, null);
  assert.ok(split.unsettled.length > 0);
  // plane facts that do not match training: no registry at all
  const wrong = buildVerifiedList({ MASTER, ACFTREF }, { tailFlights: { months, tails }, parity: [{ ...parity[0], z_seats: 175 }] });
  assert.equal(wrong.registry, null);
});

test('committed public inputs: 22 DOT months and all 40 training rows matched to a tail', () => {
  const t = loadTailFlights();
  assert.equal(t.months.length, 22); assert.equal(t.months[0], '2025_01'); assert.equal(t.months.at(-1), '2026_10');
  assert.ok(t.tails['<NA>'].every(n => n >= 0));
  assert.ok(Object.keys(t.tails).length > 6000);
  const p = loadParityTails();
  assert.equal(p.length, 40);
  for (const r of p) {
    assert.match(r.tail, /^N[0-9A-Z]+$/);
    assert.ok(t.tails[r.tail][21] > 0, `${r.tail} flew in Oct 2026`);
    assert.ok(Number.isInteger(r.z_model) || r.z_model === null);
  }
  // 81 codes (0..80); the saved rows use 24 of them
  assert.ok(new Set(p.map(r => r.z_model)).size >= 20);
});

test('national type60 uses the registry model and refuses a window keyed another way', () => {
  const H = 3600e3, B = Date.parse('2026-12-20T12:00:00Z');
  const leg = (reg, model) => ({ carrier: 'WN', reg, model, origin: 'ATL', dest: 'DAL', originTz: 'UTC', schedDep: Date.parse('2026-12-19T10:00:00Z'),
    schedArr: Date.parse('2026-12-19T12:00:00Z'), actDep: Date.parse('2026-12-19T10:05:00Z'), actArr: Date.parse('2026-12-19T12:30:00Z'), seenAt: B - H, status: 'Arrived' });
  const modelOf = r => ({ N1: 'BOEING|737-8H4' })[r] ?? null;
  const d = buildNationalDay('2026-12-19', [leg('N1', 'Boeing 737 MAX 8'), leg('N2', 'Boeing 737-700')], B, { modelOf, modelKey: 'faa-registry 2026-12-26T00:00:00' });
  assert.equal(d.modelKey, 'faa-registry 2026-12-26T00:00:00');
  assert.ok(Object.keys(d.byCarrierModel).every(k => k === 'WN|BOEING|737-8H4'));
  const plain = buildNationalDay('2026-12-19', [leg('N1', 'Boeing 737 MAX 8')], B, {});
  assert.equal(plain.modelKey, 'adb');
  const days = new Map(Array.from({ length: 64 }, (_, k) => {
    const date = new Date(Date.parse('2026-12-19') - k * 86400e3).toISOString().slice(0, 10);
    return [date, { ...plain, date, complete: true, scheduleComplete: true, builtAt: B }];
  }));
  const target = { carrier: 'WN', schedDep: Date.parse('2026-12-21T10:00:00Z') };
  const r = nationalFeatures(target, B, '2026-12-19', '2026-12-21', days, { model: 'BOEING|737-8H4', modelKey: 'faa-registry 2026-12-26T00:00:00' });
  assert.equal(r.z.z_type60_rate, null);
  assert.ok(r.missing.some(m => m.startsWith('z_type60_*')));
});

test('provenance names the FAA registry when it supplied the plane facts', () => {
  const p = inputProvenance({ aircraft: { fetchedAt: Date.parse('2026-12-27T18:00:00Z'), dataTime: Date.parse('2026-12-26T00:00:00Z'), source: 'FAA aircraft registry', endpoint: 'local.zip' },
    aircraftModelCode: { fetchedAt: 1, dataTime: 1, list: 'rebuilt' } });
  assert.equal(p.aircraft.source, 'FAA aircraft registry');
  assert.equal(p.aircraft.dataTime, '2026-12-26T00:00:00.000Z');
  assert.equal(p.aircraftModelCode.list, 'rebuilt');
});

test('the compact registry answers exactly as the full one', async () => {
  const { compactRegistry, expandRegistry } = await import('../server/live/faa-registry.mjs');
  const full = buildRegistry({ master: MASTER, acftref: ACFTREF, dereg: DEREG });
  const c = JSON.parse(JSON.stringify(compactRegistry(full)));
  const back = expandRegistry(c);
  for (const t of [...full.keys(), 'N123XX']) assert.deepEqual(back.get(t), full.get(t), t);
  const list = ['BOEING|737-8H4', '?|?', 'EMBRAER S A|ERJ 170-200 LR'];
  for (const t of ['N8815L', 'N401YX', 'N700GS', 'N900ZZ', 'N777OLD', 'N123XX'])
    assert.deepEqual(registryFacts(t, back, 2026, list), registryFacts(t, full, 2026, list), t);
  assert.equal(c.refs.length, 3);
  assert.throws(() => expandRegistry({ refs: [], tails: ['N1'], packed: [] }), /malformed/);
});
