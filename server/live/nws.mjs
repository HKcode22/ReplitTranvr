// SPC convective outlooks and NWS watches, warnings and advisories at an airport, for the v2 model.
// Same source (Iowa State IEM point services) and rules as research/model-showdown/scripts/round2/
// nws_fetch.py and build_extra_live.py: an outlook counts once its product is issued, a VTEC event once it starts.
const IEM = 'https://mesonet.agron.iastate.edu/json';
const HR = 3_600_000;
const TH = { TSTM: 1, MRGL: 2, SLGT: 3, ENH: 4, MDT: 5, HIGH: 6 };
const CAT = {
  winter: ['WS', 'BZ', 'IS', 'WW', 'LE', 'ZR', 'WC'], wind: ['HW', 'WI', 'EW'], fog: ['FG', 'ZF'],
  trop: ['HU', 'TR', 'SS', 'HI', 'TI'], svr: ['SV', 'TO'], flood: ['FF', 'FA'], heat: ['EH', 'HT', 'XH'],
};
const LV = { W: 3, A: 2, Y: 1, S: 1 };
export const NWS_CATEGORIES = Object.keys(CAT);

/** point: {spc1, spc2, spc3, vtec} as fetched below. X = scheduled time at that airport, T = scoring time. */
export function nwsFeatures(point, X, T) {
  // A point snapshot received after the scoring cutoff is FUTURE data, even
  // if all individual outlooks claim older product-issue timestamps. Never
  // backfill a prior research prediction from a later HTTP response.
  if (point && Object.hasOwn(point, 'fetchedAt') &&
      (!Number.isFinite(point.fetchedAt) || point.fetchedAt > T)) point = null;
  // A failed provider family is MISSING, never equivalent to a zero hazard.
  // All three independent SPC horizons are required for exact categorical
  // severity; a partial response cannot prove that no stronger risk exists.
  const spcKnown = [1,2,3].every(day=>Array.isArray(point?.[`spc${day}`]));
  const vtecKnown = Array.isArray(point?.vtec);
  const out = { spc: spcKnown ? 0 : null };
  for (const c of NWS_CATEGORIES) out[c] = vtecKnown ? 0 : null;
  if (!spcKnown && !vtecKnown) return { ...out, known:false, spcKnown, vtecKnown };
  if (spcKnown) for (const day of [1, 2, 3]) {
    for (const o of point[`spc${day}`]) {
      const iss = Date.parse(o.utc_issue), exp = Date.parse(o.utc_expire), pis = Date.parse(o.utc_product_issue);
      if (X >= iss && X < exp && T >= pis) out.spc = Math.max(out.spc, TH[o.threshold] ?? 0);
    }
  }
  if (vtecKnown) for (const e of point.vtec) {
    if (!e.issue || !e.expire) continue;
    const iss = Date.parse(e.issue), exp = Date.parse(e.expire);
    for (const [c, ph] of Object.entries(CAT)) {
      if (!ph.includes(e.phenomena)) continue;
      if (T >= iss && iss <= X + HR && exp >= X - HR) out[c] = Math.max(out[c], LV[e.significance] ?? 1);
    }
  }
  return { ...out, known: spcKnown && vtecKnown, spcKnown, vtecKnown };
}

/** Fetch three SPC outlook families and VTEC independently, with one total
 * bounded point-source deadline. Keep successful families when another fails.
 * fetchedAt records after the HTTP bodies are received (NOT original issue
 * clock, independent durable custody, or permission for commercial use). */
export async function fetchPoint({ lat, lon }, now, {
  fetch = globalThis.fetch, receivedAt = () => Date.now(), requestDeadlineMs = 9000
} = {}) {
  if (!Number.isFinite(now) || !Number.isSafeInteger(requestDeadlineMs) ||
      requestDeadlineMs < 25 || requestDeadlineMs > 30000)
    throw Error('Invalid bounded NWS point request or original cutoff');
  const sdate = new Date(now - 3 * 86_400_000).toISOString().slice(0, 10);
  const edate = new Date(now + 2 * 86_400_000).toISOString().slice(0, 10);
  const deadline = performance.now() + requestDeadlineMs;
  const urls = [1,2,3].map(day =>
    `${IEM}/spcoutlook.py?lat=${lat}&lon=${lon}&last=0&day=${day}&cat=categorical`);
  urls.push(`${IEM}/vtec_events_bypoint.py?lat=${lat}&lon=${lon}&sdate=${sdate}&edate=${edate}`);
  // Fetch source families concurrently: one indefinitely blocked HTTP body
  // must not prevent receipt of a different successful outlook or VTEC.
  const [one,two,three,v] = await Promise.all(urls.map(url=>getJson(fetch,url,deadline)));
  const r = {};
  for(const [day,d] of [[1,one],[2,two],[3,three]]) {
    r[`spc${day}`] = Array.isArray(d?.outlooks)
      ? d.outlooks.filter(o => Date.parse(o.utc_expire) >= now - 86_400_000) : null;
  }
  r.vtec = Array.isArray(v?.events) ? v.events : null;
  if ([r.spc1,r.spc2,r.spc3,r.vtec].every(value=>value===null)) return null;
  const at=receivedAt();
  if (!Number.isFinite(at) || at < now)
    throw Error('NWS receiver clock reversed or invalid after source acquisition');
  // Conservative all-family ready time, not backdated to request dispatch.
  r.fetchedAt = at;
  return r;
}

async function getJson(fetch, url, deadline) {
  for (let k = 0; k < 3; k++) {
    const left = Math.ceil(deadline - performance.now());
    if (left <= 0) return null;
    const controller = new AbortController();
    let timer;
    try {
      return await Promise.race([
        (async()=>{
          const res=await fetch(url,{
            headers:{'user-agent':'travnr-pilot-live-feed'},signal:controller.signal
          });
          if (res.status === 204) return null;
          if (!res.ok) throw Error('NWS point HTTP '+res.status);
          return await res.json();
        })(),
        new Promise((_,reject)=>{
          timer=setTimeout(()=>{
            controller.abort();
            reject(Error('NWS point source response deadline exceeded'));
          },left);
        })
      ]);
    } catch { /* fail closed for this family, retry within total deadline */ }
    finally { clearTimeout(timer); controller.abort(); }
    if (k < 2) {
      const pause=Math.min(1000*(k+1),Math.max(0,deadline-performance.now()));
      if (pause>0) await new Promise(resolve=>setTimeout(resolve,pause));
    }
  }
  return null;
}
