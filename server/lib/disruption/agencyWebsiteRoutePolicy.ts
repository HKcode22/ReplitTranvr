/**
 * Network allowlist for the agency pages mounted on the callback-only
 * production server. Keep this explicit: registerRoutes() also registers
 * unrelated application APIs, but the callback server must not expose them.
 */
const AGENCY_STATIC_PAGES = new Set([
  "/agency/auth",
  "/agency/dashboard",
]);

const AGENCY_API_GET = new Set([
  "/api/auth/user",
  "/api/csrf-token",
  "/api/agency/auth/me",
  "/api/agency/flights",
  "/api/agency/flights/export",
  "/api/agency/health-report/latest",
]);

const AGENCY_API_POST = new Set([
  "/api/agency/auth/register",
  "/api/agency/auth/login",
  "/api/agency/auth/logout",
  "/api/agency/flights",
  "/api/agency/flights/search",
  "/api/agency/health-report",
]);

const AGENCY_FLIGHT_ID = /^\/api\/agency\/flights\/[1-9]\d*$/;
const AGENCY_FLIGHT_ACTION =
  /^\/api\/agency\/flights\/[1-9]\d*\/(?:rescore|simulate|reset-alert)$/;
const AGENCY_DETAIL_PAGE = /^\/agency\/flights\/[1-9]\d*$/;

export function isAgencyWebsiteRequestAllowed(
  method: string,
  path: string,
): boolean {
  const verb = method.toUpperCase();
  if (verb === "GET") {
    return (
      path === "/" ||
      AGENCY_STATIC_PAGES.has(path) ||
      AGENCY_DETAIL_PAGE.test(path) ||
      AGENCY_API_GET.has(path) ||
      AGENCY_FLIGHT_ID.test(path) ||
      path.startsWith("/assets/") ||
      path === "/favicon.ico" ||
      path === "/robots.txt"
    );
  }

  if (verb === "POST") {
    return (
      AGENCY_API_POST.has(path) ||
      AGENCY_FLIGHT_ACTION.test(path)
    );
  }

  if (verb === "DELETE") {
    return AGENCY_FLIGHT_ID.test(path);
  }

  return false;
}
