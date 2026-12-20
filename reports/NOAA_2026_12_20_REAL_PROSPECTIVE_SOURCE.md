# NOAA actual as-of source originals — pilot-only restricted weather feasibility

**Verified against actual downloaded artifact and exact source-job output (December 20, 2026 UTC).**

## Actual original source and CI proof

- [Source + fictional six-hour shadow join CI **50580784474 PASS**](https://github.com/HKcode22/ReplitTranvr/actions/runs/50580784474), job **156073255867**, exact triggering SHA `2be64abb5c488c7297d9d41de0aa68ee2dd903d8`.
- [Standalone pilot Node/governance CI **50580784466 PASS**](https://github.com/HKcode22/ReplitTranvr/actions/runs/50580784466), same exact SHA.
- [14-day original bytes + research manifest artifact **17347766141**](https://github.com/HKcode22/ReplitTranvr/actions/runs/50580784474/artifacts/17347766141). Archive was actually downloaded and inspected; it contains exactly three files: `prospective-originals.json`, `originals/taf.json`, `originals/metar.json`.
- Public original TAF HTTP response: **2 rows** (KBOS, KSTL), **2 bounded issue/validity clock candidates**, SHA256 `ba6d4dd52fe66e9650da89bdeec85a50fa862766b04e65577b34ad43d3c6c08b`, **2,871 bytes**.
- Public original METAR HTTP response: **2 rows** (KBOS, KSTL), **2 observation+upstream-receipt clock candidates**, SHA256 `104e7884b9e1e64d4cc7854c9b73edb023a3aa0868f2832356790c42c316e801`, **977 bytes**.
- Both original-body SHA-256 hashes were recomputed directly over the bytes in the downloaded ZIP and **exactly matched the independently written manifest fields**. Both product rows also passed the source runner's fsynced original/readback verification.

## Genuine UTC clocks in fetched products

| Product | Airport | Source issued / observed | AWC receipt | Declared whole-product valid window |
|---|---|---|---|---|
| TAF | KBOS | Issued 2026-12-19 23:20 UTC | HTTP fetch 2026-12-20 04:27 UTC | 2026-12-20 00:00–2026-12-21 06:00 UTC |
| TAF | KSTL | Issued 2026-12-20 03:04 UTC | HTTP fetch 2026-12-20 04:27 UTC | 2026-12-20 03:00–2026-12-21 06:00 UTC |
| METAR | KBOS | Observed 2026-12-20 03:54 UTC | Upstream receipt 03:58:30.921 UTC | Not a forecast |
| METAR | KSTL | Observed 2026-12-20 03:51 UTC | Upstream receipt 03:58:24.102 UTC | Not a forecast |

TAF original product fetch: **04:27:05.025–04:27:05.303 UTC**, raw persisted/hash read back **04:27:05.448 UTC**. METAR original fetch: **04:27:05.304–04:27:05.447 UTC**, persisted/hash read back **04:27:05.457 UTC**.

These are **observed HTTP and source-declared clocks**, not signed NOAA publication-receipt statements for an exact flight. The previous parser wrongly treated AWC METAR Unix-second `obsTime` as absent; the corrected bounded epoch conversion was verified in this completed run.

## Actual one-time end-to-end research smoke

The same CI built one explicitly **fictional** `ZZ9999` STL→BOS schedule six hours in the future using the GitHub runner's current clock, then checked the already-acquired public NOAA originals. It returned:

`REAL_NOAA_SYNTHETIC_SCHEDULE_SOURCE_ONLY {"status":"RESEARCH_SOURCE_TIME_CANDIDATES_NOT_MODEL_FEATURES","station":"KSTL","taf":1,"metar":1,"noModel":true,"sourceOnly":true}`

These are **whole-TAF-product validity** and **recent-METAR-observation clock** candidates. The TAF segment forecast itself has not been decoded into accurate weather features. Even this new real source proof does not verify a versioned airline-issued schedule, exact operating flight identity, supplier license for commercial downstream use, independent weather payload signature, authorized traveler consent, future service outcome, or prediction-time model performance.

## Final status of this scoped engineering

**Verified:** Existing public NOAA provider connected to actual original-byte custody and UTC timestamps; two true TAF plus two true METAR originals; body SHA readback; clock-candidate eligibility; existing one-shot CI; research-only synthetic six-hour schedule join; no paid calls, new scheduler, database or model deployment.

**NOT verified:** Any live customer alert, improvement in historical BTS-trained model accuracy, whole segment-level TAF forecast features, independent real-flight source/schedule receipt, customer source licensing/partner permissions, production T-minus outcome collection, future scientific yield, and airline/booking decision authority.

**Decision:** Continue this existing single bounded source path alongside historical model research. Do not spend effort on more March leakage-prone model tuning or create a different weather provider; the next real acceptance dependency is permissioned true operating-flight schedules and independently issued status/outcome receipts. No customer model promotion.
