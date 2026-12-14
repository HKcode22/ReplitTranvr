/** Live airport boards for the trained disruption model (trainedModel/airportBoard.ts). */
import { describe, it, expect } from "vitest";
import {
  parseBoard,
  countBoard,
  liveBoardInputs,
  boardUrl,
} from "../server/lib/disruption/trainedModel/airportBoard";
import { airportTimeZone } from "../server/lib/disruption/trainedModel/airportTimeZones";

// 2026-12-12 at ORD (UTC-6): now is 14:00 local = 20:00Z, so flights count up to 13:45 local.
const NOW = new Date("2026-12-12T20:00:00Z");
const t = (hhmm: string) => `2026-12-12 ${hhmm}Z`;

function arrival(sched: string, status: string | number, extra: Record<string, unknown> = {}, from = "DFW", depLocal = "2026-12-12 10:00-06:00") {
  return {
    number: "AA 1", status, codeshareStatus: "IsOperator", isCargo: false, airline: { iata: "AA" },
    departure: { airport: { iata: from }, scheduledTime: { utc: t("16:00"), local: depLocal } },
    arrival: { airport: { iata: "ORD" }, scheduledTime: { utc: t(sched) }, ...extra },
  };
}

function departure(sched: string, status: string, extra: Record<string, unknown> = {}, carrier = "UA", to = "LGA") {
  return {
    number: `${carrier} 2`, status, codeshareStatus: "IsOperator", isCargo: false, airline: { iata: carrier },
    departure: { airport: { iata: "ORD" }, scheduledTime: { utc: t(sched) }, ...extra },
    arrival: { airport: { iata: to }, scheduledTime: { utc: t("23:00") } },
  };
}

describe("parseBoard outcomes", () => {
  it("reads arrivals: on time, late, cancelled, diverted and still in the air", () => {
    const rows = parseBoard({
      arrivals: [
        arrival("18:00", "Arrived", { revisedTime: { utc: t("18:10") } }),
        arrival("18:00", "Arrived", { revisedTime: { utc: t("18:20") } }),
        arrival("18:00", "Canceled"),
        arrival("18:00", "Diverted"),
        arrival("19:30", "EnRoute", { revisedTime: { utc: t("20:30") } }),
        arrival("19:50", "EnRoute"),
        arrival("18:00", 9, { runwayTime: { utc: t("18:05") } }),
      ],
    }, "ORD", NOW.getTime());
    expect(rows.map((r) => r.disrupted)).toEqual([false, true, true, true, true, null, false]);
  });

  it("reads departures and treats a passed revised time as the real one", () => {
    const rows = parseBoard({
      departures: [
        departure("18:00", "Departed", { revisedTime: { utc: t("18:14") } }),
        departure("18:00", "Departed", { revisedTime: { utc: t("18:15") } }),
        departure("19:00", "Boarding"),
        departure("19:00", "Unknown", { revisedTime: { utc: t("19:05") } }),
        departure("19:00", "Unknown"),
      ],
    }, "ORD", NOW.getTime());
    expect(rows.map((r) => r.disrupted)).toEqual([false, true, true, false, null]);
  });

  it("leaves out cargo, codeshare copies and airports outside the training data", () => {
    const rows = parseBoard({
      arrivals: [
        { ...arrival("18:00", "Arrived"), isCargo: true },
        { ...arrival("18:00", "Arrived"), codeshareStatus: "IsCodeshared" },
        arrival("18:00", "Arrived", {}, "LHR"),
      ],
    }, "ORD", NOW.getTime());
    expect(rows).toEqual([]);
  });

  it("dates an arrival by its origin's departure date", () => {
    const [r] = parseBoard({ arrivals: [arrival("06:00", "Arrived", {}, "LAX", "2026-12-11 23:30-08:00")] }, "ORD", NOW.getTime());
    expect(r.departureDate).toBe("2026-12-11");
  });
});

describe("countBoard windows", () => {
  const rows = parseBoard({
    arrivals: [
      arrival("19:45", "Arrived", { revisedTime: { utc: t("19:40") } }), // exactly now - 15: counts, last hour
      arrival("18:45", "Arrived", { revisedTime: { utc: t("19:10") } }), // last hour starts after 18:45: today only
      arrival("19:46", "Arrived", { revisedTime: { utc: t("19:46") } }), // too recent
    ],
    departures: [
      departure("19:00", "Departed", { revisedTime: { utc: t("19:30") } }, "UA"),
      departure("15:00", "Departed", { revisedTime: { utc: t("15:00") } }, "AA"),
    ],
  }, "ORD", NOW.getTime());

  it("counts today and the last hour up to 15 minutes before now", () => {
    const c = countBoard(rows, "2026-12-12", NOW, "UA");
    expect(c.arrivalsToday).toEqual({ scheduled: 2, disrupted: 1 });
    expect(c.arrivalsLastHour).toEqual({ scheduled: 1, disrupted: 0 });
    expect(c.departuresToday).toEqual({ scheduled: 2, disrupted: 1 });
    expect(c.departuresLastHour).toEqual({ scheduled: 1, disrupted: 1 });
    expect(c.carrierToday).toEqual({ scheduled: 1, disrupted: 1 });
  });

  it("counts nothing for a flight dated another day", () => {
    const c = countBoard(rows, "2026-12-13", NOW);
    expect(c.arrivalsToday).toEqual({ scheduled: 0, disrupted: 0 });
    expect(c.carrierToday).toBeNull();
  });
});

describe("liveBoardInputs", () => {
  it("reads both airports, morning and afternoon, and fills the model inputs", async () => {
    const urls: string[] = [];
    const fetchImpl = async (url: string) => {
      urls.push(url);
      const body = url.includes("/ORD/") && url.includes("T12:00")
        ? { arrivals: [arrival("19:00", "Arrived", { revisedTime: { utc: t("19:30") } })], departures: [departure("19:00", "Departed", { revisedTime: { utc: t("19:01") } })] }
        : { arrivals: [], departures: [] };
      return new Response(JSON.stringify(body), { status: 200 });
    };
    const got = await liveBoardInputs({ originIata: "ORD", destinationIata: "LGA", carrierIata: "UA", departureDate: "2026-12-12" }, NOW, { fetchImpl });
    expect(urls).toHaveLength(4);
    expect(urls.every((u) => u.includes("direction=Both"))).toBe(true);
    expect(got.originArrivalsToday).toEqual({ scheduled: 1, disrupted: 1 });
    expect(got.originToday).toEqual({ scheduled: 1, disrupted: 0 });
    expect(got.carrierAtOriginToday).toEqual({ scheduled: 1, disrupted: 0 });
    expect(got.destinationArrivalsToday).toEqual({ scheduled: 0, disrupted: 0 });
  });

  it("skips the afternoon board before noon and leaves inputs null when a board fails", async () => {
    const urls: string[] = [];
    const morning = new Date("2026-12-12T15:00:00Z"); // 09:00 at ORD
    const fetchImpl = async (url: string) => {
      urls.push(url);
      return new Response("{}", { status: url.includes("/LGA/") ? 500 : 200 });
    };
    const got = await liveBoardInputs({ originIata: "ORD", destinationIata: "LGA", departureDate: "2026-12-12" }, morning, { fetchImpl });
    expect(urls.some((u) => u.includes("T12:00"))).toBe(false);
    expect(got.originToday).toEqual({ scheduled: 0, disrupted: 0 });
    expect(got.destinationToday).toBeNull();
    expect(got.destinationArrivalsToday).toBeNull();
  });

  it("builds the AeroDataBox airport board address", () => {
    expect(boardUrl("ORD", "2026-12-12", "00:00", "11:59")).toBe(
      "https://aerodatabox.p.rapidapi.com/flights/airports/iata/ORD/2026-12-12T00:00/2026-12-12T11:59" +
      "?direction=Both&withLeg=true&withCancelled=true&withCodeshared=false&withCargo=false&withPrivate=false&withLocation=false");
  });
});

describe("airport time zones", () => {
  it("puts the US Virgin Islands on Atlantic time without daylight saving", () => {
    expect(airportTimeZone("STT")).toBe("America/Puerto_Rico");
    expect(airportTimeZone("STX")).toBe("America/Puerto_Rico");
    expect(airportTimeZone("PPG")).toBe("Pacific/Pago_Pago");
  });
});
