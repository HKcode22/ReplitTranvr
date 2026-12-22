# Validation-only source-compatible fallback: actual previously fitted FAA/TAF models (December 22, 2026)

## Scientific question and implementation

When one historical archived input family becomes unavailable, can one of the **already fitted** STATIC/FAA_ONLY/TAF_ONLY candidates score more usefully than feeding NULL source fields to a previously fitted joint champion? This is a **research diagnostic**, not an approved TravelPlex routing policy.

Implementation: [source fallback selector](../scripts/pilot_weekly_source_outage.py) and [64 fitted challenger sweep](../scripts/pilot_weekly_challenger_sweep.py). For each of two targets (cancellation, material60) and T−2/T−6 horizons, the frozen original full-source champion is selected on **April 5 validation raw Brier only**. For each blackout, select the minimum April 5 validation Brier among:
- FAA unavailable: STATIC or TAF_ONLY.
- TAF unavailable: STATIC or FAA_ONLY.
- Both unavailable: STATIC.

Algorithms tie-break by fixed literal algorithm name then feature group; no April 6–7 outcomes are read to select. Candidate weights and transformations are unchanged. The already proven source-excluded input-matrix invariance must hold or the diagnostic fails. Each selected alternative and masked champion is compared on **identical April 6–7 scheduled flights and identical all-scheduled daily top-10% review slots**; the aggregate prints raw Brier and actual known caught/false/unknown review counts. Do not rank by an already-exposed test outcome. No source-specific fallback has proven better in all cases.

## Exact evidence and boundaries

The pre-existing source-backed CI #51058629685 successfully fitted 64 historical candidates using original 14,764 April 1–7 BTS scheduled rows plus archived FAA and IEM TAF proxies; training 8,325 April 1–4 known rows, April 5 validation 2,173, April 6–7 development 4,266. The original postfit TAF outage worsened Brier for 29/32 TAF-using models, but that does **not** establish that this new fallback improves performance.

**This batch's source-backed fallback CI: PENDING until an exact-head run actually passes.** It adds no paid data, no new model training protocol, no original airline schedule issue/receipt evidence, no live FAA/TAF receiver/durable clocks, no real customer data or authorization. Result comparisons are already-exposed retrospective diagnostics, not fresh independent tests; source identity and rights qualification are absent. A future live source-aware scorer must check original source receipt/durable/cutoff/retention/rights, represent unknown without a false clear state, abstain when unqualified, and pass later untouched chronological validation. Merely producing this research fallback table does **not** satisfy those conditions.
