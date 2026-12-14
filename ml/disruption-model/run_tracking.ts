/**
 * Runs flight tracking on its own, without the web app.
 *
 * Replit's "Start application" workflow (and the published app) runs the
 * callback-only server, server/phase2gCallbackOnly.ts, which never loads
 * server/index.ts, its routes or the tracker. server/index.ts also refuses to
 * start in callback-only mode. So TRAVNR_TRACKING=on does nothing there. This
 * runs just the tracker beside it: no web server, no port, no boot
 * migrations, no emails, and the callback server is left alone.
 *
 *   TRAVNR_TRACKING=on npx tsx ml/disruption-model/run_tracking.ts --once   one check now, then exits
 *   TRAVNR_TRACKING=on npx tsx ml/disruption-model/run_tracking.ts          keeps going every 5 minutes
 *
 * It scores flights already in monitored_flights (active, leaving between
 * yesterday and two days from now). It stops when this shell or the
 * workspace stops.
 */
import { aerodataboxUsageToday } from "../../server/lib/disruption/aerodataboxLimiter";
import {
  missingTrackingAccess,
  runTrackingOnce,
  startFlightTracking,
  trackingEnabled,
} from "../../server/lib/disruption/tracker";

async function main() {
  if (!trackingEnabled()) {
    console.log("Tracking is off. Start it with TRAVNR_TRACKING=on in front of the command.");
    process.exit(1);
  }
  if (!process.env.AERODATABOX_API_KEY) {
    console.log("AERODATABOX_API_KEY isn't set in this shell, so scores would use no live data. Stopping.");
    process.exit(1);
  }
  const missing = await missingTrackingAccess();
  if (missing.length) {
    console.log(`The database login can't use: ${missing.join(", ")}`);
    console.log("Run: npx tsx ml/disruption-model/grant_tracking_access.ts --apply");
    process.exit(1);
  }
  if (process.argv.includes("--once")) {
    const acquired = await runTrackingOnce();
    if (!acquired) {
      console.log("Tracking cycle skipped: disabled or another process owns the scheduler lock.");
      process.exit(0);
    }
    const u = aerodataboxUsageToday();
    console.log(`Done: ${u.calls} AeroDataBox calls, ${u.units} units this run.`);
    process.exit(0);
  }
  const started = await startFlightTracking();
  if (!started) {
    console.log("Tracking scheduler not started: disabled or another process owns the scheduler lock.");
    process.exit(0);
  }
}

main().catch((err) => {
  console.error("Tracking failed:", err?.message || err);
  process.exit(1);
});
