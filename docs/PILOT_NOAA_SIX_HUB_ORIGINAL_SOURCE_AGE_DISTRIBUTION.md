# Independently source-backed NOAA six-hub observation and forecast issuance ages

**Original real source:** [six-hub public NOAA run #51281487249](https://github.com/HKcode22/ReplitTranvr/actions/runs/51281487249), source original code `c28f541f218f3ceb568637b775f488b6685c4589`, artifact #17641021337 containing `original-six-hub-coverage.json`, independently downloaded original JSON SHA256 `f2558ef4766b1841498fccb78773306077aec90afacfcf12fc21e6d96bde5416`. The actual six-hub NOAA sample acquired **24 public original METARs and six TAFs** in two HTTP200 requests for KATL,KORD,KDFW,KLAX,KDEN,KJFK on December 23, 2026 07:59 UTC. The later analysis uses those **already stored original bytes**; it makes **zero new provider queries**.

## Actual original NOAA issue/observation age at the matching family's HTTP receipt

| Station | Observed METAR category | METAR age at METAR HTTP receipt | TAF issue age at TAF HTTP receipt | Explicit TAF target validity |
|---|---|---:|---:|---|
| KATL | LIFR | 7.59 minutes | 22.61 minutes | Both receiver+2h and receiver+6h |
| KORD | IFR | 8.59 minutes | 47.61 minutes | Both |
| KDFW | VFR | 6.59 minutes | 159.61 minutes | Both |
| KLAX | VFR | 6.59 minutes | 159.61 minutes | Both |
| KDEN | VFR | 6.59 minutes | 61.61 minutes | Both |
| KJFK | VFR | 8.59 minutes | 137.61 minutes | Both |

- All six METAR original observations were **no more than 10 minutes old at their own HTTP response receipt**.
- Only **2/6 TAF issuance clocks were within 60 minutes** of the TAF HTTP response, **3/6 within 120 minutes**, **6/6 within 180 minutes**. This is a **descriptive one-instant distribution**; a TAF more than 60 minutes old can still be legitimate and valid and should not be automatically rejected as stale without provider-specific product semantics.
- The original decoder's 12-hour issued-at maximum still applied. These ages do **not** establish NOAA publication latency, commercial license, original receiver timing on a flight's T−2/T−6 window, real source publication/durability or weather predictive gain.

## Actual code and complete evidence checks

New independent `scripts/pilot_awc_original_source_age_audit.py` reads **only the original source aggregate**, requires the exact original JSON SHA, six named station grain and all original no-paid/no-customer/no-flight claims, validates METAR/TAF original HTTP receipts and source event clocks independently and computes age. Six adversarial Python tests refuse future event clocks, malformed/duplicate source request order, partial station lists, fake source completeness, fabricated rights/customer promotion and stale/future weather times.

[Source-backed GitHub workflow](../.github/workflows/pilot-awc-original-six-hub-source-age-audit.yml) downloads the already-acquired original source artifact and publishes a **new anonymous aggregate source age audit**, not a training model, passenger itinerary, or new source fetch. **New CI pending** on this commit; confirm source artifact and full CI pass before claiming independent verification.

**Next actionable science:** collect and store lawful original source issue/receipt/durable evidence over *multiple* times and exact airline-schedule identities, then compare source feature coverage and candidate models on independently unexposed cohorts. A single perfect six-hub snapshot is not a longitudinal availability or future accuracy metric. All original collaborator weights remain intact and `customerReady=false`.
