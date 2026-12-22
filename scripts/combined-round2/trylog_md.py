import pandas as pd, sys
t = pd.read_csv('out/tries/TRY_LOG.tsv', sep='\t', header=None, names=['id','h','period','month','top10','recall','auc','brier','desc','env'])
t = t[~t.id.str.startswith('x_')]
base = {2: 't00_base', 6: 't20_base', 24: 't30_base'}
rows = []
for _, r in t.iterrows():
    b = t[(t.id == base[r.h]) & (t.period == r.period)]
    d = (r.top10 - b.top10.iloc[0]) * 100 if len(b) else float('nan')
    rows.append(dict(try_id=r.id, horizon=f"{r.h} h", month=r.month, hit_rate=f"{100*r.top10:.1f}%", vs_base=f"{d:+.1f}", auc=f"{r.auc:.3f}", brier_skill=f"{r.brier:.3f}", change=r.desc))
out = pd.DataFrame(rows)
md = '# Round 2 try log\n\nEvery try, in order. Hit rate = share of the riskiest 10% of flights each day that were disrupted (15+ min late, cancelled or diverted). "vs base" = points against the v1 recipe on the same month and horizon. Practice months only: Sep 2026, Jul 2025, Jan 2026.\n\n'
md += '| ' + ' | '.join(out.columns) + ' |\n|' + '---|' * len(out.columns) + '\n'
for _, r in out.iterrows(): md += '| ' + ' | '.join(map(str, r.values)) + ' |\n'
open(sys.argv[1], 'w').write(md); print(md[-2500:])
