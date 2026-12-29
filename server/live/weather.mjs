// Live airport weather for the model, scored exactly as the training code did
// (Murtada's train_horizon_v3.py load_weather/decode_taf_rows): METAR at the scoring moment, TAF read at the
// scheduled departure (origin) and arrival (destination) time. Source: aviationweather.gov Data API (free, no key).
const RE_TS = /\bTS\b|TSRA|TSGR/;
const RE_FZ = /\bFZ\b|FZRA|FZDZ|FZFG|\bSN\b|\bPL\b/;
const BASE = 'https://aviationweather.gov/api/data';

export function parseVisibility(v) {
  if (typeof v === 'number') return Number.isFinite(v)&&v>=0?v:null;
  if (typeof v !== 'string') return null;
  const s=v.trim().replace(/SM$/,'').replace(/\+$/,'').trim();
  const fraction=f=>{const [a,b]=f.split('/').map(Number);return b>0?a/b:null;};
  let n;
  if (/^\d+\s+\d+\/\d+$/.test(s)) {
    const [whole,f]=s.split(/\s+/),part=fraction(f);
    n=part===null?null:Number(whole)+part;
  } else if (/^\d+\/\d+$/.test(s)) n=fraction(s);
  else if (/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(s)) n=Number(s);
  else return null;
  return Number.isFinite(n)&&n>=0?n:null;
}

// Malformed explicitly supplied model fields are not clear-weather evidence.
// Null/omitted fields remain permissible for legitimate partial reports.
// Dec 29 (emptyVisibAbsent): aviationweather.gov sends visib "" on a TAF group that gives no
// visibility (e.g. TEMPO BKN025). Training (IEM CSV) read that as no value (NaN) and scored the
// group from its clouds; with the option on, live reads "" the same way instead of refusing it.
const groupShapeQualified=(g,emptyVisibAbsent=false)=>Boolean(g&&typeof g==='object'&&!Array.isArray(g)&&
  (g.visib==null||(emptyVisibAbsent&&g.visib==='')||parseVisibility(g.visib)!==null)&&
  (g.clouds==null||(Array.isArray(g.clouds)&&g.clouds.every(c=>
    c&&typeof c==='object'&&!Array.isArray(c)&&typeof c.cover==='string'&&
    (c.base==null||(Number.isFinite(c.base)&&c.base>=0)))))&&
  (g.wxString==null||typeof g.wxString==='string')&&
  ['wspd','wgst'].every(k=>g[k]==null||
    ((typeof g[k]==='number'||(typeof g[k]==='string'&&/^\d+(?:\.\d+)?$/.test(g[k])))&&
     Number.isFinite(Number(g[k]))&&Number(g[k])>=0)));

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

// Original live receipts have an explicit local completion clock. Bare
// historical/fixture rows remain decodable as issue-time research proxies;
// they do not prove original receiver availability.
const receivedBy = (row,T) => row && (!Object.hasOwn(row,'receiverObservedAtMs') ||
  (Number.isFinite(row.receiverObservedAtMs) && row.receiverObservedAtMs <= T));

/** Latest METAR observed at or before T (within 3 hours). metars: aviationweather JSON for one station. */
export function metarAt(metars, T) {
  // A METAR observation time is not an unambiguous version identifier. Two
  // station reports at the same newest observation instant can disagree.
  // Arbitrary response ordering must not decide the saved model's weather.
  let latest = -Infinity, reports = [];
  for (const m of Array.isArray(metars) ? metars : []) {
    if (!receivedBy(m,T)) continue;
    const t = typeof m?.obsTime==='number'&&Number.isFinite(m.obsTime)?m.obsTime*1000:NaN;
    if (!Number.isFinite(t) || t > T || T - t > 3 * 3_600_000) continue;
    if (t > latest) { latest = t; reports = [m]; }
    else if (t === latest) reports.push(m);
  }
  if (!reports.length) return { ...UNKNOWN_NOW, known: false };
  if(reports.some(m=>!groupShapeQualified(m)))
    return {...UNKNOWN_NOW,known:false,obsTime:latest,malformedWeatherGroup:true};
  const scored = reports.map(scoreGroup);
  // Compare only the model-relevant decoded fields. Repeated identical
  // METARs are valid, but any same-time category/hazard disagreement is not.
  const first = JSON.stringify(scored[0]);
  if (scored.some(s => JSON.stringify(s) !== first))
    return { ...UNKNOWN_NOW, known: false, obsTime: latest, sourceConflict: true };
  // A parseable station and observation time are not enough. Without
  // visibility OR a measured broken/overcast ceiling there is no decoded
  // model flight category. The saved peer runtime expects a complete
  // weather source (known=true), so abstain rather than supply unknown
  // category paired with fabricated clear/no-hazard zeros.
  if (scored[0].cat === 'UNKNOWN')
    return { ...UNKNOWN_NOW, known: false, obsTime: latest,
      unknownFlightCategory: true };
  return { ...scored[0], known: true, obsTime: latest };
}

/** TAF issued at or before T (within 12 hours), read at target time X. tafs: aviationweather JSON for one station. */
export function tafAt(tafs, T, X, { trainingTail = false, emptyVisibAbsent = false } = {}) {
  const unseen = { ...UNKNOWN_FCST, known: false };
  const eligible=(Array.isArray(tafs)?tafs:[]).filter(t=>receivedBy(t,T))
    .map(t=>({it:Date.parse(t.issueTime),t}))
    .filter(x=>Number.isFinite(x.it)&&x.it<=T&&T-x.it<=12*3_600_000);
  if(!eligible.length)return unseen;
  const mostRecent=eligible.reduce((m,x)=>(x.it>m?x.it:m),-Infinity);
  const newest=eligible.filter(x=>x.it===mostRecent);
  // Same issued minute with differing TAF bodies cannot be adjudicated by
  // arbitrary provider response order.
  if(new Set(newest.map(x=>JSON.stringify(x.t.fcsts??null))).size>1)
    return {...unseen,sourceConflict:true};
  const issue=newest[0];
  if(!Array.isArray(issue.t.fcsts)||!issue.t.fcsts.length||issue.t.fcsts.length>400||
     issue.t.fcsts.some(g=>!g||typeof g!=='object'||Array.isArray(g)||!Number.isFinite(g.timeFrom)))
    return {...unseen,issueTime:issue.it,malformedForecastInventory:true};
  const groups=issue.t.fcsts.map(g=>({...g,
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
  // The team's real TAF decoder has no prevailing BECMG transition rule.
  // Previously any unrecognized group was silently treated as a temporary
  // overlay and a VFR/IFR BASE carried on as if the transition did not
  // exist. A forecast can be timely and correctly bounded yet semantically
  // unsupported. Refuse it instead of inventing a stable prevailing state.
  if(atX.some(g=>!groupShapeQualified(g,emptyVisibAbsent)))
    return {...unseen,issueTime:issue.it,malformedWeatherGroup:true};
  const isSupportedOverlay=g=>['TEMPO','PROB','PROB30','PROB40'].includes(g.fcstChange);
  if (atX.some(g=>!isBase(g)&&!isSupportedOverlay(g)))
    return {...unseen,issueTime:issue.it,unsupportedTransition:true};
  // Dec 28 (opt-in, trainingTail): X falls after the end of every group of the newest
  // issue. Training (train_horizon_v3.py attach_taf: merge_asof backward on the base
  // groups, no end check) read the last prevailing group that started at or before X,
  // with no TEMPO/PROB overlay (those need X inside their window). Off by default,
  // where such a target stays unknown.
  if(trainingTail&&!atX.length&&groups.every(g=>g.to!==null&&g.to<=X)){
    const tail=groups.filter(g=>isBase(g)&&g.from!==null&&g.from<=X).sort((a,b)=>b.from-a.from);
    if(!tail.length)return {...unseen,issueTime:issue.it};
    if(!groupShapeQualified(tail[0],emptyVisibAbsent))return {...unseen,issueTime:issue.it,malformedWeatherGroup:true};
    if(new Set(tail.filter(g=>g.from===tail[0].from).map(g=>
      JSON.stringify([g.visib,g.clouds,g.wxString,g.wspd,g.wgst]))).size>1)
      return {...unseen,issueTime:issue.it,sourceConflict:true};
    const o=scoreGroup(tail[0]);
    if(o.cat==='UNKNOWN')return {...unseen,issueTime:issue.it,unknownPrevailingCategory:true};
    return {...o,tts:0,tifr:0,known:true,issueTime:issue.it,pastForecastEnd:true};
  }
  const candidates=atX.filter(isBase).sort((a,b)=>b.from-a.from);
  if(!candidates.length)return {...unseen,issueTime:issue.it};
  const latest=candidates[0].from;
  if(new Set(candidates.filter(g=>g.from===latest).map(g=>
    JSON.stringify([g.visib,g.clouds,g.wxString,g.wspd,g.wgst]))).size>1)
    return {...unseen,issueTime:issue.it,sourceConflict:true};
  const out=scoreGroup(candidates[0]);
  if (out.cat === 'UNKNOWN')
    return {...unseen,issueTime:issue.it,unknownPrevailingCategory:true};
  let tts=0,tifr=0;
  for(const g of atX.filter(g=>!isBase(g))) {
    const s=scoreGroup(g);
    tts=Math.max(tts,s.ts);
    tifr=Math.max(tifr,s.cat==='IFR'||s.cat==='LIFR'?1:0);
  }
  return {...out,tts,tifr,known:true,issueTime:issue.it};
}

/** Fetches METARs (last 3 hours) and current TAFs for ICAO stations. */
export async function fetchWeather(icaos, {
  fetch = globalThis.fetch, requestDeadlineMs = 9000, receivedAt = () => Date.now(),
  serialGapMs = 0, sleep = ms => new Promise(r => setTimeout(r,ms)), maxAttempts = 3
} = {}) {
  // Never block the complete forecast/observation acquisition indefinitely.
  // One total deadline per independent source family, including retries.
  if (!Number.isSafeInteger(requestDeadlineMs) || requestDeadlineMs < 25 || requestDeadlineMs > 30000)
    throw Error('Invalid bounded weather source deadline');
  if (!Number.isSafeInteger(serialGapMs) || serialGapMs < 0 || serialGapMs > 5000 ||
      !Number.isSafeInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 3)
    throw Error('Invalid bounded weather acquisition policy');
  // Stamp each independently completed response, not the request start
  // or the completion of its sibling. Never trust a provider-supplied
  // receiver clock, and discard a response if our own clock reverses.
  async function acquire(url) {
    const started = receivedAt();
    const rows = await getJson(fetch,url,requestDeadlineMs,maxAttempts);
    const completed = receivedAt();
    // Dec 28: null (not []) when the request failed, so the caller can tell a
    // failed family from a station that has no reports.
    if (!Number.isFinite(started) || !Number.isFinite(completed) ||
        completed < started || !Array.isArray(rows)) return null;
    return rows.filter(x=>x && typeof x==='object' && !Array.isArray(x))
      .map(x=>({...x,receiverObservedAtMs:completed}));
  }
  const ids = [...new Set(icaos.filter(Boolean))];
  const byStation = Object.fromEntries(ids.map(i => [i, { metars: [], tafs: [] }]));
  if (!ids.length) return byStation;
  for (let i = 0; i < ids.length; i += 40) {
    const chunk = ids.slice(i, i + 40).join(',');
    const metarUrl = `${BASE}/metar?ids=${chunk}&format=json&hours=3`;
    const tafUrl = `${BASE}/taf?ids=${chunk}&format=json`;
    let m,t;
    if (serialGapMs) {
      // Rate-spaced probes start each family's deadline after the prior gap.
      m = await acquire(metarUrl);
      await sleep(serialGapMs);
      t = await acquire(tafUrl);
    } else [m,t] = await Promise.all([acquire(metarUrl),acquire(tafUrl)]);
    // A partial/no-data or malformed provider family must not discard a
    // successful independent response. Never iterate an error JSON object as
    // a report array or admit a non-requested station into the model.
    for (const x of Array.isArray(m) ? m : []) {
      if (x && Object.hasOwn(byStation, x.icaoId)) byStation[x.icaoId].metars.push(x);
    }
    for (const x of Array.isArray(t) ? t : []) {
      if (x && Object.hasOwn(byStation, x.icaoId)) byStation[x.icaoId].tafs.push(x);
    }
    for (const id of ids.slice(i, i + 40)) {
      Object.defineProperty(byStation[id], 'metarsOk', { value: Array.isArray(m), enumerable: false });
      Object.defineProperty(byStation[id], 'tafsOk', { value: Array.isArray(t), enumerable: false });
    }
  }
  return byStation;
}

/**
 * Dec 28: one request covers every airport, so one slow answer used to drop that
 * family (reports or forecasts) for every flight in the cycle. When a family's
 * request failed, keep that station's rows from the last good request, each with
 * its own original receipt time, for up to keepMs. metarAt/tafAt still apply their
 * own age limits (3 h observation, 12 h issue), so nothing older than training
 * allows is used and nothing is made up. A family that answered replaces the old
 * rows whole, so a corrected report never sits beside the one it replaced.
 */
export function mergeWeather(old, fresh, T, { metarKeepMs = 90 * 60_000, tafKeepMs = 6 * 3_600_000 } = {}) {
  const out = {};
  // fresh === null: the whole fetch failed; every station counts as failed
  const stations = fresh === null
    ? Object.keys(old ?? {}).map(id => [id, { metars: [], tafs: [], metarsOk: false, tafsOk: false }])
    : Object.entries(fresh ?? {});
  for (const [id, st] of stations) {
    const prev = old?.[id];
    const keep = (rows, ms) => (Array.isArray(rows) ? rows : []).filter(r =>
      Number.isFinite(r?.receiverObservedAtMs) && r.receiverObservedAtMs <= T && T - r.receiverObservedAtMs <= ms);
    const metarsOk = st.metarsOk !== false, tafsOk = st.tafsOk !== false;
    out[id] = {
      metars: metarsOk ? st.metars : keep(prev?.metars, metarKeepMs),
      tafs: tafsOk ? st.tafs : keep(prev?.tafs, tafKeepMs),
    };
    Object.defineProperty(out[id], 'metarsOk', { value: metarsOk, enumerable: false });
    Object.defineProperty(out[id], 'tafsOk', { value: tafsOk, enumerable: false });
  }
  return out;
}

async function getJson(fetch, url, deadlineMs, maxAttempts) {
  const expires = performance.now() + deadlineMs;
  for (let k = 0; k < maxAttempts; k++) {
    const remaining = Math.ceil(expires - performance.now());
    if (remaining <= 0) return null;
    const controller = new AbortController();
    let timer;
    try {
      // Bound headers AND JSON decoding, including injected transports that
      // ignore AbortSignal. Abort the underlying real HTTP call on timeout.
      const data = await Promise.race([
        (async () => {
          const r = await fetch(url, {
            headers: { 'user-agent': 'travnr-pilot-live-feed' },
            signal: controller.signal
          });
          if (r.status === 204) return [];
          if (r.ok) return await r.json();
          throw Error('Weather source HTTP ' + r.status);
        })(),
        new Promise((_, reject) => {
          timer = setTimeout(() => {
            controller.abort();
            reject(Error('Weather source deadline exceeded'));
          }, remaining);
        })
      ]);
      return data;
    } catch { /* no invented data; retry only within the total deadline */ }
    finally {
      clearTimeout(timer);
      controller.abort();
    }
    if (k < maxAttempts - 1) {
      const pause = Math.min(1000 * (k + 1), Math.max(0, expires - performance.now()));
      if (pause > 0) await new Promise(resolve => setTimeout(resolve, pause));
    }
  }
  return null;
}
