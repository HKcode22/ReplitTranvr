// Serial queue for AeroDataBox calls. RapidAPI plans on AeroDataBox throw
// HTTP 429 when several requests land at once (which happens when the
// dashboard rescores N flights in parallel, or the monitor cycle iterates).
// Every callsite that hits aerodatabox.p.rapidapi.com goes through here so
// the minimum spacing applies across the whole process, not per route.

const MIN_INTERVAL_MS = 500;

let lastStartedAt = 0;
let chain: Promise<void> = Promise.resolve();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Units used today (UTC), counted the way the repo's v2 limiter counted them:
// 6 for a flight's recent history, 3 for any other call. Kept in memory, so a
// restart starts the count again; flight tracking reads it to stay under its
// daily limit.
let usageDay = "";
let usageUnits = 0;
let usageCalls = 0;

export function aerodataboxUnitsFor(url: string): number {
  // History calls are Tier 3 (6 units): the old /history/ path and the
  // date-range path /flights/number/{n}/{from}/{to}.
  if (/\/history\//.test(url)) return 6;
  if (/\/flights\/number\/[^/?]+\/\d{4}-\d{2}-\d{2}\/\d{4}-\d{2}-\d{2}/.test(url)) return 6;
  return 3;
}

export function aerodataboxUsageToday(now: Date = new Date()): { day: string; calls: number; units: number } {
  const day = now.toISOString().slice(0, 10);
  if (day !== usageDay) { usageDay = day; usageUnits = 0; usageCalls = 0; }
  return { day, calls: usageCalls, units: usageUnits };
}

function countCall(input: RequestInfo | URL): void {
  aerodataboxUsageToday();
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  usageCalls += 1;
  usageUnits += aerodataboxUnitsFor(url);
}

export function aerodataboxFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  countCall(input);
  const slot = chain.then(async () => {
    const wait = Math.max(0, lastStartedAt + MIN_INTERVAL_MS - Date.now());
    if (wait > 0) await sleep(wait);
    lastStartedAt = Date.now();
  });
  chain = slot.catch(() => {});
  return slot.then(() => fetch(input, init));
}
