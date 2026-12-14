/** The trained model fed live (trainedModel/liveTrainedScore.ts) and the plane's previous flight (aircraftDay.ts inboundFrom). */
import { describe, it, expect } from "vitest";
import { parsePlaneDay, inboundFrom, livePlaneInputs } from "../server/lib/disruption/trainedModel/aircraftDay";
import { liveTrainedScore, setTrainedModels, tierCutoffs } from "../server/lib/disruption/trainedModel/liveTrainedScore";

// 2026-12-12 on Central time (UTC-6). Now is 20:00Z = 14:00 local.
const NOW = new Date("2026-12-12T20:00:00Z");
const z = (hhmm: string) => `2026-12-12 ${hhmm}Z`;

function leg(number: string, from: string, to: string, dep: string, arr: string, status: string,
  times: { left?: string; arrived?: string } = {}) {
  return {
    number, status,
    departure: { airport: { iata: from }, scheduledTime: { utc: z(dep), local: `2026-12-12 ${dep}-06:00` },
      ...(times.left ? { revisedTime: { utc: z(times.left) } } : {}) },
    arrival: { airport: { iata: to }, scheduledTime: { utc: z(arr) },
      ...(times.arrived ? { revisedTime: { utc: z(times.arrived) } } : {}) },
  };
}

// the scored flight: AA 100 ORD-LGA at 21:00Z (15:00 local); the plane comes in on AA 99 from LGA
const scored = leg("AA 100", "ORD", "LGA", "21:00", "23:10", "Expected");
const flight = { flightNumber: "AA100", originIata: "ORD", departureDate: "2026-12-12" };
const inboundOf = (prev: any) => inboundFrom(parsePlaneDay([prev, scored], NOW.getTime()), flight, NOW);

describe("inboundFrom", () => {
  it("reads a flight that has landed, and how late", () => {
    expect(inboundOf(leg("AA 99", "LGA", "ORD", "17:00", "19:30", "Arrived", { left: "17:20", arrived: "19:50" })))
      .toEqual({ status: "landed", delayMinutes: 20, scheduledTurnMinutes: 90 });
  });

  it("reads a flight in the air by how late it left", () => {
    expect(inboundOf(leg("AA 99", "LGA", "ORD", "17:00", "19:30", "EnRoute", { left: "18:30" })))
      .toEqual({ status: "departed", delayMinutes: 90, scheduledTurnMinutes: 90 });
  });

  it("counts minutes since its departure time when it hasn't left", () => {
    expect(inboundOf(leg("AA 99", "LGA", "ORD", "19:00", "20:30", "Delayed")))
      .toEqual({ status: "not_departed_yet", delayMinutes: 60, scheduledTurnMinutes: 30 });
  });

  it("knows a cancellation only once its departure time has passed", () => {
    expect(inboundOf(leg("AA 99", "LGA", "ORD", "17:00", "19:30", "Canceled"))?.status).toBe("cancelled");
    expect(inboundOf(leg("AA 99", "LGA", "ORD", "20:30", "20:50", "Canceled"))?.status).toBe("none_known");
  });

  it("knows nothing of a flight from somewhere else, or one not due yet", () => {
    expect(inboundOf(leg("AA 99", "BOS", "DCA", "17:00", "19:30", "Arrived", { arrived: "19:30" }))?.status).toBe("none_known");
    expect(inboundOf(leg("AA 99", "MKE", "ORD", "20:10", "20:50", "Expected"))?.status).toBe("none_known");
  });

  it("returns null when the scored flight isn't in the plane's day", () => {
    expect(inboundFrom(parsePlaneDay([scored], NOW.getTime()), { ...flight, flightNumber: "AA7" }, NOW)).toBeNull();
  });
});

function stub(prev: any) {
  const calls: string[] = [];
  const fetchImpl = async (url: string) => {
    calls.push(url);
    const body = url.includes("/flights/reg/") ? [prev, scored] : { departures: [], arrivals: [] };
    return new Response(JSON.stringify(body), { status: 200 });
  };
  return { calls, fetchImpl };
}

function args(fetchImpl: any, hoursUntilDeparture = 1) {
  return {
    flight: { ...flight, carrierIata: "AA", destinationIata: "LGA" },
    departureHour: 15,
    scheduledDepartureMs: Date.parse("2026-12-12T21:00:00Z"),
    hoursUntilDeparture,
    status: { tailNumber: "N123AA" } as any,
    history: { flightNumber: "AA100", onTimeRate: 0.8, avgDelayMinutes: 8, sampleSize: 14, riskPoints: 2, source: "aerodatabox" },
    originWeather: null, destinationWeather: null, originForecast: null, destinationForecast: null,
    now: NOW, fetchImpl,
  };
}

describe("liveTrainedScore", () => {
  it("scores with the model for the time left and the live plane inputs", async () => {
    setTrainedModels(null);
    const onTime = await liveTrainedScore(args(stub(leg("AA 99", "LGA", "ORD", "17:00", "19:30", "Arrived", { left: "17:00", arrived: "19:25" })).fetchImpl));
    const late = await liveTrainedScore(args(stub(leg("AA 99", "LGA", "ORD", "17:00", "19:30", "EnRoute", { left: "19:00" })).fetchImpl));
    expect(onTime?.horizonHours).toBe(1);
    expect(onTime?.live.previousFlight).toBe("landed");
    expect(late?.live.previousFlight).toBe("departed");
    expect(late!.input.recentDisrupted).toBe(3);
    expect(late!.probability > onTime!.probability + 0.1).toBe(true);
  });

  it("skips the live calls a day or more out", async () => {
    const s = stub(leg("AA 99", "LGA", "ORD", "17:00", "19:30", "Arrived", { arrived: "19:25" }));
    const got = await liveTrainedScore(args(s.fetchImpl, 30));
    expect(got?.horizonHours).toBe(24);
    expect(s.calls).toHaveLength(0);
  });

  it("is off when TRAVNR_TRAINED_MODEL=off", async () => {
    process.env.TRAVNR_TRAINED_MODEL = "off";
    try {
      expect(await liveTrainedScore(args(stub(scored).fetchImpl))).toBeNull();
    } finally {
      delete process.env.TRAVNR_TRAINED_MODEL;
    }
  });

  it("falls back when the model files can't be read", async () => {
    process.env.TRAVNR_MODEL_DIR = "/nonexistent";
    setTrainedModels(null);
    try {
      expect(await liveTrainedScore(args(stub(scored).fetchImpl))).toBeNull();
    } finally {
      delete process.env.TRAVNR_MODEL_DIR;
      setTrainedModels(null);
    }
  });

  it("has amber below red at every window", () => {
    for (const h of [0.5, 1, 2, 6, 24]) {
      const c = tierCutoffs(h);
      expect(c.amber < c.red).toBe(true);
    }
  });
});

describe("livePlaneInputs", () => {
  it("gives both plane inputs from one call, and nothing without a registration", async () => {
    const s = stub(leg("AA 99", "LGA", "ORD", "17:00", "19:30", "EnRoute", { left: "17:45" }));
    const got = await livePlaneInputs({ tailNumber: "N123AA", ...flight }, NOW, { fetchImpl: s.fetchImpl });
    expect(got.inbound?.status).toBe("departed");
    expect(got.aircraftEarlier).toEqual({ legsBack: 1, delayMinutes: 45, cancelledEarlier: false });
    expect(s.calls).toHaveLength(1);
    expect(await livePlaneInputs({ tailNumber: null, ...flight }, NOW, { fetchImpl: s.fetchImpl })).toEqual({ aircraftEarlier: null, inbound: null });
  });
});
