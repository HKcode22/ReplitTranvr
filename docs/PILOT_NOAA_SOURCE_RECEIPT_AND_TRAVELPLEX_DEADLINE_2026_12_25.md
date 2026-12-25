# December 25 — source receipt verifier and customer handoff deadline

This change has two independent scopes.

**NOAA source custody:** `scripts/noaa_shadow_snapshot.py` now re-derives every source row's clock, eligibility proxy, station and SHA-256 metadata from its original bounded HTTP body during independent `--verify-only` readback. It rejects future/forged authorization flags, mismatched product/row denominators, product duplicates, altered observed clocks, tampered source field inventories, reversed original custody clocks and forged qualified predictions. The original writer and verifier share one pure row metadata function; original bytes remain immutable. CI `noaa-current-receipt.yml` on this change can acquire a *new actual public NOAA AWC* seven-station snapshot and upload its original manifest/bodies under the existing research-only artifact without a paid provider or airline/flight/customer records. Failure or zero rows remains an explicit HOLD, never fabricated source coverage. Source rights, airline identity and real operational prediction-time admission are **not** proven by this readback.

**Prospective journal:** the local NOAA join now uses the same bound audit timestamp as the direct journal auditor, excluding future-dated captures from unique historical manual schedule denominators and reporting the exclusion; structurally invalid (non-future) journal records still cause HOLD. A future-only journal cannot inflate pilot coverage.

**TravelPlex:** `scripts/pilot-travelplex-delivery-package.mjs` now uses the authorized Monday Dec 28, 2026 11:59 PM PST / Dec 29 07:59 UTC deadline. It emits schema v2 and internally labeled filenames, retaining `LIVE_CUSTOMER_HOLD`, zero fictitious customer deliverables, no fake partner acceptance, no automatic alerts/bookings, no real traveler data. Earlier Friday deadline remains historical, not current.

No model retraining, paid requests, promotion or protected outcome access performed in this change. Current customer-ready status remains **false** until real rights, original live airline/schedule/aircraft, outcome and partner acceptance evidence exists.
