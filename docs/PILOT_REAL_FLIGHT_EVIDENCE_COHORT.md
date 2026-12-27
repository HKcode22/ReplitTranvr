# Real flight evidence cohort — source commissioning bridge

**Do not confuse a software fixture with the trained models.** BTS historical flights, FAA archived notices, NOAA weather, actual historical ML fits, and combined V2 saved model bytes are real. The dry-run substitutes fake sources only to exercise code without network or paid units. Native exact parent 861/861 passed. The next task is a genuine prospective flight cohort, not another fictional demo.

## What was added

`scripts/audit-enrolled-flight-weather-cohort.mjs` wraps the existing byte-level original airline receipt and NOAA inventory audit with a fixed enrollment denominator. A private plan contains schema travnr-pilot-enrolled-public-flight-cohort-v1, plannedAtUtc (canonical UTC milliseconds), and flights[] each with exactly flight (public operating designator), date (local departure date), origin, dest, referenceDepartureUtc (canonical UTC milliseconds), receiptIds (initially empty). No PNR, passengers, tickets or fake generated flights. Plan time is operator-reported, not independently attested. Preserve plan fingerprint before acquiring outcomes, retain dated inventory versions; adding receipt IDs leaves plan fingerprint stable. No fixture or manual entry is promoted as genuine independent source evidence. The command uses existing local original receipts, not an API. Read all four fixed cutoffs, including missed evidence, late enrollment, version conflicts and weather coverage; source readiness does not equal actual model prediction.

## Owner action only when actual permitted originals exist

Use the current [owner dry-run guide](PILOT_LIVE_TEST_OWNER_GUIDE.md) for a safe smoke test. Mahid/Almurtada should supply a genuine public future flight from an authorized source and confirm provider rights, original retention and budget, not a traveler record. Existing bounded `scripts/capture-single-flight-original.mjs` is the later approved two-unit first capture, not a request to enable flags now. Readback `scripts/audit-single-flight-original.mjs RECEIPT_ID FLIGHT LOCAL_DATE ORIGIN DEST` performs no calls. Use actual receipt ID and schedule, not placeholders as data. Once a private plan (mode 600) and actual NOAA original bundle exist, run:

```bash
node scripts/audit-enrolled-flight-weather-cohort.mjs "$PLAN_JSON" "$NOAA_MANIFEST" "$NOAA_ORIGINALS_DIR"
```

One to eight weather bundles supported. No real cohort or labels supplied in this batch; no claim that the audit has evaluated actual flights. Existing public NOAA source artifact 17845238672 contains original station evidence, not flights. No need to buy another provider or use Replit Secrets. Existing single-flight capture requires reviewed rights, local lease, cap and authorized credential custodian. No paid or email activation here. Real customer product requires additional model parity, source clocks, host/security, independent labels and partner consent.

## Historical model readback

Separate workflow verifies original T24 FAA results ZIP 17878403515 by exact SHA-256 and extracts fixed 9 vs 33 feature ensembles, Brier, AUC, AP, ECE, paired-day interval and all-scheduled 10% advisor captures for both targets. No new fits or hidden outcome access; don't promote based on exposed development. Prior 154 full historical fits and four calibrators unchanged.
