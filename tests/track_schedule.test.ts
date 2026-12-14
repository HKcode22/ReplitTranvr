import { describe, it, expect } from "vitest";
import { dueAction, trackWindow, expectedUnits, trackingConfig } from "../server/lib/disruption/trackSchedule";
import { scheduledLocalTime } from "../server/lib/disruption/trackedTime";
import { aerodataboxUnitsFor } from "../server/lib/disruption/aerodataboxLimiter";

const known = (hoursLeft: number, scored: Array<number | null> = []) =>
  dueAction({ hoursLeft, timeKnown: true, scoredHoursLeft: scored, hoursSinceLastCheck: 1 });

describe("trackWindow", () => {
  it("files hours left under the model's window", () => {
    expect(trackWindow(0.3)).toBe(0.5);
    expect(trackWindow(0.5)).toBe(0.5);
    expect(trackWindow(0.9)).toBe(1);
    expect(trackWindow(1.5)).toBe(2);
    expect(trackWindow(5.9)).toBe(6);
    expect(trackWindow(23.9)).toBe(24);
    expect(trackWindow(40)).toBe(24);
  });
});

describe("dueAction", () => {
  it("scores once as the flight enters each window", () => {
    expect(known(30)).toBeNull();
    expect(known(23.95)).toEqual({ kind: "score", window: 24 });
    expect(known(20, [23.95])).toBeNull();
    expect(known(5.95, [23.95])).toEqual({ kind: "score", window: 6 });
    expect(known(1.95, [23.95, 5.95])).toEqual({ kind: "score", window: 2 });
    expect(known(0.95, [23.95, 5.95, 1.95])).toEqual({ kind: "score", window: 1 });
    expect(known(0.45, [23.95, 5.95, 1.95, 0.95])).toEqual({ kind: "score", window: 0.5 });
    expect(known(0.2, [23.95, 5.95, 1.95, 0.95, 0.45])).toBeNull();
  });
  it("gives a late-added flight one score for the window it is in", () => {
    expect(known(3)).toEqual({ kind: "score", window: 6 });
    expect(known(2.5, [3])).toBeNull();
  });
  it("doesn't count a score made more than a day out for the 24-hour window", () => {
    expect(known(23.9, [40])).toEqual({ kind: "score", window: 24 });
  });
  it("stops once the flight has left", () => {
    expect(known(0)).toBeNull();
    expect(known(-2)).toBeNull();
  });
  it("looks a flight up to learn its time, at most every 3 hours, when it may be near", () => {
    const u = (hoursLeft: number | null, since: number | null) =>
      dueAction({ hoursLeft, timeKnown: false, scoredHoursLeft: [], hoursSinceLastCheck: since });
    expect(u(20, null)).toEqual({ kind: "lookup" });
    expect(u(20, 1)).toBeNull();
    expect(u(20, 4)).toEqual({ kind: "lookup" });
    expect(u(60, null)).toBeNull();
    expect(u(-20, null)).toBeNull();
  });
});

describe("units", () => {
  it("counts units as the repo's v2 limiter did", () => {
    expect(aerodataboxUnitsFor("https://aerodatabox.p.rapidapi.com/flights/number/AA100/history/recent")).toBe(6);
    expect(aerodataboxUnitsFor("https://aerodatabox.p.rapidapi.com/flights/number/AA100/2026-12-14")).toBe(3);
    expect(aerodataboxUnitsFor("https://aerodatabox.p.rapidapi.com/flights/airports/iata/JFK/2026-12-14T00:00/2026-12-14T11:59")).toBe(3);
  });
  it("expects a score to cost at most 18 units, 24 with the first history read", () => {
    expect(expectedUnits({ kind: "lookup" }, true)).toBe(3);
    expect(expectedUnits({ kind: "score", window: 2 }, false)).toBe(18);
    expect(expectedUnits({ kind: "score", window: 24 }, true)).toBe(24);
  });
});

describe("trackingConfig", () => {
  it("is off unless TRAVNR_TRACKING=on, with a 1,000 unit daily limit by default", () => {
    expect(trackingConfig({}).enabled).toBe(false);
    expect(trackingConfig({ TRAVNR_TRACKING: "true" }).enabled).toBe(false);
    expect(trackingConfig({ TRAVNR_TRACKING: " ON " }).enabled).toBe(true);
    expect(trackingConfig({}).maxUnitsPerDay).toBe(1000);
    expect(trackingConfig({ TRAVNR_TRACKING_MAX_UNITS: "2500" }).maxUnitsPerDay).toBe(2500);
    expect(trackingConfig({ TRAVNR_TRACKING_MAX_UNITS: "x" }).maxUnitsPerDay).toBe(1000);
  });
});

describe("scheduledLocalTime", () => {
  it("reads the local scheduled departure", () => {
    expect(scheduledLocalTime({ departure: { scheduledTime: { utc: "2026-12-14 13:30Z", local: "2026-12-14 08:30-05:00" } } })).toBe("08:30");
    expect(scheduledLocalTime({ departure: { scheduledTimeLocal: "2026-12-14T21:05+01:00" } })).toBe("21:05");
    expect(scheduledLocalTime({ departure: {} })).toBeNull();
    expect(scheduledLocalTime(null)).toBeNull();
  });
});
