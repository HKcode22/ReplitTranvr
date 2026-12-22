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

/** Fetches the three SPC outlook days and recent VTEC events for one point. Returns null when every call fails. */
export async function fetchPoint({ lat, lon }, now, { fetch = globalThis.fetch } = {}) {
  const sdate = new Date(now - 3 * 86_400_000).toISOString().slice(0, 10);
  const edate = new Date(now + 2 * 86_400_000).toISOString().slice(0, 10);
  const r = {};
  for (const day of [1, 2, 3]) {
    const d = await getJson(fetch, `${IEM}/spcoutlook.py?lat=${lat}&lon=${lon}&last=0&day=${day}&cat=categorical`);
    // keep only outlooks that can still matter (expire after yesterday)
    r[`spc${day}`] = Array.isArray(d?.outlooks)
      ? d.outlooks.filter(o => Date.parse(o.utc_expire) >= now - 86_400_000) : null;
  }
  const v = await getJson(fetch, `${IEM}/vtec_events_bypoint.py?lat=${lat}&lon=${lon}&sdate=${sdate}&edate=${edate}`);
  r.vtec = Array.isArray(v?.events) ? v.events : null;
  if ([r.spc1,r.spc2,r.spc3,r.vtec].every(value=>value===null)) return null;
  r.fetchedAt = now;
  return r;
}

async function getJson(fetch, url) {
  for (let k = 0; k < 3; k++) {
    try { const res = await fetch(url, { headers: { 'user-agent': 'travnr-pilot-live-feed' } }); if (res.ok) return await res.json(); } catch { /* retry */ }
    await new Promise(res => setTimeout(res, 1000 * (k + 1)));
  }
  return null;
}
