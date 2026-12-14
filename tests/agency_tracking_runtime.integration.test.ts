import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import express from "express";
import { createServer, type Server } from "node:http";
import bcrypt from "bcryptjs";
import { agencyAccounts, flightTravelers, monitoredFlights, riskScoreHistory } from "@shared/schema";
import { isAgencyWebsiteRequestAllowed } from "../server/lib/disruption/agencyWebsiteRoutePolicy";

const fake = vi.hoisted(() => {
  const rows: Record<string, any[]> = {
    agency_accounts: [],
    monitored_flights: [],
    flight_travelers: [],
    risk_score_history: [],
    disruption_alternatives: [],
    health_reports: [],
  };
  let nextFlightId = 100;
  let nextTravelerId = 500;
  let nextScoreId = 800;
  const camel = (s: string) => s.replace(/_([a-z])/g, (_m, c) => c.toUpperCase());
  const tableName = (table: any) => table?.[Symbol.for("drizzle:Name")];
  const matches = (row: any, condition: any): boolean => {
    if (!condition) return true;
    if (condition.op === "and") return condition.conditions.every((c: any) => matches(row, c));
    if (condition.op === "eq") return row[camel(condition.column.name)] === condition.value;
    if (condition.op === "in") return condition.values.includes(row[camel(condition.column.name)]);
    if (condition.op === "lt") return row[camel(condition.column.name)] < condition.value;
    if (condition.op === "gte") return row[camel(condition.column.name)] >= condition.value;
    if (condition.op === "isNull") return row[camel(condition.column.name)] == null;
    return false;
  };
  const db = {
    select: () => {
      let name = "";
      let condition: any;
      let limit: number | undefined;
      const query: any = {
        from(table: any) { name = tableName(table); return this; },
        where(value: any) { condition = value; return this; },
        orderBy() { return this; },
        limit(value: number) { limit = value; return this; },
        then(resolve: any, reject: any) {
          try {
            let result = rows[name].filter((r) => matches(r, condition));
            if (limit !== undefined) result = result.slice(0, limit);
            return Promise.resolve(result).then(resolve, reject);
          } catch (error) { return Promise.reject(error).then(resolve, reject); }
        },
      };
      return query;
    },
    insert: (table: any) => {
      const name = tableName(table);
      const insert: any = {
        values(value: any) {
          const valueRows = Array.isArray(value) ? value : [value];
          const inserted = valueRows.map((row) => {
            const result = {
              ...(name === "monitored_flights" ? { id: nextFlightId++ } : {}),
              ...(name === "flight_travelers" ? { id: nextTravelerId++ } : {}),
              ...(name === "risk_score_history" ? { id: nextScoreId++ } : {}),
              ...row,
            };
            rows[name].push(result);
            return result;
          });
          this.inserted = inserted;
          return this;
        },
        returning() { return Promise.resolve(this.inserted); },
        then(resolve: any, reject: any) {
          return Promise.resolve(this.inserted).then(resolve, reject);
        },
      };
      return insert;
    },
    update: (table: any) => {
      const name = tableName(table);
      let value: any;
      const update: any = {
        set(row: any) { value = row; return this; },
        where(condition: any) {
          for (const row of rows[name]) if (matches(row, condition)) Object.assign(row, value);
          return Promise.resolve();
        },
      };
      return update;
    },
    delete: (table: any) => {
      const name = tableName(table);
      return {
        where(condition: any) {
          rows[name] = rows[name].filter((row) => !matches(row, condition));
          return Promise.resolve();
        },
      };
    },
  };
  return { rows, db, reset() {
    for (const values of Object.values(rows)) values.splice(0, values.length);
    nextFlightId = 100;
    nextTravelerId = 500;
    nextScoreId = 800;
  } };
});

vi.mock("../server/db", () => ({
  db: fake.db,
  pool: { query: vi.fn(async () => ({ rows: [] })) },
}));

vi.mock("connect-pg-simple", async () => {
  const session = await import("express-session");
  return { default: () => class extends session.MemoryStore {} };
});

vi.mock("drizzle-orm", async (importOriginal) => {
  const actual = await importOriginal<typeof import("drizzle-orm")>();
  return {
    ...actual,
    eq: (column: any, value: any) => ({ op: "eq", column, value }),
    and: (...conditions: any[]) => ({ op: "and", conditions }),
    inArray: (column: any, values: any[]) => ({ op: "in", column, values }),
    lt: (column: any, value: any) => ({ op: "lt", column, value }),
    gte: (column: any, value: any) => ({ op: "gte", column, value }),
    isNull: (column: any) => ({ op: "isNull", column }),
  };
});

vi.mock("../server/lib/disruption/riskScorer", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../server/lib/disruption/riskScorer")>();
  return {
    ...actual,
    scoreFlightRisk: vi.fn(async () => ({
      score: 17,
      tier: "green",
      signals: {
        scoreSource: "rules",
        hoursUntilDeparture: 5.5,
        historicalOtpSampleSize: 0,
        historicalOtpSource: "fallback",
        trainedInput: null,
      },
      flightStatus: null,
      originWeather: {},
      destinationWeather: {},
      nasOrigin: {},
      nasDestination: {},
      carrierHealth: {},
      cancelled: false,
    })),
  };
});

vi.mock("../server/lib/disruption/historicalOtp", () => ({
  getHistoricalOtp: vi.fn(async (flightNumber: string) => ({
    flightNumber, onTimeRate: 0.75, avgDelayMinutes: 10, sampleSize: 0, riskPoints: 5, source: "fallback",
  })),
}));

vi.mock("../server/lib/disruption/flightStatus", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../server/lib/disruption/flightStatus")>();
  return { ...actual, getFlightStatus: vi.fn(async () => null) };
});

const originalEnv = {
  sessionSecret: process.env.SESSION_SECRET,
  nodeEnv: process.env.NODE_ENV,
  tracking: process.env.TRAVNR_TRACKING,
  runtimeMode: process.env.V39_WORKSPACE_RUNTIME_OWNER_MODE,
};
let server: Server;
let baseUrl: string;

function cookieParts(response: Response): string[] {
  const headers = response.headers as Headers & { getSetCookie?: () => string[] };
  const values = headers.getSetCookie?.() ?? [response.headers.get("set-cookie") ?? ""];
  return values.map((v) => v.split(";")[0]).filter(Boolean);
}

describe("agency dashboard and tracking integration with synthetic database/provider data", () => {
  beforeAll(async () => {
    fake.reset();
    process.env.SESSION_SECRET = "test-only-session-secret";
    process.env.NODE_ENV = "test";
    delete process.env.TRAVNR_TRACKING;
    delete process.env.V39_WORKSPACE_RUNTIME_OWNER_MODE;
    const hash = await bcrypt.hash("test-password", 4);
    fake.rows.agency_accounts.push(
      { id: 1, name: "Agency One", contactEmail: "one@example.test", contactName: "One", password: hash, active: true },
      { id: 2, name: "Agency Two", contactEmail: "two@example.test", contactName: "Two", password: hash, active: true },
    );
    fake.rows.monitored_flights.push({
      id: 22, agencyId: 2, flightNumber: "ZZ200", carrierIata: "ZZ",
      departureDate: "2099-01-02", departureTime: "09:00", originIata: "JFK",
      destinationIata: "LAX", status: "active", riskScore: 0, riskTier: "green",
    });

    const app = express();
    app.use((req, res, next) => {
      if (isAgencyWebsiteRequestAllowed(req.method, req.path)) next();
      else res.status(404).json({ error: "Not found" });
    });
    const httpServer = createServer(app);
    const { registerRoutes } = await import("../server/routes");
    await registerRoutes(httpServer, app, { createSessionTableIfMissing: false });
    server = httpServer;
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("test server did not bind");
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    if (server?.listening) await new Promise<void>((resolve, reject) => server.close((e) => e ? reject(e) : resolve()));
    if (originalEnv.sessionSecret === undefined) delete process.env.SESSION_SECRET; else process.env.SESSION_SECRET = originalEnv.sessionSecret;
    if (originalEnv.nodeEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = originalEnv.nodeEnv;
    if (originalEnv.tracking === undefined) delete process.env.TRAVNR_TRACKING; else process.env.TRAVNR_TRACKING = originalEnv.tracking;
    if (originalEnv.runtimeMode === undefined) delete process.env.V39_WORKSPACE_RUNTIME_OWNER_MODE; else process.env.V39_WORKSPACE_RUNTIME_OWNER_MODE = originalEnv.runtimeMode;
  });

  it("requires agency authentication, isolates tenants, handles duplicates, and schedules scoring without an add-route provider call", async () => {
    const initialRead = await fetch(`${baseUrl}/api/agency/flights`, { headers: { accept: "application/json" } });
    expect(initialRead.status).toBe(401);
    const crossAgencyBeforeLogin = await fetch(`${baseUrl}/api/agency/flights/22`);
    expect(crossAgencyBeforeLogin.status).toBe(401);

    const csrfResponse = await fetch(`${baseUrl}/api/csrf-token`);
    const csrf = (await csrfResponse.json() as any).csrfToken as string;
    const csrfCookie = cookieParts(csrfResponse).find((c) => c.startsWith("csrf_token="));
    expect(csrfCookie).toBeTruthy();

    const login = await fetch(`${baseUrl}/api/agency/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: csrfCookie!, "x-csrf-token": csrf },
      body: JSON.stringify({ email: "one@example.test", password: "test-password" }),
    });
    expect(login.status).toBe(200);
    const sessionCookie = cookieParts(login).find((c) => c.startsWith("connect.sid="));
    expect(sessionCookie).toBeTruthy();
    const cookie = `${csrfCookie}; ${sessionCookie}`;
    const providerFetch = vi.spyOn(globalThis, "fetch");
    const today = new Date();
    const departureDate = today.toISOString().slice(0, 10);
    const departureTime = new Date(today.getTime() + 2 * 60 * 60 * 1000).toISOString().slice(11, 16);
    const body = {
      flightNumber: "AA 100",
      carrierIata: "AA",
      departureDate,
      departureTime,
      originIata: "JFK",
      destinationIata: "LAX",
      travelerName: "Test Traveler",
      travelerEmail: "traveler@example.test",
      travelerPhone: "",
    };
    const add = () => fetch(`${baseUrl}/api/agency/flights`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie, "x-csrf-token": csrf },
      body: JSON.stringify(body),
    });
    const first = await add();
    expect(first.status).toBe(200);
    const firstPayload = await first.json() as any;
    expect(firstPayload.added).toBe(true);
    expect(firstPayload.trackingEnabled).toBe(false);
    expect(fake.rows.monitored_flights.some((f) => f.id === firstPayload.flight.id && f.agencyId === 1)).toBe(true);

    const duplicate = await add();
    expect(duplicate.status).toBe(409);
    const otherTraveler = await add().then(async (r) => r);
    expect(otherTraveler.status).toBe(409);

    const list = await fetch(`${baseUrl}/api/agency/flights`, { headers: { cookie } });
    expect(list.status).toBe(200);
    const listed = await list.json() as any[];
    expect(listed.map((f) => f.agencyId)).toEqual([1]);

    const crossAgencyAfterLogin = await fetch(`${baseUrl}/api/agency/flights/22`, { headers: { cookie } });
    expect(crossAgencyAfterLogin.status).toBe(404);
    expect(providerFetch).toHaveBeenCalledTimes(0);
    providerFetch.mockRestore();
  });

  it("uses the persisted window history to avoid re-scoring after a restart", async () => {
    const { runTrackingCycle } = await import("../server/lib/disruption/tracker");
    const { scoreFlightRisk } = await import("../server/lib/disruption/riskScorer");
    const { getHistoricalOtp } = await import("../server/lib/disruption/historicalOtp");
    process.env.TRAVNR_TRACKING = "on";
    const newFlight = fake.rows.monitored_flights.find((f) => f.flightNumber === "AA100");
    expect(newFlight).toBeTruthy();
    await runTrackingCycle();
    expect(fake.rows.risk_score_history.length).toBe(1);
    await runTrackingCycle();
    expect(fake.rows.risk_score_history.length).toBe(1);
    expect(scoreFlightRisk).toHaveBeenCalledTimes(1);
    expect(getHistoricalOtp).toHaveBeenCalledTimes(1);
  });
});
