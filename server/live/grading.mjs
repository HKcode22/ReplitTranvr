// Descriptive shadow evaluation, not independently qualified BTS gate truth.
const HEADS = ['dot', 'material', 'cancel'];
const validP = p => Number.isFinite(p) && p >= 0 && p <= 1;
const knownY = y => y === 0 || y === 1;
// Legacy receipts remain descriptive; malformed explicit digests cannot
// masquerade as the legacy cohort or a verified model package.
export function modelArtifactIdentity(r){
 if(!Object.hasOwn(r,'modelArtifactSetSha256'))return 'LEGACY_UNBOUND';
 const d=r.modelArtifactSetSha256;
 return typeof d==='string'&&/^[a-f0-9]{64}$/.test(d)?d:null;
}

// Rank-sum AUC, O(n log n) with average ranks for ties.
function auc(rows, head) {
  const a = rows.map(r => ({ p: r.score[head], y: r.outcome[head] })).sort((x,y) => x.p-y.p);
  const pos = a.reduce((s,x)=>s+x.y,0), neg = a.length-pos;
  if(pos<5 || neg<5) return null;
  let sum = 0;
  for(let i=0;i<a.length;) {
    let j=i+1;
    while(j<a.length && a[j].p===a[i].p) j++;
    let positives=0;
    for(let k=i;k<j;k++) positives+=a[k].y;
    sum+=positives*(i+1+j)/2;
    i=j;
  }
  return (sum-pos*(pos+1)/2)/(pos*neg);
}

export function admitGradeRows(rows,{quarantinedFrozenHashes=new Set()}={}) {
  const distinct = new Set(), groups = new Map();
  let invalidIdentityRows=0, quarantinedFrozenGradeRecords=0;
  for(const r of rows) {
    // Preserve raw receipt count but never publish score metrics from a reused frozen identity.
    if(quarantinedFrozenHashes.has(r?.hash)){quarantinedFrozenGradeRecords++;continue;}
    if(typeof r?.flightKey!=='string' || !r.flightKey || ![24,6,2].includes(r.horizon)) {
      invalidIdentityRows++; continue;
    }
    distinct.add(r.flightKey);
    const k=JSON.stringify([r.flightKey,r.horizon]);
    if(!groups.has(k)) groups.set(k,[]);
    groups.get(k).push(r);
  }
  // A customer itinerary may repeat a flight. Identical scores/labels are counted once;
  // disagreements are excluded, not cherry-picked according to outcome or score.
  const admitted=[], conflicts={24:0,6:0,2:0};
  let duplicateRecords=0;
  const signature=r=>JSON.stringify([r.modelVersion??null,modelArtifactIdentity(r),r.score?.abstain??null,
    ...HEADS.map(h=>validP(r.score?.[h])?r.score[h]:null),
    ...HEADS.map(h=>knownY(r.outcome?.[h])?r.outcome[h]:null)]);
  for(const g of groups.values()) {
    duplicateRecords+=g.length-1;
    if(g.some(r=>signature(r)!==signature(g[0]))) { conflicts[g[0].horizon]++;continue; }
    admitted.push(g[0]);
  }
  return {admitted,conflicts,duplicateRecords,invalidIdentityRows,quarantinedFrozenGradeRecords,
    gradedFlights:distinct.size,gradedFlightHorizons:groups.size};
}

export function gradeRows(rows,opts={}) {
  const {admitted,conflicts,duplicateRecords,invalidIdentityRows,quarantinedFrozenGradeRecords,
    gradedFlights,gradedFlightHorizons}=admitGradeRows(rows,opts);
  const by={};
  for(const H of [24,6,2]) {
    const h=admitted.filter(x=>x.horizon===H);
    const scored=h.filter(x=>x.score && !x.score.abstain && HEADS.some(k=>validP(x.score[k])));
    const versions=[...new Set(scored.map(r=>r.modelVersion??'UNKNOWN'))].sort();
    const artifacts=[...new Set(scored.map(modelArtifactIdentity))];
    const mixed=versions.length>1||artifacts.length>1||artifacts.includes(null);
    const out={flights:scored.length,eligibleGradedIdentities:h.length+conflicts[H],
      abstained:h.filter(x=>x.score?.abstain).length,
      invalidScoreRows:h.length-scored.length-h.filter(x=>x.score?.abstain).length,
      conflictingFlightHorizonGroups:conflicts[H],modelVersions:versions,modelArtifactIdentities:artifacts.slice().sort(),headCoverage:{}};
    for(const head of HEADS) {
      const r=scored.filter(x=>validP(x.score[head])&&knownY(x.outcome?.[head]));
      out.headCoverage[head]={knownLabelValidScore:r.length,
        unknownLabel:scored.filter(x=>!knownY(x.outcome?.[head])).length,
        invalidProbability:scored.filter(x=>!validP(x.score[head])).length};
      if(!r.length || mixed) {out[head]=null;continue;}
      const positives=r.reduce((s,x)=>s+x.outcome[head],0),rate=positives/r.length;
      const brier=r.reduce((s,x)=>s+(x.score[head]-x.outcome[head])**2,0)/r.length;
      const brierConst=rate*(1-rate);
      const flagged=r.filter(x=>x.score[head]>=0.6);
      const hits=flagged.reduce((s,x)=>s+x.outcome[head],0);
      const top=[...r].sort((a,b)=>b.score[head]-a.score[head]||a.flightKey.localeCompare(b.flightKey)).slice(0,Math.max(1,Math.round(r.length*.1)));
      out[head]={count:r.length,positives,rate,meanScore:r.reduce((s,x)=>s+x.score[head],0)/r.length,
        brier,brierSkill:brierConst>0?1-brier/brierConst:null,
        brierSkillBaseline:'observed cohort prevalence (descriptive; not a frozen training baseline)',
        auc:auc(r,head),scoredAt0_6:flagged.length,hitRateAt0_6:flagged.length?hits/flagged.length:null,
        falseReviewsAt0_6:flagged.length-hits,missedEventsAt0_6:positives-hits,
        recallAt0_6:positives?hits/positives:null,
        top10HitRate:r.length>=30?top.reduce((s,x)=>s+x.outcome[head],0)/top.length:null};
    }
    out.note=mixed?'Mixed model versions or unqualified artifact identities: pooled target metrics withheld.':scored.length<200?`Only ${scored.length} graded flights at ${H} h: read these numbers as a first look, not a result.`:null;
    by[H]=out;
  }
  return {gradedFlights,gradedFlightHorizons,rawGradeRecords:rows.length,
    duplicateRecords,invalidIdentityRows,quarantinedFrozenGradeRecords,byHorizon:by,customerReady:false,
    physicalGateOutLabelsVerified:false,updatedAt:rows.reduce((m,x)=>Math.max(m,x?.gradedAt??0),0)};
}


// Denominator accounting for every frozen score, including never-graded flights.
// The denominator is ONLY frozen flight/horizon pairs; it cannot infer the
// missing entire airport-window or customer-selection population.
// A chain digest is a one-record identity, not a transferable grade token.
// Detect inconsistent reuse across partitions before aggregating either
// outcome coverage or reviewer capacity. Exact repeats remain deduplicable.
// This is a diagnostic, not a substitute for cryptographic chain verification.
export function conflictingFrozenHashes(rows){
 const first=new Map(),conflicts=new Set();
 for(const r of rows){
  if(typeof r?.hash!=='string'||!r.hash)continue;
  const sig=JSON.stringify([r.flightKey??null,r.horizon??null,r.modelVersion??null,modelArtifactIdentity(r),
   r.departure??null,r.scheduledArrival??null,r.bookingBinding??null,r.scoredAt??null,r.input?.origin??null,r.input?.dest??null,
   r.input?.flight??null,r.input?.carrier??null,r.score?.abstain??null,
   ...HEADS.map(h=>validP(r.score?.[h])?r.score[h]:null)]);
  if(first.has(r.hash)&&first.get(r.hash)!==sig)conflicts.add(r.hash);
  else if(!first.has(r.hash))first.set(r.hash,sig);
 }
 return conflicts;
}
export function frozenOutcomeCoverage(scoreRows, statusByHash) {
  if(!Array.isArray(scoreRows) || !statusByHash || typeof statusByHash!=='object' ||
    Array.isArray(statusByHash))throw Error('PILOT_FROZEN_COVERAGE_REFUSED: score/status inputs');
  const groups=new Map();let invalidRows=0,duplicateFrozenRows=0;
  const hashConflicts=conflictingFrozenHashes(scoreRows);
  for(const r of scoreRows){
    if(typeof r?.flightKey!=='string'||!r.flightKey||![2,6,24].includes(r.horizon)||
       typeof r.hash!=='string'||!r.hash){
      invalidRows++;continue;
    }
    const status=Object.hasOwn(statusByHash,r.hash)?statusByHash[r.hash]:undefined;
    if(status!==undefined&&status!=='graded'&&status!=='no-outcome')
      throw Error('PILOT_FROZEN_COVERAGE_REFUSED: unexpected grade status');
    const key=JSON.stringify([r.flightKey,r.horizon]);
    if(!groups.has(key))groups.set(key,{horizon:r.horizon,statuses:[]});
    else duplicateFrozenRows++;
    groups.get(key).statuses.push(hashConflicts.has(r.hash)?'hash-conflict':status??'pending');
  }
  const by={};
  for(const h of [24,6,2]){
    const rows=[...groups.values()].filter(x=>x.horizon===h);
    const summary={frozenFlightHorizons:rows.length,gradedFlightHorizons:0,
      noOutcomeAfterGrace:0,pendingOutcome:0,conflictingDuplicateStatus:0,conflictingHashGroups:0};
    for(const r of rows){
      const v=[...new Set(r.statuses)];
      if(v.includes('hash-conflict'))summary.conflictingHashGroups++;
      else if(v.length>1)summary.conflictingDuplicateStatus++;
      else if(v[0]==='graded')summary.gradedFlightHorizons++;
      else if(v[0]==='no-outcome')summary.noOutcomeAfterGrace++;
      else summary.pendingOutcome++;
    }
    summary.observedOutcomeShareOfFrozen=summary.frozenFlightHorizons?
      summary.gradedFlightHorizons/summary.frozenFlightHorizons:null;
    summary.totalEligibleFlightsOrWindows=null;
    by[h]=summary;
  }
  return {schema:'travnr-pilot-shadow-frozen-outcome-coverage-v1',
    rawFrozenScoreRecords:scoreRows.length,distinctFrozenFlightHorizons:groups.size,
    duplicateFrozenRecords:duplicateFrozenRows,invalidFrozenSourceRows:invalidRows,
    conflictingFrozenHashCount:hashConflicts.size,
    byHorizon:by,allEligibleFlightCoverage:null,
    qualifiedGateOutTruth:false,customerReady:false,
    note:'A scored-flight denominator does not include never-enrolled or never-frozen flights. Censoring and model-version/target missingness must be reported alongside any observed-only Brier or AUC.'};
}
