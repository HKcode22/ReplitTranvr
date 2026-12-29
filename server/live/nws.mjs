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
const TRACKED_PHENOMENA = new Set(Object.values(CAT).flat());

// Reject invalid civil dates, guessed local clocks and malformed row values.
// Unknown source data must not become a reassuring zero-hazard feature.
function sourceUtc(value) {
  if (typeof value !== 'string') return null;
  const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(?:Z|\+00:00)$/.exec(value);
  if (!m) return null;
  const canonical = m[1]+'T'+m[2]+':'+(m[3]??'00')+'.'+(m[4]??'').padEnd(3,'0')+'Z';
  const v=Date.parse(canonical);
  return Number.isFinite(v)&&new Date(v).toISOString()===canonical ? v : null;
}
// Dec 28 (trainingRows): training (build_extra_live.py) kept a VTEC row whenever both times were
// present, even when Iowa State lists the end before the start (a watch upgraded to a warning), and
// kept an SPC row whose product time falls after its end; neither can raise a feature it would not
// have raised in training. Hamza's stricter rule rejects the whole family for such a row; it stays
// available with LIVE_NWS_TRAINING_ROWS=0.
function spcRow(row, trainingRows = false) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) return null;
  const a=sourceUtc(row.utc_issue), b=sourceUtc(row.utc_expire), p=sourceUtc(row.utc_product_issue);
  const cat=typeof row.threshold==='string'?row.threshold.toUpperCase():null;
  if (a===null||b===null||p===null||!Object.hasOwn(TH,cat)) return null;
  if (!trainingRows&&(b<=a||p>=b)) return null;
  return {a,b,p,rank:TH[cat]};
}
function vtecRow(row, trainingRows = false) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) return null;
  const a=sourceUtc(row.issue), b=sourceUtc(row.expire);
  if (a===null||b===null||(!trainingRows&&b<=a)||typeof row.phenomena!=='string'||!/^[A-Z]{2}$/.test(row.phenomena)||
      typeof row.significance!=='string'||!/^[A-Z]$/.test(row.significance)||
      (TRACKED_PHENOMENA.has(row.phenomena)&&!Object.hasOwn(LV,row.significance))) return null;
  return {a,b,phenomena:row.phenomena,level:LV[row.significance]};
}
function qualifyRows(rows,decode,trainingRows=false) {
  if (!Array.isArray(rows)||rows.length>100000) return null;
  const q=Array.from(rows,r=>decode(r,trainingRows));
  return q.some(v=>v===null)?null:q;
}

/** Historical/live point proxy only. VTEC event start is not an authenticated
 * product issuance timestamp. Incomplete/malformed independent families
 * remain missing rather than confidently clear. */
export function nwsFeatures(point, X, T, { trainingRows = false } = {}) {
  if (!Number.isFinite(X)||!Number.isFinite(T)) point=null;
  if (point && Object.hasOwn(point, 'fetchedAt') &&
      (!Number.isFinite(point.fetchedAt) || point.fetchedAt > T)) point = null;
  const spc=[1,2,3].map(day=>qualifyRows(point?.[`spc${day}`],spcRow,trainingRows));
  const vtec=qualifyRows(point?.vtec,vtecRow,trainingRows);
  const spcKnown=spc.every(q=>q!==null), vtecKnown=vtec!==null;
  const out={spc:spcKnown?0:null};
  for(const c of NWS_CATEGORIES)out[c]=vtecKnown?0:null;
  if(spcKnown)for(const rows of spc)for(const o of rows){
    if(X>=o.a&&X<o.b&&T>=o.p)out.spc=Math.max(out.spc,o.rank);
  }
  if(vtecKnown)for(const e of vtec)for(const [c,ph] of Object.entries(CAT)){
    if(ph.includes(e.phenomena)&&T>=e.a&&e.a<=X+HR&&e.b>=X-HR)
      out[c]=Math.max(out[c],e.level);
  }
  return {...out,known:spcKnown&&vtecKnown,spcKnown,vtecKnown};
}

/** Fetch three SPC outlook families and VTEC independently, with one total
 * bounded point-source deadline. Keep successful families when another fails.
 * fetchedAt records after the HTTP bodies are received (NOT original issue
 * clock, independent durable custody, or permission for commercial use). */
export async function fetchPoint({ lat, lon }, now, {
  fetch = globalThis.fetch, receivedAt = () => Date.now(), requestDeadlineMs = 9000,
  // Dec 28: ask only for these families (default all four); the rest come back undefined
  families = NWS_FAMILIES,
  // called once per family that failed every try: onFail(family, lastReason)
  onFail = null,
  trainingRows = false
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
  const want = new Set(Array.isArray(families) ? families.filter(f => NWS_FAMILIES.includes(f)) : NWS_FAMILIES);
  if (!want.size) return null;
  const [one,two,three,v] = await Promise.all(urls.map((url,i)=>want.has(NWS_FAMILIES[i])?getJson(fetch,url,deadline,9000,onFail&&(why=>onFail(NWS_FAMILIES[i],why))):undefined));
  const r = {};
  for(const [day,d] of [[1,one],[2,two],[3,three]]) {
    if (!want.has(`spc${day}`)) continue;
    // Validate BEFORE filtering old records. A malformed row with an invalid
    // expiry must not disappear into a seemingly complete empty response.
    // trainingRows: as training did (it kept outlooks ending 2024-12-01 or later), first drop rows
    // whose end time reads cleanly and falls over a day before now; they can never count. A row whose
    // end time does not read still fails the family below.
    let rows = d?.outlooks;
    if (trainingRows && Array.isArray(rows)) rows = rows.filter(o => { const b = sourceUtc(o?.utc_expire); return b === null || b >= now - 86_400_000; });
    const decoded=qualifyRows(rows,spcRow,trainingRows);
    r[`spc${day}`] = decoded===null?null:rows.filter((_,i)=>decoded[i].b>=now-86_400_000);
  }
  if (want.has('vtec')) r.vtec = qualifyRows(v?.events,vtecRow,trainingRows)===null?null:v.events;
  if ([...want].every(f=>r[f]===null)) return null;
  const at=receivedAt();
  if (!Number.isFinite(at) || at < now)
    throw Error('NWS receiver clock reversed or invalid after source acquisition');
  // Conservative all-family ready time, not backdated to request dispatch.
  r.fetchedAt = at;
  return r;
}

/** Dec 28: Iowa State's point services time out often (about half the airports in one live cycle),
 * and one family missing kept a flight from scoring for an hour. Keep each family's last good copy
 * for up to keepMs and refetch every cycle until all four are fresh. fetchedAt stays the latest
 * receipt (the as-of gate in nwsFeatures), and familyFetchedAt / oldestFamilyAt record each copy's age. */
export const NWS_FAMILIES = ['spc1', 'spc2', 'spc3', 'vtec'];
export function mergeNwsPoint(old, fresh, T, keepMs = 2 * 3_600_000) {
  const out = {}, at = {};
  for (const f of NWS_FAMILIES) {
    const oldAt = old?.familyFetchedAt?.[f] ?? old?.fetchedAt;
    if (fresh && fresh[f] != null && Number.isFinite(fresh.fetchedAt)) { out[f] = fresh[f]; at[f] = fresh.fetchedAt; }
    else if (old && old[f] != null && Number.isFinite(oldAt) && oldAt <= T && T - oldAt <= keepMs) { out[f] = old[f]; at[f] = oldAt; }
    else out[f] = null;
  }
  const times = Object.values(at);
  if (!times.length) return null;
  return { ...out, fetchedAt: Math.max(...times), oldestFamilyAt: Math.min(...times), familyFetchedAt: at };
}
export const nwsPointComplete = pt => Boolean(pt) && NWS_FAMILIES.every(f => pt[f] != null);

// Dec 28: Iowa State answers in 0.3-4 s, or hangs about 15 s and then fails (HTTP 503). Cap each
// try at 9 s so a hung request gets dropped while time remains to ask again.
async function getJson(fetch, url, deadline, attemptMs = 9000, onFail = null) {
  let why = 'no time left';
  for (let k = 0; k < 3; k++) {
    const total = Math.ceil(deadline - performance.now());
    if (total <= 0) return null;
    const left = Math.min(total, attemptMs);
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
    } catch (e) { why = String(e?.message || e).slice(0, 80); /* fail closed for this family, retry within total deadline */ }
    finally { clearTimeout(timer); controller.abort(); }
    if (k < 2) {
      const pause=Math.min(1000*(k+1),Math.max(0,deadline-performance.now()));
      if (pause>0) await new Promise(resolve=>setTimeout(resolve,pause));
    }
  }
  if (onFail) onFail(why);
  return null;
}
