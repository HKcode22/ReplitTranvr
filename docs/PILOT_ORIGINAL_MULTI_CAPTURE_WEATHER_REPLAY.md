# Original flight and multiple NOAA captures — fixed cutoff replay

This is a read-only audit for actual owner-retained lawful original airline/provider schedule receipts and separate actual NOAA snapshots, not a flight score or fabricated demo. Existing [single-capture audit](../scripts/audit-flight-weather-cutoffs.mjs) remains compatible. The new inventory path supports up to 32 unique retained flight receipts and up to eight NOAA manifest/originals-directory pairs, all in one exact station scope. Each original NOAA body, row hash and clock is reverified, and each flight receipt is read independently once. For each fixed reference T−6/T−2 departure cutoff, latest then-available schedule must remain unique and unchanged. Select each product separately among verified original receipts durable by cutoff, latest request-start (ties or overlapping requests HOLD); later originals never repair an earlier horizon. If the supplied inventory contains an empty/unavailable product attempt without original durable clock, conservatively hold that product at every cutoff rather than silently fall back; other product and schedule denominator remain available. No complete attempt census or provider authenticity claim. Separate selected SHA, durable time, station selection, origin/destination counts and TAF bounded segment statuses, never a fabricated combined original manifest.

## Owner-side readback (only when real original receipts actually exist)

Run on the canonical pilot branch from the repository root. Set local variables to existing lawful original evidence, not guessed flights. The airline collection itself remains assigned to teammates; this command makes no provider call.

```bash
node scripts/audit-flight-weather-cutoffs.mjs \
  "$RECEIPT_IDS" "$FLIGHT" "$SERVICE_DATE" "$ORIGIN" "$DEST" \
  "$NOAA_FIRST_MANIFEST" "$NOAA_FIRST_ORIGINALS" \
  "$NOAA_SECOND_MANIFEST" "$NOAA_SECOND_ORIGINALS"
```

RECEIPT_IDS is a comma-separated list beginning with the earliest fixed original schedule receipt. More verified manifest/directory pairs may be appended (eight total). LIVE_DATA_DIR may point at the existing local private live store; no secret or DB required. Do not create placeholder evidence or use passenger/booking identifiers. Output is research-only; even a successful result does not establish qualified inference, schedule issue/airline authentication, source rights, live customer access or prospective outcomes. If no actual airline originals exist, the P0 source dependency remains open; do not run a fictional example. Native fixtures are regression only.
