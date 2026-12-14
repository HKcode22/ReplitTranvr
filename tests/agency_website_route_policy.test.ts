import { describe, expect, it } from "vitest";
import { isAgencyWebsiteRequestAllowed } from "../server/lib/disruption/agencyWebsiteRoutePolicy";

describe("callback-only agency website request allowlist", () => {
  it("admits only the agency pages and required authenticated APIs", () => {
    for (const [method, path] of [
      ["GET", "/agency/auth"],
      ["GET", "/agency/dashboard"],
      ["GET", "/agency/flights/12"],
      ["GET", "/assets/index-a1b2.js"],
      ["GET", "/api/csrf-token"],
      ["GET", "/api/auth/user"],
      ["GET", "/api/agency/auth/me"],
      ["GET", "/api/agency/flights"],
      ["GET", "/api/agency/flights/12"],
      ["POST", "/api/agency/auth/login"],
      ["POST", "/api/agency/auth/register"],
      ["POST", "/api/agency/flights"],
      ["POST", "/api/agency/flights/search"],
      ["DELETE", "/api/agency/flights/12"],
    ]) {
      expect(isAgencyWebsiteRequestAllowed(method, path), `${method} ${path}`).toBe(true);
    }
  });

  it("keeps non-agency application and unreviewed callback paths closed", () => {
    for (const [method, path] of [
      ["GET", "/api/agency/flights/12/resolve"],
      ["POST", "/api/agency/flights/12/resolve"],
      ["GET", "/api/users"],
      ["POST", "/api/stripe/confirm-booking"],
      ["POST", "/api/v1/webhooks/aerodatabox/x/prepaid/y"],
      ["POST", "/agency/dashboard"],
      ["PUT", "/api/agency/flights/12"],
      ["GET", "/unreviewed-page"],
    ]) {
      expect(isAgencyWebsiteRequestAllowed(method, path), `${method} ${path}`).toBe(false);
    }
  });
});
