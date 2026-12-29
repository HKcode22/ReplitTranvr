#!/usr/bin/env node
// Dec 28: side-by-side grading of a candidate model on a live run's own frozen inputs.
// Each frozen score row keeps the exact input the live model saw at the freeze (plan inputs already
// qualified). The candidate scores that same input at the same horizon, so both models face identical,
// as-of information. Grades come from the run itself. The live run is never touched.
//
// Fair test: a flight counts only if it departed after the candidate's training cut-off
// (--trained-through, or manifest.liveTrainedThrough), so the candidate never saw its outcome.
//   node scripts/live-compare.mjs --prefix travnr-live-experiment-11/ --candidate models/candidates/c1 --trained-through 2026-12-29
//   node scripts/live-compare.mjs --dir <live data folder> --candidate <model dir>
// Writes <out>/compare.json and <out>/compare.md, and appends one line to <out>/history.jsonl.
import { mkdirSync, writeFileSync, appendFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadModel, loadedModelIdentity } from '../server/live/scoring.mjs';
import { loadCombined, scoreCombined } from '../server/ml/combined/combined-model.mjs';
import { readRun } from './live-explain.mjs';
import { modelArtifactIdentity, conflictingFrozenHashes } from '../server/live/grading.mjs';
import { isDeepStrictEqual } from 'node:util';
import { canonical, sha256 } from '../server/live/util.mjs';

export const HEADS = ['dot', 'cancel', 'material'];
export const MIN_ROWS = 150; // graded score rows on unseen flights before any promotion

export function auc(ps, ys) {
  const a=ps.map((p,i)=>({p,y:ys[i]})).sort((x,y)=>x.p-y.p);
  const pos=ys.reduce((sum,y)=>sum+y,0),neg=ys.length-pos;
  if(!pos||!neg)return null;
  let ranks=0;
  for(let i=0;i<a.length;){
    let j=i+1;while(j<a.length&&a[j].p===a[i].p)j++;
    for(let k=i;k<j;k++)if(a[k].y===1)ranks+=(i+1+j)/2;
    i=j;
  }
  return (ranks-pos*(pos+1)/2)/(pos*neg);
}
export const brier = (ps, ys) => ps.length ? ps.reduce((s, p, i) => s + (p - ys[i]) ** 2, 0) / ps.length : null;
/** Share of real events among the riskiest 10% (at least one row). */
export function topHit(ps, ys, share = 0.1) {
  if (!ps.length) return null;
  const k = Math.max(1, Math.round(ps.length * share));
  const order = ps.map((p, i) => [p, i]).sort((a, b) => b[0] - a[0]).slice(0, k);
  return order.reduce((s, [, i]) => s + ys[i], 0) / k;
}

/** Validate the complete exported chain against its separately read head.
 * No mutation, repair, trusted timestamp or independent custody claim. */
export function verifyExportedScoreChain(scores,head) {
  const fail=reason=>({ok:false,reason,records:scores.length,independentCustodyVerified:false});
  if(!head||!Number.isSafeInteger(head.count)||head.count<1||typeof head.hash!=='string')
    return fail('HEAD_MISSING_OR_INVALID');
  const rows=new Map(),next=new Map();
  for(const r of scores){
    if(!r||typeof r.hash!=='string'||!/^[a-f0-9]{64}$/.test(r.hash)||typeof r.prevHash!=='string')
      return fail('INVALID_RECORD');
    const {hash,...body}=r;
    if(sha256(canonical(body))!==hash)return fail('HASH_MISMATCH');
    if(rows.has(hash)){
      if(!isDeepStrictEqual(rows.get(hash),r))return fail('CONFLICTING_HASH');
      continue;
    }
    if(next.has(r.prevHash))return fail('CHAIN_FORK');
    rows.set(hash,r);next.set(r.prevHash,hash);
  }
  if(rows.size!==head.count)return fail('COUNT_MISMATCH');
  let hash='genesis',count=0;
  const visited=new Set();
  while(next.has(hash)){
    hash=next.get(hash);
    if(visited.has(hash))return fail('CYCLE');
    visited.add(hash);count++;
  }
  if(count!==rows.size||hash!==head.hash)return fail('HEAD_OR_LINK_MISMATCH');
  return {ok:true,records:scores.length,uniqueRecords:count,headHash:hash,independentCustodyVerified:false};
}

/** Pairs every graded frozen score with the candidate's score on the same frozen input. */
export function pairRows(scores, grades, candidate, { trainedThrough = null } = {}) {
  const cut = trainedThrough ? Date.parse(trainedThrough + 'T00:00:00Z') + 86400000 : null;
  if (trainedThrough !== null && (!/^\d{4}-\d{2}-\d{2}$/.test(trainedThrough) || !Number.isFinite(cut) || new Date(cut-86400000).toISOString().slice(0,10)!==trainedThrough)) throw Error('Invalid candidate training cutoff');
  const groups=new Map(),byHash=new Map(),hashConflicts=conflictingFrozenHashes(scores);
  const first=new Map();
  const audit={rawFrozenRecords:scores.length,rawGradeRecords:grades.length,duplicateFrozenRecords:0,
    duplicateGradeRecords:0,conflictingFrozenHashes:0,conflictingGradeHashes:0,invalidBinding:0,
    invalidFrozenIdentity:0,ungraded:0,abstained:0,candidateRefused:0,duplicateFlightHorizons:0,
    conflictingFlightHorizons:0,distinctFlights:0,legacyArtifactRows:0};
  for(const r of scores){
    if(typeof r?.hash!=='string'||!r.hash)continue;
    if(first.has(r.hash)){
      audit.duplicateFrozenRecords++;
      if(!isDeepStrictEqual(first.get(r.hash),r))hashConflicts.add(r.hash);
    }else first.set(r.hash,r);
  }
  audit.conflictingFrozenHashes=hashConflicts.size;
  const gradeConflicts=new Set();
  for(const g of grades){
    if(typeof g?.hash!=='string'||!g.hash)continue;
    if(byHash.has(g.hash)){
      audit.duplicateGradeRecords++;
      if(!isDeepStrictEqual(byHash.get(g.hash),g))gradeConflicts.add(g.hash);
    }else byHash.set(g.hash,g);
  }
  audit.conflictingGradeHashes=gradeConflicts.size;
  let seenInTraining=0;
  for(const r of first.values()){
    if(hashConflicts.has(r.hash)||gradeConflicts.has(r.hash))continue;
    const artifact=modelArtifactIdentity(r);
    if(typeof r.flightKey!=='string'||!r.flightKey||![24,6,2].includes(r.horizon)||
      !Number.isFinite(r.departure)||!Number.isFinite(r.scoredAt)||r.scoredAt>=r.departure||artifact===null){
      audit.invalidFrozenIdentity++;continue;
    }
    if(cut!==null&&r.departure<cut){seenInTraining++;continue;}
    const g=byHash.get(r.hash);
    if(!g?.outcome){audit.ungraded++;continue;}
    // Exact frozen binding; a hash alone is not authority to transfer a grade.
    if(g.flightKey!==r.flightKey||g.horizon!==r.horizon||g.departure!==r.departure||
      g.scoredAt!==r.scoredAt||(g.modelVersion??null)!==(r.modelVersion??null)||
      modelArtifactIdentity(g)!==artifact||!isDeepStrictEqual(g.score,r.score)||
      !Number.isFinite(g.gradedAt)||g.gradedAt<r.departure){audit.invalidBinding++;continue;}
    if(!r.input||!r.score||r.score.abstain){audit.abstained++;continue;}
    let c;
    try{c=scoreCombined(candidate,r.input,r.horizon);}catch{audit.candidateRefused++;continue;}
    if(!c||c.abstain){audit.candidateRefused++;continue;}
    const row={hash:r.hash,flightKey:r.flightKey,horizon:r.horizon,departure:r.departure,
      modelVersion:r.modelVersion??null,artifact,live:r.score,cand:c,outcome:g.outcome};
    const k=JSON.stringify([r.flightKey,r.horizon]);
    if(!groups.has(k))groups.set(k,[]);
    groups.get(k).push(row);
  }
  const rows=[];
  const signature=r=>[r.departure,r.modelVersion,r.artifact,r.live,r.cand,r.outcome];
  for(const group of groups.values()){
    audit.duplicateFlightHorizons+=group.length-1;
    if(group.some(r=>!isDeepStrictEqual(signature(r),signature(group[0])))){audit.conflictingFlightHorizons++;continue;}
    rows.push(group[0]);
  }
  audit.distinctFlights=new Set(rows.map(r=>r.flightKey)).size;
  audit.legacyArtifactRows=rows.filter(r=>r.artifact==='LEGACY_UNBOUND').length;
  return {rows,seenInTraining,audit};
}

export function metrics(rows) {
  const out = {};
  for (const H of [...new Set(rows.map(r => r.horizon))].sort((a, b) => b - a).concat('all')) {
    const at = H === 'all' ? rows : rows.filter(r => r.horizon === H);
    const identities=new Set(at.map(r=>JSON.stringify([r.modelVersion??null,r.artifact??'LEGACY_UNBOUND'])));
    const mixed=identities.size>1;
    out[H] = {};
    for (const h of HEADS) {
      const use = at.filter(r => [0,1].includes(r.outcome?.[h]) && Number.isFinite(r.live?.[h]) && r.live[h]>=0 && r.live[h]<=1 && Number.isFinite(r.cand?.[h]) && r.cand[h]>=0 && r.cand[h]<=1);
      const ys = use.map(r => r.outcome[h]);
      const m = ps => ({ auc: auc(ps, ys), brier: brier(ps, ys), top10: topHit(ps, ys) });
      out[H][h] = { n: use.length, events: ys.reduce((s, y) => s + y, 0), mixedModelIdentity:mixed, live: mixed?{auc:null,brier:null,top10:null}:m(use.map(r => r.live[h])), candidate: mixed?{auc:null,brier:null,top10:null}:m(use.map(r => r.cand[h])) };
    }
  }
  return out;
}

/** Diagnostic signal only: independent signed promotion gate is sole authority. */
export function decide(m) {
  const d = m.all?.dot;
  if (!d || d.n < MIN_ROWS) return { promote: false, why: `only ${d?.n ?? 0} graded unseen rows (need ${MIN_ROWS})` };
  if(d.mixedModelIdentity)return {promote:false,researchSignal:false,why:'mixed frozen model identities; pooled metrics withheld'};
  if (d.events === 0 || d.events === d.n) return { promote: false, why: 'no mix of on-time and late flights yet' };
  const better = d.candidate.brier < d.live.brier, rankOk = (d.candidate.auc ?? 0) >= (d.live.auc ?? 0) - 0.005;
  const cancelOk = !(m.all.cancel?.events > 0) || (m.all.cancel.candidate.brier <= m.all.cancel.live.brier * 1.02);
  return { promote: false, researchSignal: better && rankOk && cancelOk,
    why: `late-arrival Brier ${d.live.brier.toFixed(4)} live vs ${d.candidate.brier.toFixed(4)} candidate; AUC ${(d.live.auc ?? NaN).toFixed(3)} vs ${(d.candidate.auc ?? NaN).toFixed(3)}${cancelOk ? '' : '; cancellation Brier worse'}` };
}

export function markdown(res) {
  const f = x => x === null || x === undefined || !Number.isFinite(x) ? 'n/a' : x.toFixed(3);
  const lines = [`# Live model vs candidate on the same frozen inputs`, '',
    `Run: ${res.run}. Candidate: ${res.candidate.version} (${res.candidate.dir}). Trained through: ${res.trainedThrough ?? 'not given'}.`,
    `Unseen graded rows: ${res.rows}. Rows left out as possibly in candidate training: ${res.seenInTraining}.`,
    `Distinct paired flights: ${res.audit?.distinctFlights ?? 'unknown'}; duplicate/conflict and missing-grade accounting: ${res.audit ? JSON.stringify(res.audit) : 'not supplied'}.`,
    `Exported frozen score chain: ${res.chain?.ok?'internal hash/head consistency verified':res.chain?.reason??'not verified'}; no independent custody claim.`,
    'Descriptive observed-only comparison; neither independent outcome truth nor all-scheduled coverage is established.',
    `Decision: HOLD — research comparison only; ${res.decision.researchSignal ? 'favorable diagnostic signal' : 'no favorable diagnostic signal'} (${res.decision.why}).`, '',
    '| Horizon | Head | n | events | AUC live | AUC cand | Brier live | Brier cand | top10 live | top10 cand |', '|---|---|---|---|---|---|---|---|---|---|'];
  for (const [H, heads] of Object.entries(res.metrics)) for (const [h, v] of Object.entries(heads))
    lines.push(`| ${H} | ${h} | ${v.n} | ${v.events} | ${f(v.live.auc)} | ${f(v.candidate.auc)} | ${f(v.live.brier)} | ${f(v.candidate.brier)} | ${f(v.live.top10)} | ${f(v.candidate.top10)} |`);
  return lines.join('\n') + '\n';
}

async function main() {
  const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
  const dir = arg('--dir'), prefix = arg('--prefix'), candDir = arg('--candidate'), out = arg('--out') || 'compare-out';
  if (!candDir || (!dir && !prefix)) { console.error('usage: live-compare.mjs (--prefix P | --dir D) --candidate <model dir> [--trained-through YYYY-MM-DD] [--out dir]'); process.exit(2); }
  const manifest = JSON.parse(readFileSync(join(candDir, 'manifest.json'), 'utf8'));
  const declared = manifest.liveTrainedThrough ?? null;
  const supplied = arg('--trained-through');
  if (!declared && !supplied) throw Error('Candidate training cutoff required');
  if (declared && supplied && supplied < declared) throw Error('Cannot override manifest training cutoff with an earlier date');
  const trainedThrough = supplied ?? declared;
  const { scores, grades, chainHead } = await readRun({ dir, prefix, includeChainHead:true });
  const chain=verifyExportedScoreChain(scores,chainHead);
  const candidate = loadCombined(candDir);
  const { rows, seenInTraining, audit } = chain.ok ? pairRows(scores, grades, candidate, { trainedThrough }) : {rows:[],seenInTraining:0,audit:{rawFrozenRecords:scores.length,rawGradeRecords:grades.length,withheldForChain:true}};
  const m = metrics(rows);
  const res = { at: new Date().toISOString(), run: prefix ?? dir, live: loadedModelIdentity(loadModel()), candidate: { dir: candDir, version: manifest.version },
    trainedThrough, rows: rows.length, seenInTraining, audit, chain, metrics: m, decision: chain.ok?decide(m):{promote:false,researchSignal:false,why:'exported score chain not verified: '+chain.reason} };
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'compare.json'), JSON.stringify(res, null, 1));
  writeFileSync(join(out, 'compare.md'), markdown(res));
  appendFileSync(join(out, 'history.jsonl'), JSON.stringify({ at: res.at, run: res.run, candidate: res.candidate.version, rows: res.rows, decision: res.decision }) + '\n');
  console.log(markdown(res));
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch(e => { console.error(e); process.exit(1); });
