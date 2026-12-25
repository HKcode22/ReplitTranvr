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

## Explicit four-horizon replay (December 25)

Add `--all-horizons` immediately after the script path and before the receipt inventory to evaluate T24, T6, T120 (existing T_MINUS_2) and T90 from the same fixed reference departure clock. This is supported for single original, schedule version inventory and multi-weather inventory. The default output remains two horizons for existing consumers. T24 holds if no original schedule was durable by its cutoff; T90 cannot use originals arriving after its cutoff or move the reference departure following a revision. Future cutoffs remain unevaluated. This adds research evidence replay, not a historical fit, provider acquisition, genuine issued prediction or qualified model feature. No actual owner originals were supplied in this engineering batch.

## Overlapping retained flight requests

Original flight readback exposes the verified request-start clock separately from the original durable clock. At each fixed cutoff, only already durable originals enter selection. Tied latest durable clocks or a latest durable receipt whose request began before any other available receipt finished durable readback produce a HOLD; do not infer provider version order from completion order. A later non-overlapping durable receipt can resolve earlier ambiguity at its own cutoff without rewriting previous horizons. This is a conservative local custody ordering test, not independent airline version authentication. Failed/unretained flight attempts and full inventory completeness remain unverified.
