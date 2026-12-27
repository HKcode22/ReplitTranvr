import { randomUUID,createHash } from "crypto";

// ============================================================
// v3 — AeroDataBox Flight Alert subscription manager.
// The ONLY module allowed to make outbound calls to
// aerodatabox.p.rapidapi.com for the Flight Alert API.
// ============================================================

const BASE_URL = "https://aerodatabox.p.rapidapi.com";
const MIN_INTERVAL_MS = Number(process.env.ADB_API_MIN_INTERVAL_MS) > 0
  ? Number(process.env.ADB_API_MIN_INTERVAL_MS)
  : 1000;
const RATE_LIMIT_BACKOFF_MS = 1500;
const RATE_LIMIT_MAX_RETRIES = 3;
const ADB_HTTP_ATTEMPT_TIMEOUT_MS = 15_000;

export type FidsRestCategory = "fids_base" | "fids_split" | "fids_retry" | "validation" | "outcome";
export const FIDS_REST_UNITS_PER_ATTEMPT = 2;

export interface FidsAttemptBudgetOwner {
  reserve(category: FidsRestCategory, units: number, attemptNumber: number): Promise<string>;
}

let lastStartedAt = 0;
let chain: Promise<void> = Promise.resolve();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithAdbTimeout(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  if (init?.signal) return fetch(input, init);

  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    ADB_HTTP_ATTEMPT_TIMEOUT_MS,
  );

  try {
    return await fetch(input, {
      ...(init ?? {}),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

function throttledFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const slot = chain.then(async () => {
    const wait = Math.max(0, lastStartedAt + MIN_INTERVAL_MS - Date.now());
    if (wait > 0) await sleep(wait);
    lastStartedAt = Date.now();
  });
  chain = slot.catch(() => {});
  return slot.then(async () => {
    let resp = await fetchWithAdbTimeout(input, init);
    let attempt = 0;
    // A 429 is NOT proof that a billable POST/DELETE mutation did not
    // reach the provider. Only retry idempotent READ requests here.
    // In particular Gate3 allows ONE subscription CREATE HTTP attempt,
    // followed by read-only exact-account reconciliation if ambiguous.
    const method = String(init?.method ?? "GET").toUpperCase();
    const mayRetryRead = method === "GET" || method === "HEAD";
    while (mayRetryRead && resp.status === 429 &&
           attempt < RATE_LIMIT_MAX_RETRIES) {
      const backoff = RATE_LIMIT_BACKOFF_MS * (attempt + 1);
      console.warn(`[adb-v3] rate-limited (429) — retrying in ${backoff}ms (attempt ${attempt + 1}/${RATE_LIMIT_MAX_RETRIES})`);
      await sleep(backoff);
      lastStartedAt = Date.now();
      resp = await fetchWithAdbTimeout(input, init);
      attempt++;
    }
    return resp;
  });
}

function apiKey(): string | null {
  return process.env.AERODATABOX_API_KEY || null;
}

async function readJsonOrNull(resp: Response): Promise<any | null> {
  const text = await resp.text().catch(() => "");
  if (!text.trim()) return null;
  try { return JSON.parse(text); }
  catch { return null; }
}

function safeHttpDiagnostic(operation: string, resp: Response): string {
  const requestId = resp.headers.get("x-rapidapi-request-id");
  return `[adb-v3] ${operation} HTTP ${resp.status}${requestId ? ` request_id=${requestId}` : ""} (body redacted)`;
}

function headers(json = false): Record<string, string> {
  const key = apiKey();
  const h: Record<string, string> = {
    "x-rapidapi-key": key || "",
    "x-rapidapi-host": "aerodatabox.p.rapidapi.com",
  };
  if (json) h["Content-Type"] = "application/json";
  return h;
}

export type SubscriptionSubjectType = "FlightByNumber" | "FlightByAirportIcao";

export interface WebhookSubscription {
  id: string;
  isActive: boolean;
  billingType: "LifetimeBased" | "CreditBased";
  activateBeforeUtc?: string | null;
  expiresOnUtc?: string | null;
  createdOnUtc?: string | null;
  subject?: { type?: string; id?: string | null };
  subscriber?: { type?: string; id?: string | null };
  notices?: string[] | null;
}

export interface SubscriptionBalance {
  creditsRemaining: number;
  lastRefilledUtc?: string | null;
  lastDeductedUtc?: string | null;
}

export interface AirportFeedsHealth {
  icao: string;
  [key: string]: unknown;
}

export type FeedService = "FlightSchedules" | "FlightLiveUpdates" | "AdsbUpdates";

/** GET /subscriptions/balance — free. */
export async function getBalance(): Promise<SubscriptionBalance | null> {
  try {
    const resp = await throttledFetch(`${BASE_URL}/subscriptions/balance`, { headers: headers() });
    if (!resp.ok) {
      console.warn(safeHttpDiagnostic("getBalance", resp));
      return null;
    }
    const raw: any = await readJsonOrNull(resp);
    if (raw === null) {
      console.warn("[adb-v3] getBalance: AeroDataBox returned an empty 200 (no balance record yet?)");
      return null;
    }
    return normalizeBalance(raw?.balance ?? raw);
  } catch {
    console.error("[adb-v3] getBalance transport/error (details redacted)");
    return null;
  }
}

export interface RapidApiQuotaSnapshot {
  observedAtUtc: string;
  apiUnitsLimit: number;
  apiUnitsRemaining: number;
  apiUnitsResetSeconds: number;
  apiUnitsResetAtUtc: string;
  requestsLimit: number;
  requestsRemaining: number;
  requestsResetSeconds: number;
  requestId: string | null;
  rapidApiRegion: string | null;
  rapidApiVersion: string | null;
}

export interface StrictBalanceEvidence {
  balance: SubscriptionBalance;
  quota: RapidApiQuotaSnapshot;
}

function requiredHeaderInteger(resp: Response, name: string, positive = false): number {
  const raw = resp.headers.get(name);
  const value = raw === null ? NaN : Number(raw);
  if (!Number.isInteger(value) || value < 0 || (positive && value <= 0)) {
    throw new Error(`BALANCE_UNAVAILABLE: missing/invalid ${name}`);
  }
  return value;
}

/**
 * Gate-0 balance/quota evidence reader. GET /subscriptions/balance is provider-
 * documented Free Tier, so this captures the marketplace custom-quota headers
 * without consuming API units. Any missing/invalid evidence fails closed.
 */
export async function getBalanceEvidenceStrict(): Promise<StrictBalanceEvidence> {
  if (!apiKey()) throw new Error("BALANCE_UNAVAILABLE: API key is not set");
  let resp: Response;
  const strictBalanceSignal=AbortSignal.timeout(ADB_HTTP_ATTEMPT_TIMEOUT_MS);
  const balanceReadStartedAt = Date.now();
  try {
    // Bound the ENTIRE free quota evidence operation, including response-body
    // consumption. The generic gateway's default 15s timer ends when HTTP
    // headers arrive; an unending body could otherwise block future FIDS
    // observation slots without an error. Pass a caller-owned signal through
    // fetch so it remains active while readJsonOrNull() consumes the body.
    resp = await throttledFetch(`${BASE_URL}/subscriptions/balance`, {
      headers: headers(), signal: strictBalanceSignal,
    });
  } catch (error) {
    // SAFE diagnostic: classify a FREE account transport failure without
    // printing API keys, headers, URL parameters, responses or stack traces.
    // The public caller contract stays unchanged for bounded retry logic.
    const e = error as { name?: unknown; code?: unknown;
      cause?: { code?: unknown } };
    const rawCode = String(e?.cause?.code ?? e?.code ?? "");
    const allowedCodes = [
      "ETIMEDOUT", "ECONNRESET", "ECONNREFUSED", "EAI_AGAIN",
      "ENOTFOUND", "UND_ERR_CONNECT_TIMEOUT", "UND_ERR_HEADERS_TIMEOUT",
      "UND_ERR_SOCKET"
    ];
    const faultClass = allowedCodes.includes(rawCode) ? rawCode :
      (e?.name === "AbortError" || e?.name === "TimeoutError")
        ? "ABORT_TIMEOUT" : "UNCLASSIFIED_NETWORK_FAILURE";
    console.warn(JSON.stringify({
      status: "ADB_FREE_BALANCE_TRANSPORT_DIAGNOSTIC",
      faultClass,
      elapsedMs: Math.max(0, Date.now() - balanceReadStartedAt),
      providerMutation: false,
      noAccountBalanceInferred: true
    }));
    throw new Error("BALANCE_UNAVAILABLE: transport failure");
  }
  if (!resp.ok) throw new Error(`BALANCE_UNAVAILABLE: HTTP ${resp.status}`);
  const raw: any = await readJsonOrNull(resp);
  // readJsonOrNull intentionally converts a rejected body read to null.
  // Preserve a distinct, bounded FREE transport failure on deadline expiry
  // instead of incorrectly labelling an aborted response as malformed JSON.
  if (strictBalanceSignal.aborted) {
    console.warn(JSON.stringify({
      status: "ADB_FREE_BALANCE_BODY_DEADLINE_EXCEEDED",
      elapsedMs: Math.max(0, Date.now() - balanceReadStartedAt),
      providerMutation: false,
      providerPaidFidsGets: 0,
      sourceContentLogged: false,
    }));
    throw new Error("BALANCE_UNAVAILABLE: transport failure");
  }
  const balance = normalizeBalance(raw?.balance ?? raw);
  if (!balance) throw new Error("BALANCE_UNAVAILABLE: invalid response");

  const dateHeader = resp.headers.get("date");
  if (!dateHeader || !Number.isFinite(Date.parse(dateHeader))) throw new Error("BALANCE_UNAVAILABLE: missing/invalid Date header");
  const observedAtUtc = new Date(Date.parse(dateHeader)).toISOString();
  const apiUnitsLimit = requiredHeaderInteger(resp, "x-ratelimit-api-units-limit", true);
  const apiUnitsRemaining = requiredHeaderInteger(resp, "x-ratelimit-api-units-remaining");
  const apiUnitsResetSeconds = requiredHeaderInteger(resp, "x-ratelimit-api-units-reset");
  const requestsLimit = requiredHeaderInteger(resp, "x-ratelimit-requests-limit", true);
  const requestsRemaining = requiredHeaderInteger(resp, "x-ratelimit-requests-remaining");
  const requestsResetSeconds = requiredHeaderInteger(resp, "x-ratelimit-requests-reset");
  if (apiUnitsRemaining > apiUnitsLimit) throw new Error("BALANCE_UNAVAILABLE: API-unit remaining exceeds limit");
  if (requestsRemaining > requestsLimit) throw new Error("BALANCE_UNAVAILABLE: request remaining exceeds limit");
  const apiUnitsResetAtUtc = new Date(Date.parse(observedAtUtc) + apiUnitsResetSeconds * 1000).toISOString();

  return {
    balance,
    quota: {
      observedAtUtc, apiUnitsLimit, apiUnitsRemaining, apiUnitsResetSeconds, apiUnitsResetAtUtc,
      requestsLimit, requestsRemaining, requestsResetSeconds,
      requestId: resp.headers.get("x-rapidapi-request-id"),
      rapidApiRegion: resp.headers.get("x-rapidapi-region"),
      rapidApiVersion: resp.headers.get("x-rapidapi-version"),
    },
  };
}

/**
 * Strict FREE account-balance GET recovery for prospective Gate05 preflight.
 * Unlike provider CREATE, this read-only request is safe to retry after a
 * transport timeout; every attempt independently obtains a NEW complete
 * balance + quota response. Never substitute a cached/partial balance.
 *
 * Retry ONLY transport failures or server HTTP 5xx. Bad credentials,
 * malformed quota headers, and conflicting account state always fail closed.
 * Bounded to 1..3 attempts and 2/3s inter-attempt pauses.
 */
export async function getBalanceEvidenceStrictWithRetry(
  opts?: {
    maxAttempts?: number;
    sleepImpl?: (ms: number) => Promise<void>;
    readImpl?: () => Promise<StrictBalanceEvidence>;
  },
): Promise<StrictBalanceEvidence> {
  const maxAttempts = opts?.maxAttempts ?? 3;
  const wait = opts?.sleepImpl ?? sleep;
  const read = opts?.readImpl ?? getBalanceEvidenceStrict;
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 3) {
    throw new Error("BALANCE_GET_RETRY_ATTEMPTS_INVALID");
  }
  let last: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await read();
    } catch (error) {
      last = error;
      const msg = error instanceof Error ? error.message : "";
      const recoverable = msg === "BALANCE_UNAVAILABLE: transport failure" ||
        /^BALANCE_UNAVAILABLE: HTTP 5[0-9][0-9]$/.test(msg);
      if (!recoverable || attempt === maxAttempts) break;
      // No secret/URL/response body logged; never retry any paid POST.
      console.warn("[adb-v3] free strict balance read unavailable; bounded read-only retry " +
        attempt + "/" + (maxAttempts - 1));
      await wait(attempt === 1 ? 2000 : 3000);
    }
  }
  throw last instanceof Error ? last :
    new Error("BALANCE_UNAVAILABLE_AFTER_READ_ONLY_RETRIES");
}

/** Gate/accounting reader: strict balance-only compatibility wrapper. */
export async function getBalanceStrict(): Promise<SubscriptionBalance> {
  return (await getBalanceEvidenceStrict()).balance;
}

/** POST /subscriptions/balance/refill — variable rate, 1 API unit per credit. */
export async function refillBalance(credits: number): Promise<SubscriptionBalance | null> {
  try {
    const resp = await throttledFetch(`${BASE_URL}/subscriptions/balance/refill`, {
      method: "POST",
      headers: headers(true),
      body: JSON.stringify({ credits: Math.max(1, Math.floor(credits)) }),
    });
    if (!resp.ok) {
      console.warn(safeHttpDiagnostic("refillBalance", resp));
      return null;
    }
    const raw: any = await readJsonOrNull(resp);
    return normalizeBalance(raw?.balance ?? raw);
  } catch {
    console.error("[adb-v3] refillBalance transport/error (details redacted)");
    return null;
  }
}

export function resolveExperimentalRetries(requested: number | undefined): number {
  if (requested === undefined) return 0;
  if (requested !== 0) {
    throw new Error(`experimental maxDeliveryRetries must be 0, got ${requested} — refusing subscription creation`);
  }
  return 0;
}

/**
 * Gate4 DRAFT positive CREATE-response custody transport.
 * This method is not called by production owner/Phase6. It makes exactly
 * one paid-capable POST if a distinct, prearmed approved controller invokes
 * it. A timeout, non-2xx, malformed JSON, or uncertain schema is an
 * UNKNOWN remote outcome: never retry CREATE or infer an ID from LIST.
 *
 * Raw response bytes are hashed BEFORE JSON normalization and raw bytes,
 * URL, token or response bodies are never emitted to logs.
 */
export interface Gate4PositiveCreateReceiptTransportV39 {
  subscription:WebhookSubscription;
  rawCreateResponseSha256:string;
}
export function reviewGate4PositiveCreateResponseBytesV39(
  raw:Uint8Array,icao:string
):Gate4PositiveCreateReceiptTransportV39 {
  if(!/^[A-Z]{4}$/.test(icao) || !(raw instanceof Uint8Array) ||
     raw.byteLength<10||raw.byteLength>65536)
    throw Error("GATE4_CREATE_RESPONSE_INVALID_HOLD");
  const bytes=Buffer.from(raw);
  let parsed:any;
  try{parsed=JSON.parse(bytes.toString("utf8"));}
  catch{throw Error("GATE4_CREATE_RESPONSE_UNPARSEABLE_HOLD");}
  const subscription=normalizeSubscription(parsed?.subscription ?? parsed);
  if(!subscription||
     !/^[A-Za-z0-9_-]{6,128}$/.test(subscription.id)||
     subscription.isActive!==true||
     subscription.billingType!=="CreditBased"||
     subscription.subject?.type!=="FlightByAirportIcao"||
     subscription.subject?.id!==icao)
    throw Error("GATE4_CREATE_RESPONSE_NOT_EXACT_OWNER_HOLD");
  return {
    subscription,
    rawCreateResponseSha256:createHash("sha256").update(bytes).digest("hex")
  };
}
export async function createGate4SingleWithRawReceiptV39(
  icao:string,opts:{url:string;maxDeliveryRetries:0}
):Promise<Gate4PositiveCreateReceiptTransportV39>{
  if(!/^[A-Z]{4}$/.test(icao)||!opts||
     opts.maxDeliveryRetries!==0||typeof opts.url!=="string")
    throw Error("GATE4_CREATE_SCOPE_OR_RETRIES_INVALID_HOLD");
  let callback:URL;
  try{callback=new URL(opts.url);}
  catch{throw Error("GATE4_CREATE_CALLBACK_INVALID_HOLD");}
  if(callback.protocol!=="https:"||
     callback.hostname!=="replit-tranvr--hk84164.replit.app"||
     callback.username||
     callback.password||callback.hash||callback.port||
     !callback.pathname.startsWith("/api/v1/webhooks/aerodatabox/"))
    throw Error("GATE4_CREATE_CALLBACK_INVALID_HOLD");
  if(!apiKey())throw Error("GATE4_CREATE_PROVIDER_KEY_MISSING_HOLD");
  let response:Response;
  try{
    response=await throttledFetch(
      `${BASE_URL}/subscriptions/webhook/FlightByAirportIcao/${encodeURIComponent(icao)}`,{
        method:"POST",
        headers:headers(true),
        body:JSON.stringify({url:opts.url,maxDeliveryRetries:0})
      }
    );
  }catch{
    throw Error("GATE4_CREATE_RESPONSE_AMBIGUOUS_OPERATOR_RESCUE_HOLD");
  }
  if(!response.ok)
    throw Error("GATE4_CREATE_HTTP_OUTCOME_UNCONFIRMED_OPERATOR_RESCUE_HOLD");
  let raw:Uint8Array;
  try{
    raw=new Uint8Array(await response.arrayBuffer());
  }catch{
    throw Error("GATE4_CREATE_BODY_UNCERTAIN_OPERATOR_RESCUE_HOLD");
  }
  return reviewGate4PositiveCreateResponseBytesV39(raw,icao);
}

export async function createSubscription(
  subjectType: SubscriptionSubjectType,
  subjectId: string,
  opts?: { url?: string; maxDeliveryRetries?: number },
): Promise<WebhookSubscription | null> {
  const maxDeliveryRetries = resolveExperimentalRetries(opts?.maxDeliveryRetries);
  try {
    const key = apiKey();
    if (!key) {
      console.warn("[adb-v3] createSubscription skipped — AERODATABOX_API_KEY not set");
      return null;
    }
    const targetUrl = opts?.url || defaultWebhookUrl();
    const resp = await throttledFetch(
      `${BASE_URL}/subscriptions/webhook/${encodeURIComponent(subjectType)}/${encodeURIComponent(subjectId)}`,
      {
        method: "POST",
        headers: headers(true),
        body: JSON.stringify({ url: targetUrl, maxDeliveryRetries }),
      },
    );
    const text = await resp.text().catch(() => "");
    if (!resp.ok) {
      console.warn(safeHttpDiagnostic(`createSubscription ${subjectType}/${subjectId}`, resp));
      return null;
    }
    let raw: any;
    try { raw = JSON.parse(text); }
    catch { return null; }
    return normalizeSubscription(raw?.subscription ?? raw);
  } catch {
    console.error("[adb-v3] createSubscription transport/error (details redacted)");
    return null;
  }
}

/** Diagnostic/UI reader. Legacy callers may prefer an empty array on transport failure. */
export async function listSubscriptions(): Promise<WebhookSubscription[]> {
  try {
    const resp = await throttledFetch(`${BASE_URL}/subscriptions/webhook`, { headers: headers() });
    if (!resp.ok) {
      console.warn(safeHttpDiagnostic("listSubscriptions", resp));
      return [];
    }
    const raw: any = await readJsonOrNull(resp);
    const list = Array.isArray(raw) ? raw : raw?.subscriptions ?? raw?.items ?? [];
    if (!Array.isArray(list)) return [];
    return list.map(normalizeSubscription).filter((s): s is WebhookSubscription => s !== null);
  } catch {
    console.error("[adb-v3] listSubscriptions transport/error (details redacted)");
    return [];
  }
}

/**
 * Safety/R1 reader. Any transport, HTTP, JSON, schema, or malformed-row
 * uncertainty THROWS; it can never be interpreted as an empty account.
 */
export async function listSubscriptionsStrict(): Promise<WebhookSubscription[]> {
  const key = apiKey();
  if (!key) throw new Error("R1_LIST_UNAVAILABLE: AERODATABOX_API_KEY is not set");
  let resp: Response;
  try {
    resp = await throttledFetch(`${BASE_URL}/subscriptions/webhook`, { headers: headers() });
  } catch {
    throw new Error("R1_LIST_UNAVAILABLE: transport failure (details redacted)");
  }
  if (resp.status === 204) return [];
  if (!resp.ok) {
    throw new Error(`R1_LIST_UNAVAILABLE: HTTP ${resp.status} (body redacted)`);
  }
  const raw: any = await readJsonOrNull(resp);
  if (raw === null) throw new Error("R1_LIST_UNAVAILABLE: empty/invalid JSON response");
  const list = Array.isArray(raw) ? raw : raw?.subscriptions ?? raw?.items;
  if (!Array.isArray(list)) throw new Error("R1_LIST_UNAVAILABLE: subscription array missing");
  const normalized: WebhookSubscription[] = [];
  for (let i = 0; i < list.length; i++) {
    const item = normalizeSubscription(list[i]);
    if (!item || typeof item.id !== "string" || !item.id || typeof item.isActive !== "boolean" ||
        !["LifetimeBased", "CreditBased"].includes(item.billingType)) {
      throw new Error(`R1_LIST_UNAVAILABLE: malformed subscription row index=${i}`);
    }
    normalized.push(item);
  }
  return normalized;
}

/**
 * Safety reader for paid probe ownership/recovery.
 *
 * A transient gateway failure must not be interpreted as either an empty
 * account or an unrecoverable provider state. Retry only the free strict LIST
 * operation; persistent uncertainty still fails closed.
 */
export async function listSubscriptionsStrictWithRetry(
  opts?: {
    maxAttempts?: number;
    sleepImpl?: (ms: number) => Promise<void>;
  },
): Promise<WebhookSubscription[]> {
  const maxAttempts = opts?.maxAttempts ?? 3;
  const sleepImpl = opts?.sleepImpl ?? sleep;

  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 5) {
    throw new Error("R1_LIST_RETRY_ATTEMPTS_INVALID");
  }

  let lastError: unknown = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await listSubscriptionsStrict();
    } catch (error) {
      lastError = error;
    }

    if (attempt < maxAttempts) {
      await sleepImpl(attempt === 1 ? 2_000 : 3_000);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("R1_LIST_UNAVAILABLE_AFTER_RETRIES");
}

export async function getSubscription(subscriptionId: string): Promise<WebhookSubscription | null> {
  try {
    const resp = await throttledFetch(
      `${BASE_URL}/subscriptions/webhook/${encodeURIComponent(subscriptionId)}`,
      { headers: headers() },
    );
    if (!resp.ok) {
      console.warn(safeHttpDiagnostic("getSubscription", resp));
      return null;
    }
    const raw: any = await readJsonOrNull(resp);
    return normalizeSubscription(raw?.subscription ?? raw);
  } catch {
    console.error("[adb-v3] getSubscription transport/error (details redacted)");
    return null;
  }
}

export async function deleteSubscription(subscriptionId: string): Promise<boolean> {
  try {
    const resp = await throttledFetch(
      `${BASE_URL}/subscriptions/webhook/${encodeURIComponent(subscriptionId)}`,
      { method: "DELETE", headers: headers() },
    );
    if (resp.status >= 400) {
      console.warn(safeHttpDiagnostic("deleteSubscription", resp));
      return false;
    }
    return true;
  } catch {
    console.error("[adb-v3] deleteSubscription transport/error (details redacted)");
    return false;
  }
}

/**
 * Exact-id safety deletion.
 *
 * A DELETE response can be ambiguous during gateway/transport failure: the
 * provider may already have removed the subscription. Always verify strict
 * account state and retry only this exact known provider id.
 */
export async function deleteSubscriptionVerifiedStrict(
  subscriptionId: string,
  opts?: {
    maxAttempts?: number;
    verifyDelayMs?: number;
    retryDelayMs?: number;
    sleepImpl?: (ms: number) => Promise<void>;
  },
): Promise<boolean> {
  const maxAttempts = opts?.maxAttempts ?? 3;
  const verifyDelayMs = opts?.verifyDelayMs ?? 5_000;
  const retryDelayMs = opts?.retryDelayMs ?? 10_000;
  const sleepImpl = opts?.sleepImpl ?? sleep;

  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 5) {
    throw new Error("DELETE_VERIFICATION_MAX_ATTEMPTS_INVALID");
  }

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const before = await listSubscriptionsStrictWithRetry();

      if (
        !before.some(
          (subscription) =>
            subscription.id === subscriptionId &&
            subscription.isActive,
        )
      ) {
        return true;
      }
    } catch {
      // Strict LIST uncertainty does not authorize success.
    }

    await deleteSubscription(subscriptionId);

    if (verifyDelayMs > 0) {
      await sleepImpl(verifyDelayMs);
    }

    try {
      const after = await listSubscriptionsStrictWithRetry();

      if (
        !after.some(
          (subscription) =>
            subscription.id === subscriptionId &&
            subscription.isActive,
        )
      ) {
        return true;
      }
    } catch {
      // Remain fail-closed and continue only within the bounded exact-id loop.
    }

    if (attempt < maxAttempts && retryDelayMs > 0) {
      await sleepImpl(retryDelayMs);
    }
  }

  return false;
}

export async function checkAirportFeeds(icao: string): Promise<AirportFeedsHealth | null> {
  try {
    const resp = await throttledFetch(
      `${BASE_URL}/health/services/airports/${encodeURIComponent(icao)}/feeds`,
      { headers: headers() },
    );
    if (!resp.ok) return null;
    return await readJsonOrNull(resp);
  } catch {
    console.error("[adb-v3] checkAirportFeeds transport/error (details redacted)");
    return null;
  }
}

export async function listFeedAirports(service: FeedService): Promise<string[] | null> {
  try {
    const resp = await throttledFetch(
      `${BASE_URL}/health/services/feeds/${encodeURIComponent(service)}/airports`,
      { headers: headers() },
    );
    if (!resp.ok) return null;
    const raw: any = await readJsonOrNull(resp);
    if (!raw || !Array.isArray(raw?.items)) return null;
    const items: string[] = raw.items.filter((x: unknown): x is string => typeof x === "string");
    return items.length > 0 ? items : null;
  } catch {
    console.error("[adb-v3] listFeedAirports transport/error (details redacted)");
    return null;
  }
}

/** Decoded response bytes as exposed by fetch, NOT compressed HTTP wire bytes. */
export interface FidsDecodedSourceBodyV39 {
  representation: "FETCH_DECODED_RESPONSE_BODY_BYTES_NOT_HTTP_WIRE";
  sha256: string;
  byteLength: number;
  base64: string;
}

export interface FidsAirportResult {
  departures: any[];
  arrivals: any[];
  /** Non-enumerable transport evidence; only the FIDS persistence owner stores it. */
  originalDecodedBody?: FidsDecodedSourceBodyV39;
}

export const fidsRestLedger: FidsAttemptBudgetOwner = {
  async reserve(category, units, attemptNumber) {
    const { pool } = await import("../../db");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const control = await client.query(
        `UPDATE clean.adb_rest_budget_control
            SET used_units = used_units + $2, updated_at = now()
          WHERE category = $1 AND enabled = true
            AND used_units + $2 <= cap_units
          RETURNING cycle_id`,
        [category, units],
      );
      if (control.rowCount !== 1) throw new Error(`REST budget unavailable for ${category}`);
      const reservationId = randomUUID();
      await client.query(
        `INSERT INTO clean.adb_rest_attempt_ledger
           (reservation_id, cycle_id, category, units, attempt_number, reserved_at)
         VALUES ($1,$2,$3,$4,$5,now())`,
        [reservationId, control.rows[0].cycle_id, category, units, attemptNumber],
      );
      await client.query("COMMIT");
      return reservationId;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  },
};

export interface FidsFetchOptions {
  direction?: "Departure" | "Arrival" | "Both";
  /** Explicit source-frame query filters; existing defaults preserved. */
  withCancelled?: boolean;
  withCodeshared?: boolean;
  withCargo?: boolean;
  withPrivate?: boolean;
  withLeg?: boolean;
  /** Optional, explicitly requested. Default false, no silent position REST spend. */
  withLocation?: boolean;
  /** Missing requested-direction lists cannot stand for a measured zero. */
  strictDepartureList?: boolean;
  strictArrivalList?: boolean;
  category?: "fids_base" | "fids_split" | "validation" | "outcome";
  budgetOwner?: FidsAttemptBudgetOwner;
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<void>;
  /** Optional caller-owned cancellation; existing callers unchanged. */
  signal?: AbortSignal;
  /** One pre-reserved V0083 POST physical GET. Never run any HTTP retry. */
  onePhysicalAttemptOnly?: boolean;
  /** Optional fixed metadata only; never provider content or request identity. */
  onResponseDiagnostic?: (label: FidsResponseDiagnostic) => void;
}

export type FidsResponseDiagnostic = "BODY_UNAVAILABLE" | "BODY_EMPTY" | "BODY_TOO_LARGE" | "BODY_READ_FAILED" | "BODY_INVALID_JSON" | "BODY_INVALID_OBJECT" | "DEPARTURES_MISSING" | "ARRIVALS_MISSING" | "BODY_VALID";

export async function fetchFidsAirport(
  icao: string,
  fromLocal: string,
  toLocal: string,
  opts?: FidsFetchOptions,
): Promise<FidsAirportResult | null> {
  const direction = opts?.direction ?? "Both";
  const withLeg = opts?.withLeg ?? true;
  const withLocation = opts?.withLocation ?? false;
  const withCancelled = opts?.withCancelled ?? true;
  const withCodeshared = opts?.withCodeshared ?? true;
  const withCargo = opts?.withCargo ?? false;
  const withPrivate = opts?.withPrivate ?? false;
  if (typeof withLocation !== "boolean") throw new Error("FIDS_WITH_LOCATION_BOOLEAN_REQUIRED");
  if ([withCancelled,withCodeshared,withCargo,withPrivate].some(v=>typeof v!=="boolean"))
    throw new Error("FIDS_FRAME_FILTER_BOOLEAN_REQUIRED");
  const owner = opts?.budgetOwner ?? fidsRestLedger;
  const fetchImpl = opts?.fetchImpl ?? fetch;
  const sleepImpl = opts?.sleepImpl ?? sleep;
  try {
    const params = new URLSearchParams({
      direction,
      withCancelled: withCancelled ? "true" : "false",
      withCodeshared: withCodeshared ? "true" : "false",
      withCargo: withCargo ? "true" : "false",
      withPrivate: withPrivate ? "true" : "false",
      withLocation: withLocation ? "true" : "false",
      withLeg: withLeg ? "true" : "false",
    });
    const url = `${BASE_URL}/flights/airports/icao/${encodeURIComponent(icao)}/${encodeURIComponent(fromLocal)}/${encodeURIComponent(toLocal)}?${params}`;
    const maxAttempts=opts?.onePhysicalAttemptOnly===true?1:3;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      if (opts?.signal?.aborted) return null;
      const category: FidsRestCategory = attempt === 1 ? (opts?.category ?? "fids_base") : "fids_retry";
      await owner.reserve(category, FIDS_REST_UNITS_PER_ATTEMPT, attempt);
      // A stop may arrive after this durable reservation but before fetch.
      // The reservation must NEVER be refunded (ambiguous provider dispatch).
      if (opts?.signal?.aborted) return null;
      let resp: Response;
      // The same original attempt owns both headers and body. Abort discarded
      // response streams immediately; never wait for a peer to finish sending
      // rejected data or for a stream cancellation acknowledgement.
      const bodyStop = new AbortController();
      try {
        const deadline = AbortSignal.timeout(15_000);
        resp = await fetchImpl(url, {
          headers: headers(),
          signal: AbortSignal.any(opts?.signal ? [opts.signal, deadline, bodyStop.signal] : [deadline, bodyStop.signal]),
          // A single JavaScript fetch can otherwise follow a redirect and
          // make an unreserved second HTTP request (including to another host).
          // Preserve legacy behavior; V0079/V0083 one-GET lanes never follow.
          ...(opts?.onePhysicalAttemptOnly===true?{redirect:"manual" as const}:{}),
        });
      } catch (error) {
        bodyStop.abort();
        if (attempt === maxAttempts) throw error;
        await sleepImpl(RATE_LIMIT_BACKOFF_MS * attempt);
        continue;
      }
      const discardBody = () => {
        bodyStop.abort();
        // In-process fixtures may not implement fetch abort propagation.
        // Initiate cancellation too, but never await a stalled cancel promise.
        try { void resp.body?.cancel().catch(()=>undefined); } catch { /* already closed/locked */ }
      };
      if (opts?.onePhysicalAttemptOnly===true &&
          [301,302,303,307,308].includes(resp.status)) {
        // A redirect is an unobserved result, not a valid empty population.
        // Never inspect or log Location, never follow it, never retry.
        discardBody();
        return null;
      }
      // HTTP 204 is a documented successful no-content response. No body
      // exists to validate or persist; retain missingness, not a measured zero.
      if (resp.status===204 && resp.ok) {
        opts?.onResponseDiagnostic?.("BODY_UNAVAILABLE");
        return null;
      }
      // A partial or unexpected 2xx is not a complete observed population.
      if (opts?.onePhysicalAttemptOnly===true && resp.ok &&
          resp.status!==200 && resp.status!==205) {
        discardBody();
        return null;
      }
      if (resp.ok) {
        // Read exactly the response-body bytes delivered to Node fetch (after
        // transparent HTTP decompression). Never call these HTTP wire bytes.
        // A finite cap protects memory and prohibits unbounded raw custody.
        const diag = (label: FidsResponseDiagnostic) => opts?.onResponseDiagnostic?.(label);
        const maximumBytes = 4 * 1024 * 1024;
        const reportedLength = resp.headers.get("content-length");
        if (reportedLength !== null &&
            (!/^\d+$/.test(reportedLength) || Number(reportedLength) > maximumBytes))
          { discardBody(); diag("BODY_TOO_LARGE"); throw new Error("FIDS_DECODED_BODY_SIZE_HOLD"); }
        // Stream the response with a hard *incremental* decoded-byte limit;
        // arrayBuffer() followed by a size check would be unbounded if the
        // provider omitted Content-Length or transparently compressed data.
        if (!resp.body) { diag("BODY_UNAVAILABLE"); throw new Error("FIDS_DECODED_BODY_UNAVAILABLE_HOLD"); }
        const reader = resp.body.getReader();
        const chunks: Buffer[] = [];
        let byteCount = 0;
        try {
          while (true) {
            const part = await reader.read();
            if (part.done) break;
            byteCount += part.value.byteLength;
            if (byteCount > maximumBytes) {
              bodyStop.abort();
              try { void reader.cancel().catch(() => undefined); } catch { /* already closed */ }
              diag("BODY_TOO_LARGE"); throw new Error("FIDS_DECODED_BODY_SIZE_HOLD");
            }
            chunks.push(Buffer.from(part.value));
          }
        } catch (error) {
          bodyStop.abort();
          if (!(error instanceof Error && error.message === "FIDS_DECODED_BODY_SIZE_HOLD")) diag("BODY_READ_FAILED");
          throw error;
        } finally {
          reader.releaseLock();
        }
        const body = Buffer.concat(chunks, byteCount);
        if (!body.length) { diag("BODY_EMPTY"); throw new Error("FIDS_DECODED_BODY_UNAVAILABLE_HOLD"); }
        let raw: any;
        try { raw = JSON.parse(body.toString("utf8")); }
        catch { diag("BODY_INVALID_JSON"); throw new Error("FIDS_DECODED_BODY_JSON_INVALID_HOLD"); }
        if (!raw || typeof raw !== "object" || Array.isArray(raw)) { diag("BODY_INVALID_OBJECT"); throw new Error("FIDS response schema invalid"); }
        if (opts?.strictDepartureList && !Array.isArray(raw.departures)) {
          diag("DEPARTURES_MISSING"); throw new Error("FIDS_DEPARTURES_ARRAY_UNAVAILABLE");
        }
        if (opts?.strictArrivalList && !Array.isArray(raw.arrivals)) {
          diag("ARRIVALS_MISSING"); throw new Error("FIDS_ARRIVALS_ARRAY_UNAVAILABLE");
        }
        diag("BODY_VALID");
        const result: FidsAirportResult = {
          departures: Array.isArray(raw.departures) ? raw.departures : [],
          arrivals: Array.isArray(raw.arrivals) ? raw.arrivals : [],
        };
        Object.defineProperty(result, "originalDecodedBody", {
          enumerable: false, configurable: false, writable: false,
          value: {
            representation: "FETCH_DECODED_RESPONSE_BODY_BYTES_NOT_HTTP_WIRE",
            sha256: createHash("sha256").update(body).digest("hex"),
            byteLength: body.byteLength,
            base64: body.toString("base64"),
          } satisfies FidsDecodedSourceBodyV39,
        });
        return result;
      }
      // A rejected HTTP response is not source content. Release its transport
      // before returning or entering the already-authorized legacy backoff.
      discardBody();
      const retryable = resp.status === 429 || [500, 502, 503, 504].includes(resp.status);
      if (!retryable || attempt === maxAttempts) return null;
      const rawRetryAfter = resp.headers.get("retry-after");
      // Number(null)=0; missing Retry-After must NOT trigger immediate retry.
      const retryAfter = rawRetryAfter===null ? NaN : Number(rawRetryAfter);
      const delay = Number.isFinite(retryAfter) && retryAfter >= 0 && retryAfter<=60
        ? retryAfter*1000 : RATE_LIMIT_BACKOFF_MS*attempt;
      await sleepImpl(delay);
    }
    return null;
  } catch {
    console.error(`[adb-v3] fetchFidsAirport ${icao} transport/schema error (details redacted)`);
    return null;
  }
}

export function defaultWebhookUrl(): string {
  const secret = process.env.AERODATABOX_WEBHOOK_SECRET;
  let base = process.env.WEBHOOK_BASE_URL;
  if (!base) {
    const replitDomains = process.env.REPLIT_DOMAINS;
    base = replitDomains ? `https://${replitDomains.split(",")[0]}` : "https://travnr.com";
  }
  try {
    const u = new URL(base);
    if (!u.port) base = base.replace(/\/?$/, `:443`);
  } catch {
    // keep base as-is if unparseable
  }
  const path = `/api/v1/webhooks/aerodatabox${secret ? `/${encodeURIComponent(secret)}` : ""}`;
  return `${base}${path}`;
}

function normalizeSubscription(raw: any): WebhookSubscription | null {
  if (!raw || typeof raw !== "object") return null;
  return {
    id: raw.id,
    isActive: raw.isActive,
    billingType: raw.billingType,
    activateBeforeUtc: raw.activateBeforeUtc ?? null,
    expiresOnUtc: raw.expiresOnUtc ?? null,
    createdOnUtc: raw.createdOnUtc ?? null,
    subject: raw.subject ? { type: raw.subject.type, id: raw.subject.id ?? null } : undefined,
    subscriber: raw.subscriber ? { type: raw.subscriber.type, id: raw.subscriber.id ?? null } : undefined,
    notices: raw.notices ?? null,
  };
}

function normalizeBalance(raw: any): SubscriptionBalance | null {
  if (!raw || typeof raw !== "object") return null;
  const creditsRemaining = Number(raw.creditsRemaining);
  if (!Number.isFinite(creditsRemaining) || creditsRemaining < 0) return null;
  return {
    creditsRemaining,
    lastRefilledUtc: raw.lastRefilledUtc ?? null,
    lastDeductedUtc: raw.lastDeductedUtc ?? null,
  };
}
