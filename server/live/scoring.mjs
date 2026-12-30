// Scores watched flights with pinned combined V3 weights and V3.1 FAA shadow policy and freezes the 24, 6 and 2 hour scores before departure.
// Frozen scores are append-only and hash-chained, so a score cannot be changed after its flight leaves
// (the same rule as the research tests: predictions are hashed before any outcome is read).
import { missingModelInputs } from './provenance.mjs';
import { join, dirname } from 'node:path';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadCombined, scoreCombined } from '../ml/combined/combined-model.mjs';
import { featureVector } from '../ml/combined/features.mjs';
import { auditImplicitModelDefaults } from '../ml/combined/implicit-defaults.mjs';
import { canonical, sha256, HOUR } from './util.mjs';
import { readJson, writeJson, appendJsonl } from './store.mjs';

export const HORIZONS = [24, 6, 2];
// This binds the booked leg version, not an airline-issued schedule or rights.
export function frozenBookingBinding(tripId, flightIndex, flight) {
  const fields=['carrier','flightNumber','date','origin','dest','departureLocal','arrivalLocal'];
  if(typeof tripId!=='string'||!/^[a-zA-Z0-9_-]{1,128}$/.test(tripId)||
     !Number.isSafeInteger(flightIndex)||flightIndex<0||flightIndex>11||
     !flight||!fields.every(k=>typeof flight[k]==='string'&&flight[k].length>0&&flight[k].length<=32))
    return null;
  return sha256(canonical(['travnr-frozen-booked-leg-v1',tripId,flightIndex,...fields.map(k=>flight[k])]));
}
const isBookingBinding=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
export const FREEZE_WINDOW_H = 0.25;   // nominal H to H minus 15 minutes; actual lead is recorded
export const MODEL_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'models', 'combined', 'v3');
export const OFFICIAL_SHADOW_POLICY = 'travnr-combined-v3.1-faa-plan';
export const OFFICIAL_SHADOW_ARTIFACT_SHA256 = '49789cc5ebad6a09615bade42c827d027a36c8e653d807d41b17fd11f7593693';

// Identify the exact saved artifacts, not merely the friendly version string.
// The loader uses .gz preferentially; hash the same physical bytes. A digest
// is not approval, provenance or evidence of training/live feature parity.
export function savedModelIdentity(dir = MODEL_DIR) {
  const manifestBytes=readFileSync(join(dir,'manifest.json'));
  const manifest=JSON.parse(manifestBytes);
  const names=new Set(['support.json']);
  for(const h of manifest.horizons)
    for(const parts of Object.values(h.heads))
      for(const c of parts){names.add(c.meta);names.add(c.model);}
  const entries=[{name:'manifest.json',sha256:sha256(manifestBytes)}];
  for(const name of [...names].sort()){
    if(typeof name!=='string'||! /^[A-Za-z0-9_.-]+\.json$/.test(name))throw Error('PILOT_MODEL_ARTIFACT_PATH_REFUSED');
    const file=existsSync(join(dir,name+'.gz'))?name+'.gz':name;
    entries.push({name:file,sha256:sha256(readFileSync(join(dir,file)))});
  }
  return {version:manifest.version,horizonsHours:manifest.horizons.map(h=>h.hours).sort((a,b)=>b-a),
    componentCount:manifest.horizons.reduce((n,h)=>n+Object.values(h.heads).reduce((s,c)=>s+c.length,0),0),
    artifactCount:entries.length,artifactSetSha256:sha256(canonical(entries))};
}
let cached = null;
const loadedIdentities=new WeakMap();
export const loadModel = (dir = MODEL_DIR) => {
  if(cached?.dir===dir)return cached.bundle;
  const entries=new Map();
  const bundle=loadCombined(dir,{onArtifact(name,bytes){
    const digest=sha256(bytes);
    if(entries.has(name)&&entries.get(name)!==digest)throw Error('PILOT_MODEL_ARTIFACT_CHANGED_DURING_LOAD');
    entries.set(name,digest);
  }});
  const names=[...entries.keys()].filter(x=>x!=='manifest.json').sort((a,b)=>{
    // Match savedModelIdentity's logical-name ordering even when compressed.
    const logical=x=>x.endsWith('.gz')?x.slice(0,-3):x;
    return logical(a)<logical(b)?-1:logical(a)>logical(b)?1:0;
  });
  if(!entries.has('manifest.json'))throw Error('PILOT_LOADED_MODEL_MANIFEST_MISSING');
  const identity=Object.freeze({version:bundle.manifest.version,
    horizonsHours:Object.freeze(bundle.horizons.map(h=>h.hours).sort((a,b)=>b-a)),
    componentCount:bundle.horizons.reduce((n,h)=>n+Object.values(h.heads).reduce((s,c)=>s+c.length,0),0),
    artifactCount:entries.size,
    artifactSetSha256:sha256(canonical(['manifest.json',...names].map(name=>({name,sha256:entries.get(name)}))))});
  if(dir===MODEL_DIR && (identity.version!=='travnr-combined-v3'||identity.artifactSetSha256!==OFFICIAL_SHADOW_ARTIFACT_SHA256||identity.componentCount!==9||identity.horizonsHours.join(',')!=='24,6,2'))throw Error('PILOT_OFFICIAL_MODEL_ARTIFACT_REFUSED');
  loadedIdentities.set(bundle,identity);
  cached={dir,bundle};
  return bundle;
};
export function loadedModelIdentity(bundle){
  const identity=loadedIdentities.get(bundle);
  if(!identity)throw Error('PILOT_LOADED_MODEL_IDENTITY_MISSING');
  return identity;
}

export function officialShadowBinding(bundle=loadModel()){
 const identity=loadedModelIdentity(bundle);
 if(identity.version!=='travnr-combined-v3'||identity.artifactSetSha256!==OFFICIAL_SHADOW_ARTIFACT_SHA256)throw Error('PILOT_OFFICIAL_MODEL_ARTIFACT_REFUSED');
 return {policy:OFFICIAL_SHADOW_POLICY,artifactSetSha256:identity.artifactSetSha256};
}
export function assertShadowBinding(actual,expected){
 if(!actual||!expected||actual.policy!==expected.policy||actual.artifactSetSha256!==expected.artifactSetSha256)throw Error('PILOT_EXPERIMENT_MODEL_BINDING_REFUSED');
 return true;
}
/** An existing experiment must never be silently reassigned to a different model.
 * The caller checks whether a persisted state exists before setting a new binding. */
export function bindExperimentModel(state,binding,{existing=false}={}){
 if(existing){assertShadowBinding(state.modelBinding,binding);return state;}
 if(state.modelBinding)assertShadowBinding(state.modelBinding,binding);
 return {...state,modelBinding:{...binding}};
}

/** The frozen horizon due now, or null. */
export function dueHorizon(hoursLeft, frozen = []) {
  for (const H of HORIZONS) if (!frozen.includes(H) && hoursLeft <= H && hoursLeft > H - FREEZE_WINDOW_H) return H;
  return null;
}
/** Horizons that were never frozen and can no longer be (the feed was off at the time). */
export const missedHorizons = (hoursLeft, frozen = []) => HORIZONS.filter(H => !frozen.includes(H) && hoursLeft <= H - FREEZE_WINDOW_H);

/** Legacy DOT-first component only, retained for existing research UI compatibility.
 * It is NOT completeness of cancellation/material, original-source receipt or rights. */
export function inputCoverage(bundle, input, H) {
  const hz = bundle.horizons.find(h => h.hours === H) ?? bundle.horizons.at(-1);
  const meta = hz.heads.dot[0].meta;
  const v = featureVector(meta, input);
  const known = v.filter(x => !Number.isNaN(x)).length;
  return { known, total: v.length, share: known / v.length };
}

/** Research numeric input completeness for EVERY saved head and ensemble component.
 * NaN/Infinity are missing; already-filled numeric defaults can still be scientifically
 * UNQUALIFIED for a real T-minus source. This does not authorize a live prediction. */
export function inputCoverageByHead(bundle, input, H) {
  const hz = bundle.horizons.find(h => h.hours === H) ?? bundle.horizons.at(-1);
  if (!hz || !hz.heads || ['dot','cancel','material'].some(h => !Array.isArray(hz.heads[h]) || !hz.heads[h].length))
    throw Error('PILOT_COMBINED_HEAD_COVERAGE_MISSING_SAVED_COMPONENT');
  const result = {};
  for (const head of ['dot','cancel','material']) {
    const components = hz.heads[head].map(part => {
      const v = featureVector(part.meta, input);
      const total = v.length;
      const known = v.filter(Number.isFinite).length;
      const defaults=auditImplicitModelDefaults(part.meta,input,v);
      return {known,total,share:total?known/total:0,
        explicitInputKnown:defaults.explicitInputKnown,
        explicitInputShare:defaults.explicitInputShare,
        implicitDefaulted:defaults.implicitDefaulted,
        implicitDefaultNames:defaults.implicitDefaultNames,
        structuralWarningCount:defaults.structuralWarningCount,
        structuralWarningNames:defaults.structuralWarningNames,
        nonFiniteFeatureCount:defaults.nonFiniteFeatureCount,
        nonFiniteFeatureNames:defaults.nonFiniteFeatureNames};
    });
    const known=components.reduce((n,x)=>n+x.known,0);
    const total=components.reduce((n,x)=>n+x.total,0);
    const explicitInputKnown=components.reduce((n,x)=>n+x.explicitInputKnown,0);
    const implicitDefaulted=components.reduce((n,x)=>n+x.implicitDefaulted,0);
    const implicitDefaultNames=[...new Set(components.flatMap(x=>x.implicitDefaultNames))].sort();
    const structuralWarningNames=[...new Set(components.flatMap(x=>x.structuralWarningNames))].sort();
    const nonFiniteFeatureNames=[...new Set(components.flatMap(x=>x.nonFiniteFeatureNames))].sort();
    const nonFiniteFeatureCount=components.reduce((n,x)=>n+x.nonFiniteFeatureCount,0);
    const structuralWarningCount=components.reduce((n,x)=>n+x.structuralWarningCount,0);
    result[head]={known,total,share:total?known/total:0,components,
      explicitInputKnown,implicitDefaulted,implicitDefaultNames,
      structuralWarningCount,structuralWarningNames,
      nonFiniteFeatureCount,nonFiniteFeatureNames,
      explicitInputShare:total?explicitInputKnown/total:0,
      sourceReceiptsIndependentlyVerified:false,
      numericCoverageIsNotProofOfPublicationOrReceiveClock:true};
  }
  return result;
}

/**
 * Dec 27 parity fix. These inputs come from a national feed (carrier network-wide
 * record, the plane's own 30-day record, its type's 60-day record) or from weeks of our
 * own log (route padding, busier-than-usual, yesterday's airport record, taxi time).
 * Live, they stay unknown for most or all of the experiment. The saved models almost never
 * saw them missing in training, so a null pushes the 2 h and 6 h scores far up for every
 * flight (6 h DOT mean 0.78 vs 0.25 on the saved parity rows, rank correlation 0.57).
 * When live has no value, use the median of the 360 saved parity rows instead
 * (6 h DOT mean 0.24, rank correlation 0.92). The constants come from the October 2026 parity fixture archive, not the
 * full training set. They do not use a new flight's outcome; generalization
 * and leakage-free selection are not established by this fixture replay.
 * A real live value always wins. The score names every input it defaulted and keeps
 * the score without defaults, so the two can be compared. Coverage counts stay honest:
 * they are computed before the defaults go in. z_model (a category code) and
 * z_ftyp_type60 (often missing in training) are left unknown.
 */
export const LIVE_UNKNOWN_INPUT_DEFAULTS = Object.freeze({
  z_car_d1_rate: 0.1956591159105301, z_car_d1_canc: 0.002076356206089258,
  z_car_d3_rate: 0.20569279789924622, z_car_d3_canc: 0.0030643243808299303,
  z_car_day_vs_typ: 1.0163395404815674,
  z_tail30_rate: 0.19512194395065308, z_tail30_canc: 0.001923076924867928,
  z_tail30_n: 4.905274868011475, z_tail7_rate: 0.1764705926179886,
  z_type60_rate: 0.2465602457523346, z_type60_canc: 0.004169718828052282,
  z_pad: 5.90679931640625, z_pad_ratio: 1.0400444269180298,
  z_org_hour_vs_typ: 1.0574712753295898, z_dst_arrhour_vs_typ: 1,
  z_org_day_vs_typ: 1.0163170099258423,
  z_org_d1_rate: 0.17721518874168396, z_org_d1_canc: 0.0023255813866853714,
  z_dst_d1_rate: 0.1875, z_dst_d1_canc: 0.0028235295321792364,
  z_orgcar_d1_rate: 0.17518247663974762, z_orgcar_d1_canc: 0.005769230891019106,
  z_org_taxiout30: 18.1259708404541,
});
// Dec 27 (Karim): no fill-ins. The medians above are no longer applied; they stay here so
// frozen records from the parity-row-median-v1 run (prefix -6) can still be read and checked.
export const PARITY_ROW_MEDIAN_POLICY = 'parity-row-median-v1';
export const LIVE_UNKNOWN_INPUT_POLICY = 'strict-all-inputs-v1';

/** Research only: keep historical legacy DOT coverage, add all-head visibility. */
export function score(bundle, input, hoursLeft, fixedH) {
  const identity=loadedModelIdentity(bundle);
  if(identity.version!=='travnr-combined-v3'||identity.artifactSetSha256!==OFFICIAL_SHADOW_ARTIFACT_SHA256)throw Error('PILOT_OFFICIAL_MODEL_ARTIFACT_REFUSED');
  // The existing live FAA parser does not independently retain complete posting-clock
  // custody. Unknown is NaN in the saved encoder, never a no-plan numeric zero.
  const extra={...input.extra};
  // Dec 27: plan inputs are kept only when the FAA posting time and our receipt time
  // prove each plan was public before the cutoff (faa.mjs planClockQualified).
  const planOk=input.faaPlanClock==='POSTED_BY_CUTOFF',inboundPlanOk=input.faaInboundPlanClock==='POSTED_BY_CUTOFF';
  if(!planOk){extra.z_o_plan=null;extra.z_d_plan=null;if('z_o_plan_now' in extra){extra.z_o_plan_now=null;extra.z_d_plan_now=null;}}
  if(!inboundPlanOk)extra.z_in_o_plan=null;
  // Dec 27: strict-all-inputs-v1. Nothing is filled in. missingInputs lists every model
  // value that is unknown or silently defaulted; the feed decides from its source gaps.
  const qualifiedInput={...input,extra};
  const s=scoreCombined(bundle,qualifiedInput,fixedH??hoursLeft);
  const coverageByHead=inputCoverageByHead(bundle,qualifiedInput,s.horizonHours);
  const missingInputs=missingModelInputs(coverageByHead);
  return {...s,modelVersion:OFFICIAL_SHADOW_POLICY,faaPlanStatus:planOk?'POSTED_BY_CUTOFF':'UNKNOWN_POSTING_CLOCK',qualifiedInput,
    unknownInputPolicy:LIVE_UNKNOWN_INPUT_POLICY,missingInputs,complete:missingInputs.length===0,
    coverage:inputCoverage(bundle,qualifiedInput,s.horizonHours),coverageByHead};
}


/**
 * Repair ONLY the write-order window where a SHA-valid score was appended
 * before its separate head.json pointer could be persisted. The local feed
 * holds one exclusive lease; run this ONCE at cycle admission, before any
 * provider call. Never truncate/rewrite a scored row or accept a forged head
 * that is not a prefix of the surviving immutable hash chain.
 */
export async function reconcileFrozenChainHead(store, { includeHorizonIndex = false } = {}) {
  // Reuse the SAME verified append-only chain traversal to recover a flight
  // manifest missing after a crash. Do not index unauthenticated score rows.
  const verifiedHorizonIndex = includeHorizonIndex ? new Map() : null;
  const files=(await store.list('scores/')).filter(f=>/^scores\/\d{4}-\d{2}-\d{2}\.jsonl$/.test(f)).sort();
  let previous='genesis',count=0,last=null;
  const historicalHashes=['genesis'];
  for(const f of files) {
    const raw=await store.read(f);
    if(typeof raw!=='string') throw Error('PILOT_FROZEN_CHAIN_MISSING_SOURCE_LOG');
    for(const line of raw.split('\n').filter(Boolean)) {
      let row;
      try { row=JSON.parse(line); } catch { throw Error('PILOT_FROZEN_CHAIN_INVALID_JSON'); }
      if(!row || typeof row!=='object' || Array.isArray(row) ||
         typeof row.hash!=='string' || !/^[0-9a-f]{64}$/.test(row.hash) ||
         row.prevHash!==previous) throw Error('PILOT_FROZEN_CHAIN_INTEGRITY_REFUSED');
      const {hash,...body}=row;
      if(sha256(canonical(body))!==hash) throw Error('PILOT_FROZEN_CHAIN_INTEGRITY_REFUSED');
      previous=hash;count++;historicalHashes.push(hash);
      last=row.flightKey+'@'+row.horizon;
      if (verifiedHorizonIndex && typeof row.tripId === 'string' &&
          row.tripId.length > 0 && Number.isSafeInteger(row.flightIndex) &&
          Number.isFinite(row.departure) && HORIZONS.includes(row.horizon)) {
        // Legacy rows remain hash-valid historical evidence, but cannot prove
        // which booking version was frozen. Null forces explicit readback HOLD.
        const binding=isBookingBinding(row.bookingBinding)?row.bookingBinding:null;
        const identity = JSON.stringify([row.tripId, row.flightIndex, row.departure,binding]);
        if (!verifiedHorizonIndex.has(identity)) verifiedHorizonIndex.set(identity, new Set());
        const horizons = verifiedHorizonIndex.get(identity);
        if (horizons.has(row.horizon))
          throw Error('PILOT_FROZEN_CHAIN_DUPLICATE_FLIGHT_HORIZON_REFUSED');
        horizons.add(row.horizon);
      }
    }
  }
  const head=await readJson(store,'scores/head.json',{hash:'genesis',count:0});
  if(!head || !Number.isSafeInteger(head.count) || head.count<0 ||
     typeof head.hash!=='string' || head.count>count ||
     historicalHashes[head.count]!==head.hash)
    throw Error('PILOT_FROZEN_CHAIN_HEAD_NOT_PREFIX_OF_VERIFIED_LOG');
  const index = verifiedHorizonIndex ? {verifiedHorizonIndex} : {};
  if(head.count===count) return {recovered:false,count,headHash:previous,...index};
  // This head is an actual earlier prefix: a process crash after appending
  // scores, not malicious deletion/corruption. Repair the pointer only.
  await writeJson(store,'scores/head.json',{hash:previous,count,last});
  return {recovered:true,count,previousHeadCount:head.count,headHash:previous,...index};
}

/** Restore ONLY a missing flight's horizon index from already verified,
 * immutable signed-in-chain rows. Crash after append/head but before this
 * mutable manifest must NEVER cause a second frozen score. Does not alter
 * original score logs or invent a score for a different departure version. */
export async function restoreFrozenHorizonManifest(store, verifiedHorizonIndex,
    {tripId, flightIndex, departure, serviceDate, bookingBinding}) {
  if (!(verifiedHorizonIndex instanceof Map) ||
      typeof tripId !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(tripId) ||
      !Number.isSafeInteger(flightIndex) || flightIndex < 0 || flightIndex > 11 ||
      !Number.isFinite(departure) || !isBookingBinding(bookingBinding) || typeof serviceDate !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(serviceDate))
    throw Error('PILOT_FROZEN_MANIFEST_IDENTITY_REFUSED');
  const key = JSON.stringify([tripId,flightIndex,departure,bookingBinding]);
  // The mutable file path contains service day, not the actual departure
  // version. The SAME booking/id/day can be legitimately rescheduled; an
  // older signed-in-chain score for that trip/index must NEVER suppress a
  // later-version due score or be silently reused to reconstruct its index.
  // Quarantine the ambiguous booking instead of pretending that the old
  // mutable manifest proves the rebooked flight was scored.
  for (const oldIdentity of verifiedHorizonIndex.keys()) {
    let identity;
    try { identity = JSON.parse(oldIdentity); }
    catch { throw Error('PILOT_FROZEN_VERIFIED_INDEX_INVALID'); }
    if (!Array.isArray(identity) || identity.length!==4)
      throw Error('PILOT_FROZEN_VERIFIED_INDEX_INVALID');
    if (identity[0]===tripId && identity[1]===flightIndex) {
      if(identity[2]!==departure)
        throw Error('PILOT_FROZEN_MANIFEST_SCHEDULE_VERSION_CONFLICT');
      if(identity[3]!==bookingBinding)
        throw Error('PILOT_FROZEN_MANIFEST_BOOKING_BINDING_CONFLICT');
    }
  }
  const path = `frozen/${tripId}-${flightIndex}-${serviceDate}.json`;
  const original = await readJson(store,path,{horizons:[]});
  if (!original || typeof original !== 'object' ||
      !Array.isArray(original.horizons) ||
      original.horizons.some(h => !HORIZONS.includes(h)))
    throw Error('PILOT_FROZEN_MANIFEST_INVALID');
  const originalReceipts = verifiedHorizonIndex.get(key) ?? new Set();
  if (!(originalReceipts instanceof Set) ||
      [...originalReceipts].some(h => !HORIZONS.includes(h)))
    throw Error('PILOT_FROZEN_VERIFIED_INDEX_INVALID');
  // A mutable frozen manifest is only a cache. An extra horizon without a
  // same-flight/version receipt in the verified immutable score chain can
  // falsely suppress due scoring. Refuse forged/legacy unproved horizons
  // rather than treating them as a successful frozen prediction.
  if (original.horizons.some(h=>!originalReceipts.has(h)))
    throw Error('PILOT_FROZEN_MANIFEST_UNVERIFIED_HORIZON_REFUSED');
  const missing = [...originalReceipts].filter(h=>!original.horizons.includes(h));
  if (!missing.length) return {manifest:original,restored:0};
  const manifest={...original,
    horizons:[...new Set([...original.horizons,...missing])].sort((a,b)=>b-a)};
  await writeJson(store,path,manifest);
  return {manifest,restored:missing.length};
}

/**
 * Appends one frozen score. record: { flightKey, tripIds, horizon, scoredAt, departure, input, missing, score }.
 * Returns the stored row with its chain hash.
 */
export async function freeze(store, record) {
  const head = await readJson(store, 'scores/head.json', { hash: 'genesis', count: 0 });
  const body = { ...record, prevHash: head.hash };
  const hash = sha256(canonical(body));
  const row = { ...body, hash };
  const day = new Date(record.scoredAt).toISOString().slice(0, 10);
  await appendJsonl(store, `scores/${day}.jsonl`, [row]);
  await writeJson(store, 'scores/head.json', { hash, count: head.count + 1, last: row.flightKey + '@' + row.horizon });
  return row;
}

/** Re-checks the chain over every stored score; returns {ok, count, brokenAt}. */
export async function verifyChain(store) {
  const files = (await store.list('scores/')).filter(f => f.endsWith('.jsonl'));
  let prev = 'genesis', count = 0;
  for (const f of files) {
    for (const line of ((await store.read(f)) ?? '').split('\n').filter(Boolean)) {
      const row = JSON.parse(line);
      const { hash, ...body } = row;
      if (row.prevHash !== prev || sha256(canonical(body)) !== hash) return { ok: false, count, brokenAt: `${f}#${count}` };
      prev = hash; count++;
    }
  }
  const head = await readJson(store, 'scores/head.json', { hash: 'genesis', count: 0 });
  return { ok: head.hash === prev && head.count === count, count };
}

export const hoursBetween = (a, b) => (b - a) / HOUR;
