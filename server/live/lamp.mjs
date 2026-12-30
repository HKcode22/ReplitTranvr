// Dec 30: NOAA GFS-LAMP station forecasts (free, Iowa Environmental Mesonet) as model inputs.
// Training: plane-source-research build_lamp_features.py over the IEM archive, which keeps the
// 00/06/12/18 UTC runs. Live uses the same runs only (not the hourly ones) so train and live match,
// and a run counts only from runtime + 60 min. No API.market units: IEM is a free public source.
// Not wired into scoring: LIVE_LAMP=on is for shadow use once a model is retrained with these inputs.
export const LAMP_NAMES = ['cig', 'vis', 'wsp', 'gst', 'lp1', 'cp1', 'p01', 'poz', 'pos', 'lp1max', 'cp1max'];
export const LAMP_KEYS = ['o', 'd'].flatMap(s => LAMP_NAMES.map(n => `z_${s}_lamp_${n}`));
export const lampOn = (env = process.env) => env.LIVE_LAMP === 'on';
const MIN = 60_000, H6 = 6 * 60 * MIN;
const num = v => (v === null || v === undefined || v === '' ? NaN : Number(v));

/** Latest 00/06/12/18 UTC run usable at T (epoch ms): runtime <= T - 60 min. */
export function lampRunFor(T) {
  if (!Number.isFinite(T)) return null;
  return Math.floor((T - 60 * MIN) / H6) * H6;
}
export const lampUrl = (iata, runtime) =>
  `https://mesonet.agron.iastate.edu/api/1/mos.json?station=K${iata}&model=LAV&runtime=${new Date(runtime).toISOString().slice(0, 13)}:00Z`;

/** IEM mos.json rows of one run -> Map(ftime ms -> [cig, vis, wsp, gst, lp1, cp1, p01, poz, pos]). */
export function lampRun(rows, runtime) {
  const out = new Map();
  for (const r of Array.isArray(rows) ? rows : []) {
    if (Date.parse(r.runtime_utc + 'Z') !== runtime) continue;
    const ft = Date.parse(r.ftime_utc + 'Z');
    if (Number.isFinite(ft)) out.set(ft, ['cig', 'vis', 'wsp', 'gst', 'lp1', 'cp1', 'p01', 'poz', 'pos'].map(k => num(r[k])));
  }
  return out;
}
// Python round(): half to even, so a :30 departure picks the same hour as training.
function roundHalfEven(x) {
  const f = Math.floor(x), d = x - f;
  if (d > 0.5) return f + 1; if (d < 0.5) return f;
  return f % 2 === 0 ? f : f + 1;
}
// Python max() over a list: keeps the first value unless a later one is greater (NaN never is).
const pyMax = a => a.reduce((m, v) => (v > m ? v : m));

/** One airport side: run = lampRun(...) for lampRunFor(T), or null when not fetched/received by T. */
export function lampSide(run, target) {
  if (!run || !Number.isFinite(target)) return Array(11).fill(NaN);
  const h = roundHalfEven(target / 60 / MIN) * 60 * MIN, row = run.get(h);
  if (!row) return Array(11).fill(NaN);
  const win = [-2, -1, 0, 1, 2].map(k => run.get(h + k * 60 * MIN)).filter(Boolean);
  return [...row, pyMax(win.map(w => w[4])), pyMax(win.map(w => w[5]))];
}

// Shared source admission for feature construction and shadow gap accounting.
// The local receipt cannot precede the original run or follow the prediction cutoff.
// A successful HTTP response without any matching rows is not an available run.
export function lampRunAvailable(r, T) {
  const want = lampRunFor(T);
  return want !== null && r?.runtime === want &&
    Number.isFinite(r.receivedAt) && r.receivedAt >= want && r.receivedAt <= T &&
    r.run instanceof Map && r.run.size > 0;
}

/** runs: { [iata]: { runtime, receivedAt, run } }. Unknown values are null, never zero. */
export function lampFeatures(runs, { origin, dest, T, dep, arr }) {
  const z = {};
  for (const [s, apt, target] of [['o', origin, dep], ['d', dest, arr]]) {
    const r = runs?.[apt];
    const ok = lampRunAvailable(r, T);
    const v = lampSide(ok ? r.run : null, target);
    LAMP_NAMES.forEach((n, i) => { z[`z_${s}_lamp_${n}`] = Number.isFinite(v[i]) ? v[i] : null; });
  }
  return z;
}

/** Fetch the run usable at T for each airport (one free IEM request per airport and run; a run never
 * changes, so cache = { get(key), set(key, value) } keeps it). Returns the runs object lampFeatures takes. */
export async function fetchLampRuns(apts, T, { fetch = globalThis.fetch, cache, receivedAt = () => Date.now(), timeoutMs = 15000 } = {}) {
  const runtime = lampRunFor(T), out = {};
  if (runtime === null) return out;
  for (const apt of [...new Set(apts)].filter(a => /^[A-Z]{3}$/.test(a))) {
    const key = `lamp/${apt}/${runtime}`;
    let hit = cache ? await cache.get(key) : null;
    const validCache = v => v?.runtime === runtime &&
      Number.isFinite(v.receivedAt) && v.receivedAt >= runtime &&
      Array.isArray(v.rows) && lampRun(v.rows, runtime).size > 0;
    if (!validCache(hit)) {
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), timeoutMs);
      try {
        const r = await fetch(lampUrl(apt, runtime), { headers: { 'user-agent': 'travnr-pilot-live-feed' }, signal: ctl.signal });
        if (!r.ok) continue;
        const j = await r.json(), rows = Array.isArray(j?.data) ? j.data : [];
        if (ctl.signal.aborted) continue;
        hit = { runtime, receivedAt: receivedAt(), rows };
        if (!validCache(hit)) continue;
        if (cache) await cache.set(key, hit);
      } catch { continue; }
      finally { clearTimeout(timer); }
    }
    out[apt] = { runtime, receivedAt: hit.receivedAt, run: lampRun(hit.rows, runtime) };
  }
  return out;
}
