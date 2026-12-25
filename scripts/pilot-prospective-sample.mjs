#!/usr/bin/env node
// Deterministic, outcome-blind window-level feasibility frame planner. No API/network calls.
import { createHash } from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {readBoundedAuditFile,parseAuditJson} from './read-bounded-audit-file.mjs';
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
  const seen = new Set(),airportTiers=new Map();
  const windows = request.windows.map(row => {
    exactKeys(row, WINDOW_KEYS, 'window (no outcome/score/booking input)');
    const { airport, tier, startUtc } = row;
    if (typeof airport !== 'string' || !/^[A-Z]{3}$/.test(airport)) refuse('IATA airport code required');
    if (!TIERS.includes(tier)) refuse('invalid predeclared airport tier');
    const time = instant(startUtc, 'window start');
    // Earliest departure may be at the window start; preserve T-6 eligibility.
    if (time-freeze<6*3600000) refuse('frame must be frozen no later than earliest T-6 cutoff');
    if(airportTiers.has(airport)&&airportTiers.get(airport)!==tier)refuse('airport tier changed inside frame');
    airportTiers.set(airport,tier);
    if (new Date(time).getUTCHours() % 4 !== 0 || new Date(time).getUTCMinutes() !== 0 || new Date(time).getUTCSeconds() !== 0)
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
    try { console.log(JSON.stringify(planProspectiveWindows(parseAuditJson(readBoundedAuditFile(process.argv[2],4*1024*1024))), null, 2)); }
    catch (e) { console.error(e.message); process.exitCode = 2; }
  }
}

// Reconcile all preselected windows, including failures. Report only complete-window
// observed yield; never divide selected/partial flights by a conveniently observed denominator.
export function auditProspectiveWindowCoverage(selection, observations) {
  if (selection?.schema !== 'travnr-pilot-prospective-window-selection-v1' ||
      !Array.isArray(selection.selected) || !Number.isSafeInteger(selection.selectedWindows) ||
      selection.selected.length !== selection.selectedWindows ||
      !Array.isArray(observations)) refuse('selection manifest and observation array required');
  const fields = ['id', 'captureStatus', 'eligibleFlights', 'matchedFlights',
    't2FrozenScores', 'knownCancellationLabels', 'knownMaterialLabels'];
  const selected = new Map(selection.selected.map(w => [w.id,w]));
  if (selected.size !== selection.selected.length) refuse('duplicate selected windows');
  const counts = new Map();
  for (const row of observations) {
    exactKeys(row, fields, 'window observation');
    if (!selected.has(row.id) || counts.has(row.id)) refuse('unknown or duplicate observed window');
    if (!['complete', 'partial', 'missed'].includes(row.captureStatus)) refuse('unknown capture status');
    const values = fields.slice(2).map(k=>row[k]);
    if (row.captureStatus === 'missed') {
      if (!values.every(x=>x===null)) refuse('missed window cannot claim flight counts');
    } else if (row.captureStatus === 'partial') {
      if (row.eligibleFlights!==null || !values.slice(1).every(x=>Number.isSafeInteger(x)&&x>=0))
        refuse('partial window must have unknown full eligibility denominator');
      if (row.t2FrozenScores>row.matchedFlights || row.knownCancellationLabels>row.matchedFlights ||
          row.knownMaterialLabels>row.matchedFlights) refuse('partial counts exceed matched flights');
    } else {
      if (!values.every(x=>Number.isSafeInteger(x)&&x>=0)) refuse('complete window needs all numeric counts');
      if (row.matchedFlights>row.eligibleFlights || row.t2FrozenScores>row.matchedFlights ||
          row.knownCancellationLabels>row.matchedFlights || row.knownMaterialLabels>row.matchedFlights)
        refuse('complete window count hierarchy violated');
    }
    counts.set(row.id,row);
  }
  if (counts.size !== selected.size) refuse('must record every selected window including missed');
  const byTier={}, overall={selected:0,complete:0,partial:0,missed:0,
    eligibleInComplete:0,matchedInComplete:0,t2InComplete:0,
    cancellationLabelsInComplete:0,materialLabelsInComplete:0};
  for (const tier of TIERS) byTier[tier]={...overall};
  for (const [id,w] of selected) {
    if (!TIERS.includes(w.tier)) refuse('invalid selected window tier');
    const row=counts.get(id);
    for (const g of [overall,byTier[w.tier]]) {
      g.selected++;
      g[row.captureStatus]++;
      if (row.captureStatus==='complete') {
        for (const [aggregate,field] of [['eligibleInComplete','eligibleFlights'],['matchedInComplete','matchedFlights'],['t2InComplete','t2FrozenScores'],['cancellationLabelsInComplete','knownCancellationLabels'],['materialLabelsInComplete','knownMaterialLabels']]) {
          const next=g[aggregate]+row[field];
          if(!Number.isSafeInteger(next))refuse('complete window aggregate exceeds safe integer range');
          g[aggregate]=next;
        }
      }
    }
  }
  const decorate=g=>({...g,completeWindowFraction:g.selected?g.complete/g.selected:null,
    t2CaptureFractionWithinComplete:g.eligibleInComplete?g.t2InComplete/g.eligibleInComplete:null,
    materialLabelFractionWithinComplete:g.eligibleInComplete?g.materialLabelsInComplete/g.eligibleInComplete:null,
    allSelectedFlightCaptureRate:null});
  return {schema:'travnr-pilot-prospective-window-coverage-audit-v1',
    selectionFrameSha256:selection.frameSha256,
    overall:decorate(overall),byTier:Object.fromEntries(TIERS.map(t=>[t,decorate(byTier[t])])),
    actualProviderSourceVerified:false,statisticallyRepresentativeOfFlights:false,selectionReconstructedFromFrame:false,
    note:'Partial/missed windows are retained in denominators but have no complete flight census. Complete-window yield is descriptive, not an unbiased all-flight accuracy or capture estimate.'};
}

// Recompute the frozen seeded selection before using aggregate observations.
// Content consistency is not independent timestamp/issuer custody.
export function auditReconstructedProspectiveWindowCoverage(frame,selection,observations){
 const expected=planProspectiveWindows(frame);
 if(!isDeepStrictEqual(selection,expected))refuse('selection differs from original frame and seed reconstruction');
 const result=auditProspectiveWindowCoverage(expected,observations);
 return {...result,selectionReconstructedFromFrame:true,
  independentlyVerifiedFrameFreezeClock:false,independentlyVerifiedFlightRoster:false,
  actualProviderSourceVerified:false,customerReady:false};
}
