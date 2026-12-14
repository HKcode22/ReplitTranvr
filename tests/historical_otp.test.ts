/** Recent flight history from AeroDataBox (historicalOtp.ts), counted as the model was trained. */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  historyRange,
  splitRange,
  summarizeHistory,
  getHistoricalOtp,
  resetHistoryRangeLimit,
} from "../server/lib/disruption/historicalOtp";
import { aerodataboxUnitsFor } from "../server/lib/disruption/aerodataboxLimiter";

const NOW = Date.parse("2026-12-14T03:00:00Z");

function leg(day: string, status: string, lateMin: number | null, from = "JFK") {
  const sched = `${day} 13:00Z`;
  const dep: Record<string, unknown> = { airport: { iata: from }, scheduledTime: { utc: sched, local: `${day} 08:00-05:00` } };
  if (lateMin !== null) {
    const t = new Date(Date.parse(`${day}T13:00:00Z`) + lateMin * 60_000).toISOString().replace("T", " ").slice(0, 16) + "Z";
    dep.revisedTime = { utc: t };
  }
  return { number: "AA 100", status, departure: dep, arrival: { airport: { iata: "LAX" } } };
}

describe("historyRange", () => {
  it("asks for the 14 days before a flight that leaves today or tomorrow, as in training", () => {
    expect(historyRange("2026-12-14", NOW)).toEqual({ from: "2026-11-30", to: "2026-12-13" });
    expect(historyRange("2026-12-15", NOW)).toEqual({ from: "2026-11-30", to: "2026-12-13" });
  });
  it("ends yesterday for a flight further out, still 14 days", () => {
    expect(historyRange("2026-12-30", NOW)).toEqual({ from: "2026-11-30", to: "2026-12-13" });
  });
  it("splits into 7-day pieces when the plan needs it", () => {
    expect(splitRange("2026-11-30", "2026-12-13", 7)).toEqual([
      { from: "2026-11-30", to: "2026-12-06" },
      { from: "2026-12-07", to: "2026-12-13" },
    ]);
    expect(splitRange("2026-11-30", "2026-12-13", 14)).toEqual([{ from: "2026-11-30", to: "2026-12-13" }]);
  });
});

describe("summarizeHistory", () => {
  it("counts departure delay from scheduled vs actual, cancellations as late, and skips flights with no outcome", () => {
    const s = summarizeHistory([
      leg("2026-12-01", "Arrived", 5),
      leg("2026-12-02", "Arrived", 14),
      leg("2026-12-03", "Arrived", 15),
      leg("2026-12-04", "Arrived", 60),
      leg("2026-12-05", "Canceled", null),
      leg("2026-12-06", "Expected", null),
      leg("2026-12-07", "Arrived", null),
    ]);
    expect(s.total).toBe(5);
    expect(s.onTime).toBe(2);
    expect(s.skipped).toBe(2);
    expect(s.avgDelayMinutes).toBe(Math.round((5 + 14 + 15 + 60) / 4));
  });
  it("uses runway time when there is no revised time, and counts each flight once", () => {
    const a = leg("2026-12-01", "Arrived", null);
    (a.departure as any).runwayTime = { utc: "2026-12-01 13:40Z" };
    const s = summarizeHistory([a, a, leg("2026-12-01", "Arrived", 0, "ORD")]);
    expect(s.total).toBe(2);
    expect(s.onTime).toBe(1);
  });
});

describe("takeoff times", () => {
  it("takes the airport's usual taxi-out off a takeoff time, since delay is measured at the gate", () => {
    const jfk = leg("2026-12-01", "Arrived", null, "JFK");
    (jfk.departure as any).runwayTime = { utc: "2026-12-01 13:30Z" }; // 30 min after scheduled, JFK taxi-out is 24
    const late = leg("2026-12-02", "Arrived", null, "JFK");
    (late.departure as any).runwayTime = { utc: "2026-12-02 14:00Z" }; // 60 min, so 36 at the gate
    const s = summarizeHistory([jfk, late, leg("2026-12-03", "Arrived", 3)]);
    expect(s.total).toBe(3);
    expect(s.onTime).toBe(2);
    expect(s.runwayTimed).toBe(2);
    expect(s.gateTimed).toBe(1);
  });
});

describe("unit counting", () => {
  it("counts a date-range history call as 6 units and a day lookup as 3", () => {
    expect(aerodataboxUnitsFor("https://aerodatabox.p.rapidapi.com/flights/number/AA100/2026-11-30/2026-12-13")).toBe(6);
    expect(aerodataboxUnitsFor("https://aerodatabox.p.rapidapi.com/flights/number/AA100/2026-12-14")).toBe(3);
  });
});

describe("getHistoricalOtp", () => {
  const realFetch = globalThis.fetch;
  const oldKey = process.env.AERODATABOX_API_KEY;
  let urls: string[] = [];
  beforeEach(() => {
    urls = [];
    process.env.AERODATABOX_API_KEY = "test-only";
    resetHistoryRangeLimit();
  });
  afterEach(() => {
    globalThis.fetch = realFetch;
    if (oldKey === undefined) delete process.env.AERODATABOX_API_KEY; else process.env.AERODATABOX_API_KEY = oldKey;
  });

  it("reads the range endpoint and works out the on-time rate", async () => {
    globalThis.fetch = (async (input: any) => {
      urls.push(String(input));
      return new Response(JSON.stringify([
        leg("2026-12-10", "Arrived", 3), leg("2026-12-11", "Arrived", 30),
        leg("2026-12-12", "Arrived", 0), leg("2026-12-13", "Canceled", null),
      ]), { status: 200 });
    }) as any;
    const r = await getHistoricalOtp("AA 100", "2099-01-02");
    expect(urls.length).toBe(1);
    expect(urls[0]).toMatch(/\/flights\/number\/AA100\/\d{4}-\d{2}-\d{2}\/\d{4}-\d{2}-\d{2}$/);
    expect(urls[0]).not.toMatch(/history\/recent/);
    expect(r.source).toBe("aerodatabox");
    expect(r.sampleSize).toBe(4);
    expect(r.onTimeRate).toBe(0.5);
  });

  it("asks again in two 7-day pieces when the plan refuses 14 days", async () => {
    globalThis.fetch = (async (input: any) => {
      const url = String(input);
      urls.push(url);
      const [from, to] = url.split("/").slice(-2);
      const days = (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1;
      if (days > 7) return new Response("range too long", { status: 400 });
      return new Response(JSON.stringify([leg(from, "Arrived", 0)]), { status: 200 });
    }) as any;
    const r = await getHistoricalOtp("DL200", "2099-01-02");
    expect(urls.length).toBe(3);
    expect(r.sampleSize).toBe(2);
    expect(r.onTimeRate).toBe(1);
  });

  it("falls back when AeroDataBox has nothing", async () => {
    globalThis.fetch = (async () => new Response("", { status: 204 })) as any;
    const r = await getHistoricalOtp("ZZ9", "2099-01-02");
    expect(r.source).toBe("fallback");
    expect(r.sampleSize).toBe(0);
  });
});
