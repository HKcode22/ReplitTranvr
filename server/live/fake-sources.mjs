// SYNTHETIC stand-ins for AeroDataBox and the free sources, for tests and `node scripts/live-feed.mjs --dry-run`.
// Made-up flights and weather; never used for any reported accuracy.
const AIRPORTS = {
  STL: { icao: 'KSTL', timeZone: 'America/Chicago', countryCode: 'US', location: { lat: 38.7487, lon: -90.37 } },
  DEN: { icao: 'KDEN', timeZone: 'America/Denver', countryCode: 'US', location: { lat: 39.8617, lon: -104.6731 } },
  MDW: { icao: 'KMDW', timeZone: 'America/Chicago', countryCode: 'US', location: { lat: 41.7868, lon: -87.7522 } },
  ATL: { icao: 'KATL', timeZone: 'America/New_York', countryCode: 'US', location: { lat: 33.6407, lon: -84.4277 } },
};
export const FAKE_NOW = Date.parse('2026-12-22T16:10:00Z');   // 1 h 50 min before the watched flight leaves
export const FAKE_WATCHLIST = { trips: [{ id: 'aaaaaaaaaaaaaaaaaaaaaaaa', flights: [
  { carrier: 'WN', flightNumber: '1234', date: '2026-12-22', origin: 'STL', dest: 'DEN', departureLocal: '12:00', arrivalLocal: '13:25' },
] }] };

const ap = iata => ({ iata, ...AIRPORTS[iata] });
const iso = ms => new Date(ms).toISOString().slice(0, 16).replace('T', ' ') + 'Z';
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function flight({ num, from, to, dep, mins, depDelay = 0, arrDelay = depDelay, status, reg, now, cs }) {
  const arr = dep + mins * 60_000;
  const left = dep + depDelay * 60_000 <= now;
  const landed = arr + arrDelay * 60_000 <= now;
  const st = status ?? (landed ? 'Arrived' : left ? 'EnRoute' : 'Expected');
  return {
    number: num, callSign: cs, status: st, codeshareStatus: 'IsOperator', isCargo: false,
    airline: { name: 'Test', iata: num.slice(0, 2) }, aircraft: reg ? { reg, model: 'Boeing 737-800' } : undefined,
    departure: { airport: ap(from), scheduledTime: { utc: iso(dep) }, revisedTime: st === 'Canceled' ? undefined : { utc: iso(dep + depDelay * 60_000) },
      runwayTime: left && st !== 'Canceled' ? { utc: iso(dep + (depDelay + 12) * 60_000) } : undefined, quality: ['Basic', 'Live'] },
    arrival: { airport: ap(to), scheduledTime: { utc: iso(arr) }, revisedTime: landed && st !== 'Canceled' ? { utc: iso(arr + arrDelay * 60_000) } : undefined, quality: ['Basic', 'Live'] },
  };
}

/** Synthetic day at STL / DEN: a busy, somewhat late afternoon with a late inbound plane for the watched flight. */
export function fakeAdb({ now = FAKE_NOW } = {}) {
  const calls = [];
  const day0 = Date.parse('2026-12-22T06:00:00Z');   // local midnight in St. Louis
  function boardFor(iata) {
    seed = iata.charCodeAt(0) * 31 + 7;
    const departures = [], arrivals = [];
    const other = iata === 'STL' ? ['DEN', 'ATL', 'MDW'] : ['STL', 'ATL', 'MDW'];
    for (let h = 5; h < 23; h++) for (let k = 0; k < 4; k++) {
      const dep = day0 + (h * 60 + k * 13) * 60_000 + (iata === 'DEN' ? 3_600_000 : 0);
      const late = rnd() < 0.3 ? Math.round(rnd() * 70) : 0;
      const canc = rnd() < 0.03;
      departures.push(flight({ num: `WN ${1000 + h * 10 + k}`, from: iata, to: other[k % 3], dep, mins: 95, depDelay: late, status: canc ? 'Canceled' : undefined, now }));
      arrivals.push(flight({ num: `WN ${2000 + h * 10 + k}`, from: other[k % 3], to: iata, dep: dep - 95 * 60_000, mins: 95, depDelay: late, now }));
    }
    if (iata === 'STL') {
      departures.push(flight({ num: 'WN 1234', from: 'STL', to: 'DEN', dep: Date.parse('2026-12-22T18:00:00Z'), mins: 145, reg: 'N8600F', now }));
      arrivals.push(flight({ num: 'WN 777', from: 'MDW', to: 'STL', dep: Date.parse('2026-12-22T15:30:00Z'), mins: 75, depDelay: 48, reg: 'N8600F', now }));
    }
    if (iata === 'DEN') arrivals.push(flight({ num: 'WN 1234', from: 'STL', to: 'DEN', dep: Date.parse('2026-12-22T18:00:00Z'), mins: 145, reg: 'N8600F', now }));
    return { departures, arrivals };
  }
  const adb = {
    configured: true,
    async board(iata, from) { calls.push(['board', iata, from]); return boardFor(iata); },
    async airport(iata) { calls.push(['airport', iata]); return AIRPORTS[iata] ? { iata, ...AIRPORTS[iata] } : null; },
    async flight(number) { calls.push(['flight', number]); return null; },
    async flightsByReg(reg, date) {
      calls.push(['reg', reg, date]);
      if (date !== '2026-12-22') return [flight({ num: 'WN 400', from: 'DEN', to: 'STL', dep: Date.parse('2026-12-22T02:30:00Z'), mins: 120, reg, now })];
      return [
        flight({ num: 'WN 777', from: 'MDW', to: 'STL', dep: Date.parse('2026-12-22T15:30:00Z'), mins: 75, depDelay: 48, reg, now }),
        flight({ num: 'WN 1234', from: 'STL', to: 'DEN', dep: Date.parse('2026-12-22T18:00:00Z'), mins: 145, reg, now }),
      ];
    },
    async flightHistory(number) {
      calls.push(['history', number]);
      return Array.from({ length: 20 }, (_, i) => flight({ num: 'WN 1234', from: 'STL', to: 'DEN', dep: Date.parse('2026-12-22T18:00:00Z') - (i + 1) * 86_400_000,
        mins: 145, depDelay: i % 4 === 0 ? 35 : 0, reg: i % 2 ? 'N8600F' : 'N8601F', now }));
    },
    async aircraft(reg) { calls.push(['aircraft', reg]); return { reg, numSeats: 175, ageYears: 9, numEngines: 2, manufacturer: 'Boeing', typeName: 'Boeing 737-800', firstFlightDate: '2017-05-01' }; },
  };
  return { adb, calls };
}

/** fetch() stand-in for aviationweather.gov, fly.faa.gov and the Iowa State IEM services. */
export function fakeFetch({ now = FAKE_NOW } = {}) {
  const t = s => Math.floor((now + s * 60_000) / 1000);
  const ok = body => ({ ok: true, status: 200, json: async () => body, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)) });
  return async url => {
    const u = String(url);
    if (u.includes('/api/data/metar')) return ok([
      { icaoId: 'KSTL', obsTime: t(-30), visib: '2', clouds: [{ cover: 'OVC', base: 800 }], wxString: '-SN BR', wspd: 18, wgst: 27 },
      { icaoId: 'KDEN', obsTime: t(-20), visib: '10+', clouds: [{ cover: 'SCT', base: 9000 }], wxString: null, wspd: 9 },
    ]);
    if (u.includes('/api/data/taf')) return ok([
      { icaoId: 'KSTL', issueTime: new Date(now - 3 * 3_600_000).toISOString(), fcsts: [
        { timeFrom: t(-180), timeTo: t(600), fcstChange: null, visib: '3', clouds: [{ cover: 'OVC', base: 1200 }], wxString: 'SN', wspd: 15 },
        { timeFrom: t(60), timeTo: t(240), fcstChange: 'TEMPO', visib: '1', clouds: [{ cover: 'OVC', base: 600 }], wxString: '+SN' }] },
      { icaoId: 'KDEN', issueTime: new Date(now - 2 * 3_600_000).toISOString(), fcsts: [
        { timeFrom: t(-120), timeTo: t(900), fcstChange: null, visib: '6+', clouds: [{ cover: 'FEW', base: 12000 }], wspd: 10 }] },
    ]);
    if (u.includes('adv_list')) {
      const day=new URL(u).searchParams.get('date'), today=new Date(now).toISOString().slice(0,10);
      const key=day.slice(5,7)+day.slice(8,10)+day.slice(0,4);
      return ok('<h1>ATCSCC ADVISORIES FOR '+day+'</h1><tr><td><a href="/adv/adv_otherdis?adv_date='+key+'&advn=11">11</a></td><td>'+
        (day===today?'STL/ZKC GROUND DELAY PROGRAM':'REROUTE FYI')+'</td></tr>');
    }
    if (u.includes('adv_otherdis')) {
      const sig = new Date(now - 90 * 60_000), p = n => String(n).padStart(2, '0');
      const st = new Date(now - 60 * 60_000), en = new Date(now + 5 * 3_600_000);
      const dd = d => `${p(d.getUTCDate())}/${p(d.getUTCHours())}${p(d.getUTCMinutes())}`;
      const day=new Date(now).toISOString().slice(0,10), date=day.slice(5,7)+'/'+day.slice(8,10)+'/'+day.slice(0,4);
      return ok(['<p>ATCSCC ADVZY 011 STL/ZKC '+date+' CDM GROUND DELAY PROGRAM</p>', `<p>CUMULATIVE PROGRAM PERIOD: ${dd(st)}Z - ${dd(en)}Z</p>`,
        '<p>NEW TOTAL, MAXIMUM, AVERAGE DELAYS: 900 / 140 / 55</p>', '<p>IMPACTING CONDITION: WEATHER / SNOW-ICE</p>', '<p>SIGNATURE:</p>',
        `<p>${String(sig.getUTCFullYear()).slice(2)}/${p(sig.getUTCMonth() + 1)}/${p(sig.getUTCDate())} ${p(sig.getUTCHours())}:${p(sig.getUTCMinutes())}</p>`].join('\n'));
    }
    if (u.includes('spcoutlook')) return ok({ outlooks: [] });
    if (u.includes('vtec_events_bypoint')) return ok({ events: u.includes('lat=38.7487') ? [
      { issue: new Date(now - 5 * 3_600_000).toISOString(), expire: new Date(now + 10 * 3_600_000).toISOString(), phenomena: 'WS', significance: 'W' }] : [] });
    return { ok: false, status: 404, json: async () => null, text: async () => '' };
  };
}
