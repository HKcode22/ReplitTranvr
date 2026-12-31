// FAA ATCSCC advisories (ground stops, delay programs, morning operations plan) for the v2 model, live.
// Same source and the same parsing rules as the training data (research/model-showdown/scripts/round2/
// faa_adv_scrape.py, faa_adv_parse.py, build_extra_live.py): an advisory counts only from its send (signature) time.
const BASE = 'https://www.fly.faa.gov';
const SKIP = /VOLCANIC|OCEANIC|NATOTS|HOTLINE|TCA\/|SWAP|CDRS|ROUTE RQD|FCA RQD|REROUTE|EXTENDED FLIGHT PLAN|NRP|OUTLOOK|ROUTE CLOSURE|ROUTE RQD|ROUTE FYI|ROUTE RMD|CTP|SPACE|LAUNCH|RVSM|TEST/;
// Dec 28: the facility can hold a space ("ADVZY 144 DENVER SKI/ZXX 12/26/2026"); with \S+ such an
// advisory never parsed, counted as a failed page, and marked every FAA feed incomplete.
const HDR = /ADVZY\s+(\d+)\s+(.+?)\s+(\d\d)\/(\d\d)\/(\d{2,4})\s+(.*)/;
const SIG = /(\d\d)\/(\d\d)\/(\d\d)\s+(\d\d):(\d\d)/;
const HR = 3_600_000;

const unescape = s => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/\u00a0/g, ' ');

/** Advisory list page -> detail links worth reading (programs and plans, not reroutes). */
export function parseAdvisoryList(html) {
  const out = new Set();
  const re = /href="(\/adv\/adv_otherdis\?adv_date=\d+&(?:amp;)?advn=\d+)"[^>]*>\s*\d+\s*<\/a>([\s\S]*?)<\/tr>/g;
  for (const m of html.matchAll(re)) {
    const t = unescape(m[2].replace(/<[^>]+>/g, ' ')).split(/\s+/).join(' ');
    if (!SKIP.test(t)) out.add(m[1].replace('&amp;', '&'));
  }
  return [...out].sort();
}

/** Advisory detail page -> its text lines from the ADVZY header on. */
export function advisoryLines(html) {
  const ls = unescape(html.replace(/<[^>]+>/g, '\n')).split('\n').map(x => x.trim()).filter(Boolean);
  const i = ls.findIndex(x => x.includes('ADVZY'));
  const body = i >= 0 ? ls.slice(i) : ls;
  const j = body.findIndex(x => x.startsWith('FAA.gov Home'));
  return body.slice(0, j >= 0 ? j : body.length);
}

function ddhhmm(tok, ref) {
  const m = /(\d\d)\/(\d\d)(\d\d)/.exec(tok);
  if (!m) return null;
  const [day, hh, mm] = m.slice(1).map(Number);
  // Reject civil rollover, including ambiguous 2400 (do not invent a date).
  if(day<1||day>31||hh>23||mm>59||!Number.isFinite(ref))return null;
  const r = new Date(ref);
  for (const off of [0, 1, -1]) {
    const c = Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + off, day, hh, mm);
    const cd = new Date(c);
    if (cd.getUTCDate() !== day) continue;
    if (Math.abs(c - ref) < 20 * 86_400_000) return c;
  }
  return null;
}
function period(lines, keys, ref) {
  for (const k of keys) for (const l of lines) {
    if (!l.startsWith(k)) continue;
    const toks = l.match(/\d\d\/\d{4}/g);
    if (toks) return [ddhhmm(toks[0], ref), toks.length > 1 ? ddhhmm(toks[1], ref) : null];
  }
  return [null, null];
}
function nums(lines, k) {
  for (const l of lines) if (l.startsWith(k)) {
    const m = l.includes(':') ? l.split(':').slice(1).join(':').match(/\d+/g) : null;
    if (m) return m;
  }
  return null;
}

/** Dec 30: LIVE_FAA_UNTIL=on also reads the operations plan's TERMINAL PLANNED lines that start with
 * UNTIL (a program possible or in force now, until HHMM UTC). They go into plans with until:true and
 * feed only the new z_o_plan_now / z_d_plan_now inputs; z_o_plan / z_d_plan stay exactly as before.
 * Off by default: no model uses the new inputs until a retrain with the matching training parser. */
export const faaUntilOn = (env = process.env) => env.LIVE_FAA_UNTIL === 'on';
// Dec 31: FAA posts some flow-evaluation (FEA/FCA) route advisories with no SIGNATURE line or DCCOPS
// footer (ADVZY 015 of Dec 31 2026). Such a page failed the identity check, marked the whole FAA feed
// incomplete and refused every flight for three days. Behind LIVE_FAA_UNSIGNED_FEA=on (default off),
// an unsigned page counts as read only when its header names an FEA or FCA advisory of that day and
// number and it parses to no program and no plan; any other unsigned page still fails closed.
export const faaUnsignedFeaOn = (env = process.env) => env.LIVE_FAA_UNSIGNED_FEA === 'on';
export function unsignedFeaPage(raw, day, number) {
  if (!Array.isArray(raw) || raw.some(x => typeof x !== 'string')) return false;
  const L = raw.filter(x => x !== 'ATCSCC Advisory'), h = HDR.exec(L[0] ?? '');
  if (!h || !/^(FEA|FCA)\b/.test(h[6])) return false;
  if (L.some(x => x.startsWith('SIGNATURE') || /DCCOPS/.test(x))) return false;
  const yr = Number(h[5]) + (h[5].length === 2 ? 2000 : 0), clock = civilUtc(yr, Number(h[3]), Number(h[4]));
  if (clock === null || new Date(clock).toISOString().slice(0, 10) !== day || Number(h[1]) !== number) return false;
  const r = parseAdvisory(raw, { untilPlans: true });
  return r.events.length === 0 && r.plans.length === 0;
}
// Next UTC time at or after the plan's signature with the given HHMM.
export function untilTime(sig, hhmm) {
  const h = Math.floor(hhmm / 100), m = hhmm % 100;
  if (!Number.isFinite(sig) || !(h >= 0 && h <= 24 && m >= 0 && m <= 59)) return null;
  const d = new Date(sig), base = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0) + (h * 60 + m) * 60000;
  return base >= sig ? base : base + 86_400_000;
}

/** One advisory's lines -> {events:[...], plans:[...]} (times in epoch ms UTC). */
export function parseAdvisory(rawLines, { untilPlans = false } = {}) {
  const L = rawLines.filter(x => x !== 'ATCSCC Advisory');
  const res = { events: [], plans: [] };
  if (!L.length) return res;
  const h = HDR.exec(L[0]);
  if (!h) return res;
  const elem = h[2], title = h[6].trim();
  const identity=advisoryIdentity(L);
  if(!identity)return res;
  const sig=identity.sig;
  const apt = elem.split('/')[0];
  const T = title.toUpperCase(), txt = L.join(' ').toUpperCase();
  if (T.includes('OPERATIONS PLAN')) {
    let on = false;
    for (const x of L) {
      const X = x.toUpperCase();
      if (X.startsWith('TERMINAL PLANNED')) { on = true; continue; }
      if (on && (X.startsWith('EN ROUTE') || X.startsWith('ENROUTE'))) break;
      if (!on) continue;
      const m = /^AFTER\s+(\d{4})\s*-?\s*([A-Z0-9/ ]+?)\s+(GROUND STOP|DELAY PROGRAM|GROUND DELAY|GS|GDP|AFP|CTOP)(.*)/.exec(X);
      if (m) {
        const lvl = /EXPECTED|PROBABLE|LIKELY/.test(X) ? 2 : 1;
        for (const a of m[2].trim().split(/[/ ]+/)) if (/^[A-Z]{3}$/.test(a)) res.plans.push({ sig, apt: a, lvl });
        continue;
      }
      const u = untilPlans ? /^UNTIL\s+(\d{4})\s*-?\s*([A-Z0-9/ ]+?)\s+(GROUND STOP|DELAY PROGRAM|GROUND DELAY|GS|GDP|AFP|CTOP)(.*)/.exec(X) : null;
      if (u) {
        const lvl = /EXPECTED|PROBABLE|LIKELY/.test(X) ? 2 : 1, end = untilTime(sig, Number(u[1]));
        if (end !== null) for (const a of u[2].trim().split(/[/ ]+/)) if (/^[A-Z]{3}$/.test(a)) res.plans.push({ sig, apt: a, lvl, until: true, end });
      }
    }
    on = false;
    for (const x of L) {
      const X = x.toUpperCase();
      if (X.startsWith('TERMINAL CONSTRAINTS')) { on = true; continue; }
      if (on && X.startsWith('TERMINAL ACTIVE')) break;
      if (on && X.includes(' - ')) for (const a of X.split(' - ')[0].trim().split(/[/ ]+/)) if (/^[A-Z]{3}$/.test(a)) res.plans.push({ sig, apt: a, lvl: 0 });
    }
    return res;
  }
  if (!/^[A-Z0-9]{3}$/.test(apt)) return res;
  const cnx = T.includes('CNX') || T.includes('CANCEL');
  let fam, a, b;
  if (T.includes('GROUND STOP')) { fam = 'GS'; [a, b] = period(L, ['GROUND STOP PERIOD', 'EVENT TIME', 'GS CNX PERIOD'], sig); }
  else if (T.includes('GROUND DELAY')) { fam = 'GDP'; [a, b] = period(L, ['GDP CNX PERIOD', 'CUMULATIVE PROGRAM PERIOD', 'ANTICIPATED CUMULATIVE', 'ARRIVALS ESTIMATED FOR'], sig); }
  else if (T.includes('ARRIVAL DELAYS')) { fam = 'ARR'; [a, b] = period(L, ['EVENT TIME'], sig); }
  else if (T.includes('SCHEDULING DELAYS')) { fam = 'SCH'; [a, b] = period(L, ['EVENT TIME'], sig); }
  else if (T.includes('AIRSPACE FLOW') || T.includes('AFP')) { fam = 'AFP'; [a, b] = period(L, ['CUMULATIVE PROGRAM PERIOD', 'ARRIVALS ESTIMATED FOR', 'EVENT TIME'], sig); }
  else if (T.includes('DIVERSION')) { fam = 'DIV'; [a, b] = period(L, ['EVENT TIME'], sig); }
  else if (T.includes('CTOP')) { fam = 'CTOP'; [a, b] = period(L, ['EVENT TIME', 'CUMULATIVE PROGRAM PERIOD'], sig); }
  else return res;
  const kind = cnx ? 'cnx' : (T.includes('PROPOSED') ? 'prop' : 'on');
  const md = nums(L, 'NEW TOTAL, MAXIMUM, AVERAGE') ?? nums(L, 'MAXIMUM DELAY') ?? nums(L, 'ANTICIPATED MAXIMUM DELAY');
  const av = nums(L, 'AVERAGE DELAY') ?? nums(L, 'ANTICIPATED AVERAGE DELAY');
  let avg = NaN;
  if (md && md.length >= 3) avg = Number(md[2]); else if (av) avg = Number(av[0]);
  if (fam === 'ARR' || fam === 'SCH') {
    const m = /(?:UP TO|OF)\s+(\d+)(?:\s+TO\s+(\d+))?\s+MINUTES/.exec(txt);
    if (m) avg = Number(m[2] ?? m[1]);
  }
  // Signature time proves the source's claimed issuance, NOT the program
  // validity interval. Never invent a start or a three-hour end.
  res.events.push({ apt, fam, kind, sig, start: a, end: b, avg, staff: txt.includes('STAFFING') ? 1 : 0 });
  return res;
}
function civilUtc(year,month,day,hour=0,minute=0){
 if(year<2000||year>2099||month<1||month>12||day<1||day>31||hour<0||hour>23||minute<0||minute>59)return null;
 const n=Date.UTC(year,month-1,day,hour,minute),d=new Date(n);
 return d.getUTCFullYear()===year&&d.getUTCMonth()===month-1&&d.getUTCDate()===day&&
  d.getUTCHours()===hour&&d.getUTCMinutes()===minute?n:null;
}
function sigTime(s) { const [yy, mo, dd, hh, mi] = s.slice(1).map(Number); return civilUtc(2000+yy,mo,dd,hh,mi); }
// Match identity and actual civil signature clock; explicit conflicting or
// malformed signatures cannot be rescued by a guessed trailing clock.
function advisoryIdentity(raw){
 if(!Array.isArray(raw)||raw.some(x=>typeof x!=='string'))return null;
 const L=raw.filter(x=>x!=='ATCSCC Advisory'),h=HDR.exec(L[0]??'');
 if(!h)return null;
 const mo=Number(h[3]),day=Number(h[4]),year=Number(h[5])+(h[5].length===2?2000:0);
 const headerClock=civilUtc(year,mo,day);
 if(headerClock===null)return null;
 const marks=L.map((x,i)=>x.startsWith('SIGNATURE')?i:-1).filter(i=>i>=0);
 const candidates=[];
 if(marks.length){
  for(const i of marks){
   const match=SIG.exec(L[i].slice('SIGNATURE'.length))??SIG.exec(L[i+1]??'');
   if(!match)return null;
   candidates.push(sigTime(match));
  }
 }else{
  // Existing operations-plan footer convention; no arbitrary date line.
  for(const x of L.slice(-3)){
   const m=new RegExp('^'+SIG.source+'\\s+DCCOPS(?:\\.[A-Za-z0-9_-]{1,32})?\\s*$').exec(x);
   if(m)candidates.push(sigTime(m));
  }
 }
 if(!candidates.length||candidates.some(x=>x===null)||new Set(candidates).size!==1)return null;
 const sig=candidates[0];
 if(new Date(sig).toISOString().slice(0,10)!==new Date(headerClock).toISOString().slice(0,10))return null;
 return {number:Number(h[1]),day:new Date(headerClock).toISOString().slice(0,10),sig};
}
/** Source-only classification of a retained HTML detail original.
 * Returns bounded aggregate categories, not an identity for a live flight.
 * Keeps the source parser's existing fail-closed identity contract unchanged.
 */
export function inspectAdvisoryDetailOriginal(html,expectedDay,expectedNumber){
 if(typeof html!=='string'||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(expectedDay)||
    !Number.isSafeInteger(expectedNumber)||expectedNumber<0||expectedNumber>999)
   throw Error('FAA_DETAIL_DIAGNOSTIC_SCOPE');
 const lines=advisoryLines(html);
 if(!HDR.exec(lines[0]??''))return 'HEADER_UNQUALIFIED';
 const id=advisoryIdentity(lines);
 if(!id)return 'SIGNATURE_OR_DATE_UNQUALIFIED';
 if(id.day!==expectedDay)return 'DAY_MISMATCH';
 if(id.number!==expectedNumber)return 'NUMBER_MISMATCH';
 return 'IDENTITY_MATCH';
}
function qualifiedList(html,day){
 const plain=unescape(html.replace(/<[^>]+>/g,' ')).replace(/\s+/g,' ');
 if(!plain.toUpperCase().includes('ATCSCC ADVISORIES FOR '+day))return null;
 const expected=day.slice(5,7)+day.slice(8,10)+day.slice(0,4);
 const links=[...html.matchAll(/\/adv\/adv_otherdis\?adv_date=(\d+)&(?:amp;)?advn=(\d+)/g)];
 // A legitimate empty or unrecognized list is still unknown, not no programs.
 if(!links.length||links.some(m=>m[1]!==expected||!/^\d{1,3}$/.test(m[2])))return null;
 // Every dated link must be represented by a recognized table row, including
 // explicitly skipped categories; otherwise an omitted program is possible.
 const rows=[...html.matchAll(/href="(\/adv\/adv_otherdis\?adv_date=\d+&(?:amp;)?advn=\d+)"[^>]*>\s*(\d+)\s*<\/a>([\s\S]*?)<\/tr>/g)];
 const keys=new Set(rows.map(m=>m[1].replace('&amp;','&')));
 if(rows.some(m=>Number(m[2])!==Number(m[1].split('advn=')[1]))||
  links.some(m=>!keys.has('/adv/adv_otherdis?adv_date='+m[1]+'&advn='+m[2])))return null;
 return parseAdvisoryList(html);
}

const FAM2 = { ARR: 'DLY', SCH: 'DLY', AFP: 'GDP', CTOP: 'GDP', GS: 'GS', GDP: 'GDP', DLY: 'DLY' };

/**
 * z_ inputs for one flight at scoring time T. dep / arr: scheduled departure and arrival instants.
 * Mirrors build_extra_live.py; an advisory sent after T is invisible.
 */
export function faaFeatures(source, { origin, dest, T, dep, arr, planNow = faaUntilOn() }) {
  // Failed FAA list/detail requests can omit a real ground stop. The response
  // is incomplete and must not become a confident zero-program feature set.
  if (!source || source.complete === false ||
      (source.fetchedAt != null && (!Number.isFinite(source.fetchedAt) || source.fetchedAt > T)) ||
      !Array.isArray(source.events) ||
      !Array.isArray(source.plans)) {
    const unknown = { z_nas_prog3h: null };
    for(const side of ['o','d']) {
      for(const family of ['gs','gdp','dly']) {
        const k=`z_${side}_${family}`;
        unknown[k]=null;unknown[k+'_avg']=null;unknown[k+'_age']=null;
        if(family!=='dly')unknown[k+'_staff']=null;
      }
      unknown[`z_${side}_prog24`]=null; unknown[`z_${side}_plan`]=null;
      if (planNow) unknown[`z_${side}_plan_now`]=null;
    }
    return unknown;
  }
  const {events}=source, allPlans=source.plans, plans=allPlans.filter(p => !p.until);
  const z = {};
  const seen = events.filter(e => Number.isFinite(e.sig) && e.sig <= T);
  const tgt = { o: dep, d: Number.isFinite(arr) && arr > dep ? arr : null };
  for (const [side, apt] of [['o', origin], ['d', dest]]) {
    for (const fam of ['GS', 'GDP', 'DLY']) {
      const X = fam === 'GS' ? dep : tgt[side];
      // Preserve departure-time ground-stop and aggregate issued-program
      // evidence, but do not infer arrival-specific coverage at an invented time.
      if (!Number.isFinite(X)) {
        const k = `z_${side}_${fam.toLowerCase()}`;
        z[k] = null; z[k + '_avg'] = null; z[k + '_age'] = null;
        if (fam !== 'DLY') z[k + '_staff'] = null;
        continue;
      }
      const list = seen.filter(e => e.apt === apt && FAM2[e.fam] === fam).sort((a, b) => a.sig - b.sig);
      const e = list.at(-1);
      let v = 0, avg = NaN, age = 48, stf = 0;
      if (e) {
        const sameIssued = list.filter(item=>item.sig===e.sig);
        const conflicting = new Set(sameIssued.map(item=>
          JSON.stringify([item.kind,item.start,item.end,
            Number.isFinite(item.avg)?item.avg:null,item.staff??null]))).size>1;
        const validInterval = Number.isFinite(e.start) && Number.isFinite(e.end) &&
          e.end>e.start;
        // An explicit issued cancellation is distinct from an unverifiable
        // source program period. Conflicting same-minute updates are unknown.
        const cover = validInterval && e.start-HR<=X &&
          X<=e.end+(fam==='GS'?HR:0);
        v = conflicting ? null : e.kind==='cnx' ? 0 :
          !validInterval ? null : cover ? (e.kind==='prop' ? 0.5 : 1) : 0;
        if(v!==null && v>0) {
          avg=Number.isFinite(e.avg)?e.avg:NaN;stf=e.staff;
        } else if(v===null) stf=null;
        age = Math.min((T-e.sig)/HR,48);
      }
      const k = `z_${side}_${fam.toLowerCase()}`;
      z[k] = v; z[k + '_avg'] = Number.isFinite(avg) ? avg : null; z[k + '_age'] = age;
      if (fam !== 'DLY') z[k + '_staff'] = stf;
    }
    z[`z_${side}_prog24`] = seen.filter(e => e.apt === apt && (FAM2[e.fam] === 'GS' || FAM2[e.fam] === 'GDP') && e.sig >= T - 24 * HR).length;
  }
  z.z_nas_prog3h = seen.filter(e => (FAM2[e.fam] === 'GS' || FAM2[e.fam] === 'GDP') && e.sig >= T - 3 * HR).length;
  // Dec 27: a plan counts only once the FAA had posted it (advisory list send time) by T.
  // Training used the signature time; live also requires the posting time, so nothing
  // published after the scoring time can reach the score.
  const planTimes = [...new Set(plans.filter(p => p.sig <= T && (!Number.isFinite(p.postedAt) || p.postedAt <= T)).map(p => p.sig))].sort((a, b) => a - b);
  const latest = planTimes.at(-1);
  const fresh = latest !== undefined && T - latest <= 18 * HR;
  for (const [side, apt] of [['o', origin], ['d', dest]]) {
    if (!fresh) { z[`z_${side}_plan`] = null; continue; }
    const lv = plans.filter(p => p.sig === latest && p.apt === apt).map(p => p.lvl + 1);
    z[`z_${side}_plan`] = lv.length ? lv.reduce((a, b) => (b > a ? b : a)) : 0;
  }
  if (planNow) {
    // Latest plan posted by T across AFTER, UNTIL and constraint lines; 18 h freshness as above.
    // Value: 1 + level of an UNTIL program at the airport whose end is still ahead of T, else 0.
    const ok = allPlans.filter(p => p.sig <= T && (!Number.isFinite(p.postedAt) || p.postedAt <= T));
    const lastAll = ok.reduce((a, p) => (a === undefined || p.sig > a ? p.sig : a), undefined);
    const freshAll = lastAll !== undefined && T - lastAll <= 18 * HR;
    for (const [side, apt] of [['o', origin], ['d', dest]]) {
      if (!freshAll) { z[`z_${side}_plan_now`] = null; continue; }
      const lv = ok.filter(p => p.until && p.sig === lastAll && p.apt === apt && p.end >= T).map(p => p.lvl + 1);
      z[`z_${side}_plan_now`] = lv.length ? Math.max(...lv) : 0;
    }
  }
  return z;
}

/** Dec 27: true when every operations plan that could set a plan input at cutoff T carries
 * the FAA's posting time (advisory list send time) and our first receipt time, with
 * signature <= posted <= received, and the source covers the 18 hours before T. */
export function planClockQualified(source, T) {
  if (!source || source.complete === false || !Array.isArray(source.plans) || !Number.isFinite(T)) return false;
  if (!Number.isFinite(source.coversFrom) || source.coversFrom > T - 18 * HR) return false;
  return source.plans.filter(p => p.sig <= T && p.sig >= T - 18 * HR).every(p =>
    Number.isFinite(p.sig) && Number.isFinite(p.postedAt) && Number.isFinite(p.receivedAt) &&
    p.sig <= p.postedAt && p.postedAt <= p.receivedAt);
}

/** Advisory list page -> send time (epoch ms UTC) for each detail link. Rows read
 * "<number> | <element> | MM/DD/YY | <title> | MM/DD/YY HH:MM". */
export function advisoryListSendTimes(html) {
  const out = new Map();
  const re = /href="(\/adv\/adv_otherdis\?adv_date=\d+&(?:amp;)?advn=\d+)"[^>]*>\s*\d+\s*<\/a>([\s\S]*?)<\/tr>/g;
  for (const m of html.matchAll(re)) {
    const t = unescape(m[2].replace(/<[^>]+>/g, ' ')).split(/\s+/).join(' ');
    const all = [...t.matchAll(/(\d\d)\/(\d\d)\/(\d\d)\s+(\d\d):(\d\d)/g)];
    const last = all.at(-1);
    if (!last) continue;
    const [mo, dd, yy, hh, mi] = last.slice(1).map(Number);
    const at = civilUtc(2000 + yy, mo, dd, hh, mi);
    if (at !== null) out.set(m[1].replace('&amp;', '&'), at);
  }
  return out;
}

/**
 * Reads today's and yesterday's (UTC) advisories. Detail pages never change once sent, so they are cached in the store.
 * cache: { get(url) -> lines|null, set(url, lines) }
 */
export async function fetchAdvisories(now, {
  fetch = globalThis.fetch, cache, maxPages = 400,
  collectionDeadlineMs = 20000, requestDeadlineMs = 6000,
  receivedAt = () => Date.now(), utcDays = 2, untilPlans = faaUntilOn(), unsignedFea = faaUnsignedFeaOn()
} = {}) {
  if (!Number.isSafeInteger(collectionDeadlineMs) || collectionDeadlineMs < 25 ||
      collectionDeadlineMs > 60000 || !Number.isSafeInteger(requestDeadlineMs) ||
      requestDeadlineMs < 25 || requestDeadlineMs > 30000 ||
      !Number.isSafeInteger(maxPages) || maxPages < 0 || !Number.isFinite(now))
    throw Error('Invalid FAA acquisition limits');
  const expires = performance.now() + collectionDeadlineMs;
  const remaining = () => expires - performance.now();
  const read = url => getText(fetch, url, Math.min(expires, performance.now() + requestDeadlineMs));
  // Dec 27: the live feed asks for three UTC days (utcDays 3), so an inbound leg's earlier
  // cutoff still has its 18 hours of plans. Other callers keep the two-day default.
  if (![2, 3].includes(utcDays)) throw Error('Invalid FAA acquisition limits');
  const days = Array.from({ length: utcDays }, (_, k) => new Date(now - k * 86_400_000).toISOString().slice(0, 10));
  const events = [], plans = [];
  let pages = 0, failed = 0, truncated = false, unsignedFeaSkipped = 0;
  const done = new Set();
  for (const d of days) {
    if (remaining() <= 0) { truncated = true; break; }
    const list = await read(`${BASE}/adv/adv_list?whichAdvisories=ATCSCC&advisoryCategory=All&date=${d}`);
    if (list === null) { failed++; continue; }
    const selected=qualifiedList(list,d);
    if(selected===null){failed++;continue;}
    const sent=advisoryListSendTimes(list);
    for (const link of selected) {
      if (remaining() <= 0) { truncated = true; break; }
      if (done.has(link)) continue;
      done.add(link);
      let lines = cache ? await cache.get(link) : null;
      let firstSeen = lines && cache?.firstSeen ? await cache.firstSeen(link) : null;
      if (!lines) {
        if (pages >= maxPages) { truncated=true;break; }
        const h = await read(BASE + link); pages++;
        if (h === null) { failed++; continue; }
        lines = advisoryLines(h);
        const id=advisoryIdentity(lines);
        if(!id&&unsignedFea&&unsignedFeaPage(lines,d,Number(link.split('advn=')[1]))){unsignedFeaSkipped++;if(cache)await cache.set(link,lines);continue;}
        if(!id||id.day!==d||id.number!==Number(link.split('advn=')[1])){failed++;continue;}
        firstSeen = receivedAt();
        if (cache) await cache.set(link, lines);
      }
      const id=advisoryIdentity(lines);
      if(!id&&unsignedFea&&unsignedFeaPage(lines,d,Number(link.split('advn=')[1]))){unsignedFeaSkipped++;continue;}
      if(!id||id.day!==d||id.number!==Number(link.split('advn=')[1])){failed++;continue;}
      const r = parseAdvisory(lines, { untilPlans });
      events.push(...r.events);
      const postedAt = sent.get(link);
      plans.push(...r.plans.map(p => ({ ...p, postedAt: Number.isFinite(postedAt) ? postedAt : null,
        receivedAt: Number.isFinite(firstSeen) ? firstSeen : null })));
    }
  }
  if (remaining() <= 0) truncated = true;
  const fetchedAt = receivedAt();
  if (!Number.isFinite(fetchedAt) || fetchedAt < now)
    throw Error('FAA source clock reversed');
  const coversFrom = Date.parse(days.at(-1) + 'T00:00:00Z');
  return { events, plans, fetchedAt, coversFrom, pagesFetched: pages, failed, unsignedFeaSkipped,
    truncated, complete: failed===0 && !truncated };
}

// Bound the full response, including body reads. A stalled injected transport
// may ignore AbortSignal, so an explicit race is required as well.
async function getText(fetch, url, expires) {
  for (let k = 0; k < 3; k++) {
    const left = Math.ceil(expires - performance.now());
    if (left <= 0) return null;
    const controller = new AbortController();
    let timer;
    try {
      return await Promise.race([
        (async () => {
          const r = await fetch(url, {
            headers: { 'user-agent': 'Mozilla/5.0 (travnr-pilot-live-feed)' },
            signal: controller.signal
          });
          if (!r.ok) throw Error('FAA HTTP failure');
          return await r.text();
        })(),
        new Promise((_, reject) => {
          timer = setTimeout(() => {
            controller.abort();
            reject(Error('FAA response deadline exceeded'));
          }, left);
        })
      ]);
    } catch { /* bounded retry only */ }
    finally { clearTimeout(timer); controller.abort(); }
    if (k < 2) {
      const pause = Math.min(1500 * (k + 1), Math.max(0, expires - performance.now()));
      if (pause > 0) await new Promise(res => setTimeout(res, pause));
    }
  }
  return null;
}
