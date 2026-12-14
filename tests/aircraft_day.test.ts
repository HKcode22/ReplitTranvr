/** The same plane's earlier flights today (trainedModel/aircraftDay.ts). */
import { describe, it, expect } from "vitest";
import {
  parsePlaneDay,
  aircraftEarlierFrom,
  liveAircraftEarlier,
  planeUrl,
} from "../server/lib/disruption/trainedModel/aircraftDay";

// 2026-12-12, all on Central time (UTC-6). Now is 19:00Z = 13:00 local.
const NOW = new Date("2026-12-12T19:00:00Z");
const z = (hhmm: string) => `2026-12-12 ${hhmm}Z`;

function leg(number: string, from: string, to: string, sched: string, status: string, revised?: string) {
  return {
    number, status,
    departure: { airport: { iata: from }, scheduledTime: { utc: z(sched), local: `2026-12-12 ${sched}-06:00` },
      ...(revised ? { revisedTime: { utc: z(revised) } } : {}) },
    arrival: { airport: { iata: to } },
  };
}

describe("aircraftEarlierFrom", () => {
  it("takes the nearest earlier flight that has left, and how late it left", () => {
    const legs = parsePlaneDay([
      leg("WN 1", "MSY", "HOU", "12:00", "Arrived", "12:40"),
      leg("WN 2", "HOU", "DAL", "15:00", "EnRoute", "15:25"),
      leg("WN 3", "DAL", "AUS", "18:00", "Expected", "18:30"),
      leg("WN 4", "AUS", "HOU", "21:00", "Expected"),
    ], NOW.getTime());
    expect(aircraftEarlierFrom(legs, { flightNumber: "WN4", originIata: "AUS", departureDate: "2026-12-12" }, NOW))
      .toEqual({ legsBack: 2, delayMinutes: 25, cancelledEarlier: false });
    expect(aircraftEarlierFrom(legs, { flightNumber: "WN 2", originIata: "HOU", departureDate: "2026-12-12" }, NOW))
      .toEqual({ legsBack: 1, delayMinutes: 40, cancelledEarlier: false });
  });

  it("stops at a break in the chain, where the plane was swapped", () => {
    const legs = parsePlaneDay([
      leg("WN 1", "MSY", "HOU", "12:00", "Arrived", "12:40"),
      leg("WN 2", "ELP", "DAL", "15:00", "EnRoute", "15:25"),
      leg("WN 3", "DAL", "AUS", "18:00", "Expected"),
    ], NOW.getTime());
    expect(aircraftEarlierFrom(legs, { flightNumber: "WN3", originIata: "DAL", departureDate: "2026-12-12" }, NOW))
      .toEqual({ legsBack: 1, delayMinutes: 25, cancelledEarlier: false });
    const early = parsePlaneDay([
      leg("WN 1", "MSY", "HOU", "12:00", "Arrived", "12:40"),
      leg("WN 2", "ELP", "DAL", "18:30", "Expected"),
      leg("WN 3", "DAL", "AUS", "21:00", "Expected"),
    ], NOW.getTime());
    expect(aircraftEarlierFrom(early, { flightNumber: "WN3", originIata: "DAL", departureDate: "2026-12-12" }, NOW))
      .toEqual({ legsBack: 0, delayMinutes: 0, cancelledEarlier: false });
  });

  it("flags a cancelled earlier flight once its time has passed, and counts early as on time", () => {
    const legs = parsePlaneDay([
      leg("WN 1", "MSY", "HOU", "12:00", "Departed", "11:55"),
      leg("WN 2", "HOU", "DAL", "15:00", "Canceled"),
      leg("WN 3", "DAL", "AUS", "21:00", "Expected"),
    ], NOW.getTime());
    expect(aircraftEarlierFrom(legs, { flightNumber: "WN3", originIata: "DAL", departureDate: "2026-12-12" }, NOW))
      .toEqual({ legsBack: 2, delayMinutes: 0, cancelledEarlier: true });
  });

  it("does not count a flight as left before it has, even with an estimate", () => {
    const legs = parsePlaneDay([
      leg("WN 1", "MSY", "HOU", "18:00", "Delayed", "18:50"),
      leg("WN 2", "HOU", "DAL", "21:00", "Expected"),
    ], NOW.getTime());
    expect(aircraftEarlierFrom(legs, { flightNumber: "WN2", originIata: "HOU", departureDate: "2026-12-12" }, NOW))
      .toEqual({ legsBack: 0, delayMinutes: 0, cancelledEarlier: false });
  });

  it("returns null when the flight isn't among the plane's flights", () => {
    const legs = parsePlaneDay([leg("WN 1", "MSY", "HOU", "12:00", "Arrived", "12:40")], NOW.getTime());
    expect(aircraftEarlierFrom(legs, { flightNumber: "WN9", originIata: "HOU", departureDate: "2026-12-12" }, NOW)).toBeNull();
  });
});

describe("liveAircraftEarlier", () => {
  it("looks the plane up by registration and date", async () => {
    const urls: string[] = [];
    const fetchImpl = async (url: string) => {
      urls.push(url);
      return new Response(JSON.stringify([
        leg("AA 10", "ORD", "DFW", "13:00", "Arrived", "13:20"),
        leg("AA 11", "DFW", "ORD", "20:00", "Expected"),
      ]), { status: 200 });
    };
    const got = await liveAircraftEarlier({ tailNumber: "n123aa", flightNumber: "AA 0011", originIata: "DFW", departureDate: "2026-12-12" }, NOW, { fetchImpl });
    expect(urls).toEqual([planeUrl("N123AA", "2026-12-12")]);
    expect(got).toEqual({ legsBack: 1, delayMinutes: 20, cancelledEarlier: false });
  });

  it("returns null without a tail number or when the call fails", async () => {
    const fetchImpl = async () => new Response("", { status: 500 });
    expect(await liveAircraftEarlier({ tailNumber: null, originIata: "DFW", departureDate: "2026-12-12" }, NOW, { fetchImpl })).toBeNull();
    expect(await liveAircraftEarlier({ tailNumber: "N1", originIata: "DFW", departureDate: "2026-12-12" }, NOW, { fetchImpl })).toBeNull();
  });
});
