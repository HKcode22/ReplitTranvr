// Live airport weather for the model, scored exactly as the training code did
// (Murtada's train_horizon_v3.py load_weather/decode_taf_rows): METAR at the scoring moment, TAF read at the
// scheduled departure (origin) and arrival (destination) time. Source: aviationweather.gov Data API (free, no key).
const RE_TS = /\bTS\b|TSRA|TSGR/;
const RE_FZ = /\bFZ\b|FZRA|FZDZ|FZFG|\bSN\b|\bPL\b/;
const BASE = 'https://aviationweather.gov/api/data';

export function parseVisibility(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return v;
  const s = String(v).trim().replace('+', '').replace('SM', '');
  if (/^\d+\s+\d+\/\d+$/.test(s)) { const [w, f] = s.split(/\s+/); const [a, b] = f.split('/').map(Number); return Number(w) + a / b; }
  if (/^\d+\/\d+$/.test(s)) { const [a, b] = s.split('/').map(Number); return a / b; }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Flight category, thunder, freezing and wind flags from one report or forecast group. */
export function scoreGroup({ visib, clouds, wxString, wspd, wgst }) {
  const vis = parseVisibility(visib);
  let ceil = Infinity;
  for (const c of clouds ?? []) {
    const cov = String(c.cover ?? '').toUpperCase();
    if ((cov === 'BKN' || cov === 'OVC') && Number.isFinite(c.base)) ceil = Math.min(ceil, c.base);
  }
  const v = vis ?? Infinity;
  const cat = vis === null && ceil === Infinity ? 'UNKNOWN'
    : (v < 1 || ceil < 500) ? 'LIFR' : (v < 3 || ceil < 1000) ? 'IFR' : (v < 5 || ceil < 3000) ? 'MVFR' : 'VFR';
  const wx = String(wxString ?? '').toUpperCase();
  return {
    cat, ts: RE_TS.test(wx) ? 1 : 0, fz: RE_FZ.test(wx) ? 1 : 0,
    windy: (Number(wgst) || 0) >= 25 || (Number(wspd) || 0) >= 30 ? 1 : 0,
  };
}

const UNKNOWN_NOW = { cat: 'UNKNOWN', ts: 0, fz: 0, windy: 0 };
const UNKNOWN_FCST = { cat: 'UNKNOWN', ts: 0, fz: 0, windy: 0, tts: 0, tifr: 0 };

/** Latest METAR observed at or before T (within 3 hours). metars: aviationweather JSON for one station. */
export function metarAt(metars, T) {
  let best = null;
  for (const m of metars ?? []) {
    const t = (m.obsTime ?? 0) * 1000;
    if (t <= T && T - t <= 3 * 3_600_000 && (!best || t > best.t)) best = { t, m };
  }
  return best ? { ...scoreGroup(best.m), known: true, obsTime: best.t } : { ...UNKNOWN_NOW, known: false };
}

/** TAF issued at or before T (within 12 hours), read at target time X. tafs: aviationweather JSON for one station. */
export function tafAt(tafs, T, X) {
  const unseen = { ...UNKNOWN_FCST, known: false };
  const eligible=(tafs??[]).map(t=>({it:Date.parse(t.issueTime),t}))
    .filter(x=>Number.isFinite(x.it)&&x.it<=T&&T-x.it<=12*3_600_000);
  if(!eligible.length)return unseen;
  const mostRecent=Math.max(...eligible.map(x=>x.it));
  const newest=eligible.filter(x=>x.it===mostRecent);
  // Same issued minute with differing TAF bodies cannot be adjudicated by
  // arbitrary provider response order.
  if(new Set(newest.map(x=>JSON.stringify(x.t.fcsts??null))).size>1)
    return {...unseen,sourceConflict:true};
  const issue=newest[0];
  const groups=(issue.t.fcsts??[]).map(g=>({...g,
    from:Number.isFinite(g.timeFrom)?g.timeFrom*1000:null,
    to:Number.isFinite(g.timeTo)?g.timeTo*1000:null}));
  const isBase=g=>g.fcstChange===null||g.fcstChange===undefined||g.fcstChange==='FM';
  // Forecast validity is [from,to); never continue a stale or unbounded
  // BASE/TEMPO group indefinitely just because its start precedes X.
  if(groups.some(g=>g.from!==null&&g.from<=X&&
    (g.to===null || !Number.isFinite(g.to) || g.to<=g.from)))
    return {...unseen,issueTime:issue.it,unknownSegmentBounds:true};
  const atX=groups.filter(g=>g.from!==null&&g.to!==null&&
    g.from<=X&&X<g.to);
  const candidates=atX.filter(isBase).sort((a,b)=>b.from-a.from);
  if(!candidates.length)return {...unseen,issueTime:issue.it};
  const latest=candidates[0].from;
  if(new Set(candidates.filter(g=>g.from===latest).map(g=>
    JSON.stringify([g.visib,g.clouds,g.wxString,g.wspd,g.wgst]))).size>1)
    return {...unseen,issueTime:issue.it,sourceConflict:true};
  const out=scoreGroup(candidates[0]);
  let tts=0,tifr=0;
  for(const g of atX.filter(g=>!isBase(g))) {
    const s=scoreGroup(g);
    tts=Math.max(tts,s.ts);
    tifr=Math.max(tifr,s.cat==='IFR'||s.cat==='LIFR'?1:0);
  }
  return {...out,tts,tifr,known:true,issueTime:issue.it};
}

/** Fetches METARs (last 3 hours) and current TAFs for ICAO stations. */
export async function fetchWeather(icaos, { fetch = globalThis.fetch } = {}) {
  const ids = [...new Set(icaos.filter(Boolean))];
  const byStation = Object.fromEntries(ids.map(i => [i, { metars: [], tafs: [] }]));
  if (!ids.length) return byStation;
  for (let i = 0; i < ids.length; i += 40) {
    const chunk = ids.slice(i, i + 40).join(',');
    const [m, t] = await Promise.all([
      getJson(fetch, `${BASE}/metar?ids=${chunk}&format=json&hours=3`),
      getJson(fetch, `${BASE}/taf?ids=${chunk}&format=json`),
    ]);
    for (const x of m ?? []) byStation[x.icaoId]?.metars.push(x);
    for (const x of t ?? []) byStation[x.icaoId]?.tafs.push(x);
  }
  return byStation;
}

async function getJson(fetch, url) {
  for (let k = 0; k < 3; k++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'travnr-pilot-live-feed' } });
      if (r.status === 204) return [];
      if (r.ok) return await r.json();
    } catch { /* retry */ }
    await new Promise(res => setTimeout(res, 1000 * (k + 1)));
  }
  return null;
}
