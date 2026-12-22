#!/usr/bin/env node
// Deterministic, outcome-blind window-level feasibility frame planner. No API/network calls.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCHEMA = 'travnr-pilot-prospective-window-frame-v1';
const TIERS = ['HUB', 'MID', 'REGIONAL'];
const KEYS = ['schema', 'seed', 'frozenAtUtc', 'windowMinutes', 'quotas', 'windows'];
const WINDOW_KEYS = ['airport', 'tier', 'startUtc'];
const sha = x => createHash('sha256').update(x).digest('hex');
const refuse = message => { throw Error('PILOT_WINDOW_FRAME_REFUSED: ' + message); };
const exactKeys = (o, expected, label) => {
  if (!o || Array.isArray(o) || typeof o !== 'object' ||
      Object.keys(o).some(k => !expected.includes(k)) ||
      expected.some(k => !Object.hasOwn(o, k))) refuse(label + ' has unexpected or missing fields');
};
const instant = (s, label) => {
  if (typeof s !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.000Z$/.test(s))
    refuse(label + ' must be canonical whole-minute UTC (.000Z)');
  const n = Date.parse(s);
  if (!Number.isFinite(n) || new Date(n).toISOString() !== s) refuse(label + ' invalid UTC instant');
  return n;
};
export function planProspectiveWindows(request) {
  exactKeys(request, KEYS, 'frame');
  if (request.schema !== SCHEMA) refuse('wrong schema');
  if (typeof request.seed !== 'string' || request.seed.length < 16 || request.seed.length > 256)
    refuse('fixed precommitted seed 16..256 characters required');
  const freeze = instant(request.frozenAtUtc, 'frozenAtUtc');
  if (request.windowMinutes !== 240) refuse('only fixed four-hour UTC blocks supported');
  exactKeys(request.quotas, TIERS, 'quotas');
  if (!Array.isArray(request.windows) || !request.windows.length || request.windows.length > 20000)
    refuse('nonempty bounded full candidate frame required');
  for (const t of TIERS) {
    const q = request.quotas[t];
    if (!Number.isSafeInteger(q) || q < 0) refuse('invalid tier quota: ' + t);
  }
  const seen = new Set();
  const windows = request.windows.map(row => {
    exactKeys(row, WINDOW_KEYS, 'window (no outcome/score/booking input)');
    const { airport, tier, startUtc } = row;
    if (typeof airport !== 'string' || !/^[A-Z]{3}$/.test(airport)) refuse('IATA airport code required');
    if (!TIERS.includes(tier)) refuse('invalid predeclared airport tier');
    const time = instant(startUtc, 'window start');
    if (time <= freeze) refuse('frame must be frozen before every future window');
    if (new Date(time).getUTCHours() % 4 !== 0 || new Date(time).getUTCMinutes() !== 0)
      refuse('windows must start at 00/04/08/12/16/20 UTC');
    const id = airport + '|' + startUtc;
    if (seen.has(id)) refuse('duplicate airport/UTC window');
    seen.add(id);
    return { id, airport, tier, startUtc };
  }).sort((a,b)=>a.id.localeCompare(b.id));
  const chosen = [], strata = {};
  for (const tier of TIERS) {
    const all = windows.filter(x=>x.tier===tier);
    const count = Math.min(request.quotas[tier], all.length);
    const p = all.length ? count/all.length : 0;
    const ranked = all.map(x=>({...x, lottery:sha(request.seed+'|'+tier+'|'+x.id)}))
      .sort((a,b)=>a.lottery.localeCompare(b.lottery)||a.id.localeCompare(b.id));
    for (const w of ranked.slice(0,count)) chosen.push({id:w.id,airport:w.airport,tier,startUtc:w.startUtc,
      selectionProbability:p,designWeight:1/p});
    strata[tier]={eligibleWindows:all.length,plannedQuota:request.quotas[tier],
      selectedWindows:count,inclusionProbability:p,unselectedWindows:all.length-count};
  }
  chosen.sort((a,b)=>a.startUtc.localeCompare(b.startUtc)||a.id.localeCompare(b.id));
  return {schema:'travnr-pilot-prospective-window-selection-v1',
    seedSha256:sha(request.seed),frameSha256:sha(JSON.stringify(windows)),
    frozenAtUtc:request.frozenAtUtc,windowMinutes:240,eligibleWindows:windows.length,
    selectedWindows:chosen.length,strata,selected:chosen,
    actualSourceReceiptVerified:false,representativeOfAllFlights:false,
    paidProviderCallsMade:false,liveCollectionAuthorized:false,
    warning:'Window selection only; all eligible and missed flights in sampled windows require independent capture denominators. Never replace unsuccessful windows or use these selection weights for a customer itinerary sample.'};
}
const invoked = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invoked) {
  if (process.argv.length !== 3) {
    console.error('Usage: node scripts/pilot-prospective-sample.mjs examples/prospective-windows-synthetic.json');
    process.exitCode = 2;
  } else {
    try { console.log(JSON.stringify(planProspectiveWindows(JSON.parse(readFileSync(process.argv[2], 'utf8'))), null, 2)); }
    catch (e) { console.error(e.message); process.exitCode = 2; }
  }
}
