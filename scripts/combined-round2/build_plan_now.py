"""Dec 30: z_o_plan_now / z_d_plan_now for training, the twin of faaFeatures(planNow) in server/live/faa.mjs.
Needs data/faa_plans.parquet (faa_adv_parse.py) and data/faa_plans_until.parquet (faa_until_parse.py).
Latest operations plan sent by T (AFTER, UNTIL or constraint lines), at most 18 h old; value is
1 + level of an UNTIL program at the airport whose end is at or after T, else 0; NaN when no fresh plan.
Usage: python3 build_plan_now.py KEYS.parquet OUT.parquet   (KEYS has T (UTC, datetime or ns), origin, dest)"""
import sys, numpy as np, pandas as pd
HR = 3_600_000_000_000
def ns(x): return pd.to_datetime(x).values.astype('datetime64[ns]').astype(np.int64)
def plan_now(Tn, apt_o, apt_d, P, U):
    sigs = np.sort(np.unique(np.concatenate([ns(P.sig), ns(U.sig)])))
    k = np.searchsorted(sigs, Tn, 'right') - 1
    latest = np.where(k >= 0, sigs[np.maximum(k, 0)], -1); fresh = (k >= 0) & (Tn - latest <= 18 * HR)
    u = U.assign(s=ns(U.sig), e=ns(U.end), l=U.lvl + 1)
    out = {}
    for side, apt in (('o', apt_o), ('d', apt_d)):
        v = np.zeros(len(Tn), np.float32)
        df = pd.DataFrame({'s': latest, 'apt': apt, 't': Tn, 'i': np.arange(len(Tn))})
        j = df.merge(u[['s', 'apt', 'e', 'l']], on=['s', 'apt'])
        j = j[j.e >= j.t]
        if len(j):
            best = j.groupby('i').l.max(); v[best.index.to_numpy()] = best.to_numpy()
        out[f'z_{side}_plan_now'] = np.where(fresh, v, np.nan).astype(np.float32)
    return out
if __name__ == '__main__':
    K = pd.read_parquet(sys.argv[1])
    P = pd.read_parquet('data/faa_plans.parquet'); U = pd.read_parquet('data/faa_plans_until.parquet')
    Tn = K['T'].to_numpy() if np.issubdtype(K['T'].dtype, np.integer) else ns(K['T'])
    z = plan_now(Tn, K.origin.to_numpy(), K.dest.to_numpy(), P, U)
    out = K.assign(**z); out.to_parquet(sys.argv[2], index=False)
    print(len(out), {c: float(np.nanmean(out[c] > 0)) for c in z})
