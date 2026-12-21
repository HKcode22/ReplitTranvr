// Grades frozen live scores against what happened, per horizon. Small samples are labeled as such:
// a 4-5 traveler pilot is a usability check, not statistical proof (PILOT_CONTRACT.md, Stage 1).
const HEADS = ['dot', 'material', 'cancel'];

function auc(rows, head) {
  const pos = rows.filter(r => r.outcome[head] === 1).map(r => r.score[head]);
  const neg = rows.filter(r => r.outcome[head] === 0).map(r => r.score[head]);
  if (pos.length < 5 || neg.length < 5) return null;
  let wins = 0;
  for (const p of pos) for (const n of neg) wins += p > n ? 1 : p === n ? 0.5 : 0;
  return wins / (pos.length * neg.length);
}

export function gradeRows(rows) {
  const by = {};
  for (const H of [24, 6, 2]) {
    const r = rows.filter(x => x.horizon === H && x.score && !x.score.abstain);
    const out = { flights: r.length, abstained: rows.filter(x => x.horizon === H && x.score?.abstain).length };
    for (const head of HEADS) {
      if (!r.length) { out[head] = null; continue; }
      const rate = r.reduce((s, x) => s + x.outcome[head], 0) / r.length;
      const brier = r.reduce((s, x) => s + (x.score[head] - x.outcome[head]) ** 2, 0) / r.length;
      const brierConst = r.reduce((s, x) => s + (rate - x.outcome[head]) ** 2, 0) / r.length;
      const flagged = r.filter(x => x.score[head] >= 0.6);
      const top = [...r].sort((a, b) => b.score[head] - a.score[head]).slice(0, Math.max(1, Math.round(r.length * 0.1)));
      out[head] = {
        rate, meanScore: r.reduce((s, x) => s + x.score[head], 0) / r.length,
        brier, brierSkill: brierConst > 0 ? 1 - brier / brierConst : null, auc: auc(r, head),
        scoredAt0_6: flagged.length, hitRateAt0_6: flagged.length ? flagged.reduce((s, x) => s + x.outcome[head], 0) / flagged.length : null,
        top10HitRate: r.length >= 30 ? top.reduce((s, x) => s + x.outcome[head], 0) / top.length : null,
      };
    }
    out.note = r.length < 200 ? `Only ${r.length} graded flights at ${H} h: read these numbers as a first look, not a result.` : null;
    by[H] = out;
  }
  return { gradedFlights: rows.length, byHorizon: by, updatedAt: rows.reduce((m, x) => Math.max(m, x.gradedAt ?? 0), 0) };
}
