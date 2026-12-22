// AeroDataBox client for the live feed. The key comes only from the environment (Replit Secrets):
//   AERODATABOX_API_KEY      required for live calls; never logged, stored or written to Git
//   AERODATABOX_PROVIDER     "apimarket" (default, prod.api.market) or "rapidapi" (aerodatabox.p.rapidapi.com)
//   AERODATABOX_DAILY_UNIT_CAP  stop calling once this many units were spent today (UTC); default 1200 (about 36,000 a month, inside the Ultra plan)
// Unit costs follow the api.market listing (Dec 2026): flight status and airport board calls 2 units, airport info 1.
// Aircraft lookups are counted as 2 to stay on the safe side (not confirmed).

const PROVIDERS = {
  apimarket: { base: 'https://prod.api.market/api/v1/aedbx/aerodatabox', headers: key => ({ 'x-api-market-key': key }) },
  rapidapi: { base: 'https://aerodatabox.p.rapidapi.com', headers: key => ({ 'X-RapidAPI-Key': key, 'X-RapidAPI-Host': 'aerodatabox.p.rapidapi.com' }) },
};
export const UNIT_COST = { board: 2, flight: 2, reg: 2, airport: 1, aircraft: 2, history: 6 };

export class BudgetExceeded extends Error {}
export class MissingKey extends Error {}

/**
 * opts: { env, fetch, ledger: {spent(day) -> number, add(day, units, kind)}, sleep, now }
 * The ledger keeps the unit count across restarts (see store.mjs).
 */
export function createAeroDataBox(opts = {}) {
  const env = opts.env ?? process.env;
  const key = env.AERODATABOX_API_KEY || '';
  const provider = PROVIDERS[(env.AERODATABOX_PROVIDER || 'apimarket').toLowerCase()];
  if (!provider) throw Error('AERODATABOX_PROVIDER must be apimarket or rapidapi');
  const cap = Number(env.AERODATABOX_DAILY_UNIT_CAP ?? 1200);
  if (!Number.isSafeInteger(cap) || cap < 0) throw Error('AERODATABOX_DAILY_UNIT_CAP must be a nonnegative safe integer');
  const doFetch = opts.fetch ?? globalThis.fetch;
  const sleep = opts.sleep ?? (ms => new Promise(r => setTimeout(r, ms)));
  const now = opts.now ?? (() => Date.now());
  const ledger = opts.ledger ?? memoryLedger();

  // Reserve before dispatch, including uncertain transport failures and each retry.
  // Serialize reservations within this client; this is NOT a shared cross-process/provider quota.
  let reservations = Promise.resolve();
  function reserve(kind) {
    const task = reservations.then(async () => {
      const day = new Date(now()).toISOString().slice(0, 10);
      const cost = UNIT_COST[kind];
      const spent = await ledger.spent(day);
      if (!Number.isSafeInteger(spent) || spent < 0) throw Error('Invalid AeroDataBox unit ledger');
      if (spent + cost > cap) throw new BudgetExceeded(`Daily AeroDataBox cap of ${cap} units reached`);
      await ledger.add(day, cost, kind);
    });
    reservations = task.catch(() => {});
    return task;
  }

  async function call(kind, path) {
    if (!key) throw new MissingKey('AERODATABOX_API_KEY is not set (add it in Replit Secrets)');
    for (let attempt = 0; attempt < 3; attempt++) {
      await reserve(kind);
      const res = await doFetch(provider.base + path, { headers: { accept: 'application/json', ...provider.headers(key) } });
      if (res.status === 429 || res.status >= 500) {
        if (attempt < 2) await sleep(2000 * (attempt + 1));
        continue;
      }
      if (res.status === 204 || res.status === 404) return null;
      if (!res.ok) throw Error(`AeroDataBox ${kind} call failed with HTTP ${res.status}`);
      const text = await res.text();
      return text ? JSON.parse(text) : null;
    }
    throw Error(`AeroDataBox ${kind} call kept failing (rate limit or server error)`);
  }
  const enc = encodeURIComponent;
  return {
    configured: Boolean(key),
    cap,
    /** Departures and arrivals at an airport between two local times (at most 12 hours), with both ends of each leg. */
    board: (iata, fromLocal, toLocal) => call('board', `/flights/airports/iata/${enc(iata)}/${enc(fromLocal)}/${enc(toLocal)}` +
      '?withLeg=true&direction=Both&withCancelled=true&withCodeshared=false&withCargo=false&withPrivate=false&withLocation=false'),
    /** Status of a flight number on its local departure date. */
    flight: (number, date) => call('flight', `/flights/number/${enc(number)}/${enc(date)}?dateLocalRole=Departure&withAircraftImage=false&withLocation=false`),
    /** Every leg one plane (registration) flies on a local date. */
    flightsByReg: (reg, date) => call('reg', `/flights/reg/${enc(reg)}/${enc(date)}?dateLocalRole=Departure&withAircraftImage=false&withLocation=false`),
    /** A flight number's legs over a local date range (its recent record and the planes it usually gets). */
    flightHistory: (number, fromDate, toDate) => call('history', `/flights/number/${enc(number)}/${enc(fromDate)}/${enc(toDate)}?dateLocalRole=Departure&withAircraftImage=false&withLocation=false`),
    airport: iata => call('airport', `/airports/iata/${enc(iata)}`),
    aircraft: reg => call('aircraft', `/aircrafts/reg/${enc(reg)}`),
  };
}

export function memoryLedger() {
  const m = new Map();
  return { spent: async day => m.get(day) ?? 0, add: async (day, units) => { m.set(day, (m.get(day) ?? 0) + units); } };
}
