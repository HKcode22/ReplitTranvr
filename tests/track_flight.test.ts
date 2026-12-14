import { describe, expect, it } from "vitest";
import { parseAdd } from "../ml/disruption-model/track_flight";

describe("track_flight add arguments", () => {
  it("normalizes a flight", () => {
    expect(parseAdd(["aa 1", "jfk", "lax", "2026-12-15", "9:05", "--agency", "3"])).toEqual({
      flightNumber: "AA1", carrierIata: "AA", originIata: "JFK", destinationIata: "LAX",
      departureDate: "2026-12-15", departureTime: "09:05", agencyId: 3, isTest: false,
    });
  });
  it("leaves the time to be looked up and marks tests", () => {
    const r: any = parseAdd(["DL2045", "ATL", "BOS", "2026-12-15", "--agency", "1", "--test"]);
    expect(r.departureTime).toBe(null);
    expect(r.isTest).toBe(true);
  });
  it("refuses bad input", () => {
    expect(parseAdd(["AA1", "JFK", "JFK", "2026-12-15", "--agency", "1"])).toMatch(/same/);
    expect(parseAdd(["AA1", "JFK", "LAX", "2026-12-15", "25:00", "--agency", "1"])).toMatch(/HH:MM/);
    expect(parseAdd(["AA1", "JFK", "LAX", "15/12/2026", "--agency", "1"])).toMatch(/YYYY-MM-DD/);
    expect(parseAdd(["AA1", "JFK", "LAX", "2026-12-15"])).toMatch(/--agency/);
    expect(parseAdd(["A", "JFK", "LAX", "2026-12-15", "--agency", "1"])).toMatch(/AA1/);
  });
});
