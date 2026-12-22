// Descriptive shadow evaluation, not independently qualified BTS gate truth.
const HEADS = ['dot', 'material', 'cancel'];
const validP = p => Number.isFinite(p) && p >= 0 && p <= 1;
const knownY = y => y === 0 || y === 1;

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

export function gradeRows(rows) {
  const by = {}, distinct = new Set(), groups = new Map();
  let invalidIdentityRows=0;
  for(const r of rows) {
    if(typeof r.flightKey!=='string' || !r.flightKey || ![24,6,2].includes(r.horizon)) {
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
  const signature=r=>JSON.stringify([r.modelVersion??null,r.score?.abstain??null,
    ...HEADS.map(h=>validP(r.score?.[h])?r.score[h]:null),
    ...HEADS.map(h=>knownY(r.outcome?.[h])?r.outcome[h]:null)]);
  for(const g of groups.values()) {
    duplicateRecords+=g.length-1;
    if(g.some(r=>signature(r)!==signature(g[0]))) { conflicts[g[0].horizon]++;continue; }
    admitted.push(g[0]);
  }
  for(const H of [24,6,2]) {
    const h=admitted.filter(x=>x.horizon===H);
    const scored=h.filter(x=>x.score && !x.score.abstain && HEADS.some(k=>validP(x.score[k])));
    const versions=[...new Set(scored.map(r=>r.modelVersion??'UNKNOWN'))].sort();
    const out={flights:scored.length,eligibleGradedIdentities:h.length+conflicts[H],
      abstained:h.filter(x=>x.score?.abstain).length,
      invalidScoreRows:h.length-scored.length-h.filter(x=>x.score?.abstain).length,
      conflictingFlightHorizonGroups:conflicts[H],modelVersions:versions,headCoverage:{}};
    for(const head of HEADS) {
      const r=scored.filter(x=>validP(x.score[head])&&knownY(x.outcome?.[head]));
      out.headCoverage[head]={knownLabelValidScore:r.length,
        unknownLabel:scored.filter(x=>!knownY(x.outcome?.[head])).length,
        invalidProbability:scored.filter(x=>!validP(x.score[head])).length};
      if(!r.length || versions.length>1) {out[head]=null;continue;}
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
    out.note=versions.length>1?'Mixed model versions: pooled target metrics withheld.':scored.length<200?`Only ${scored.length} graded flights at ${H} h: read these numbers as a first look, not a result.`:null;
    by[H]=out;
  }
  return {gradedFlights:distinct.size,gradedFlightHorizons:groups.size,rawGradeRecords:rows.length,
    duplicateRecords,invalidIdentityRows,byHorizon:by,customerReady:false,
    physicalGateOutLabelsVerified:false,updatedAt:rows.reduce((m,x)=>Math.max(m,x.gradedAt??0),0)};
}
