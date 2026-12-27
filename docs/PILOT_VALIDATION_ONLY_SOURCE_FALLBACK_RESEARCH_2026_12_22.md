# Validation-only source-compatible fallback: actual previously fitted FAA/TAF models (December 22, 2026)

## Scientific question and implementation

When one historical archived input family becomes unavailable, can one of the **already fitted** STATIC/FAA_ONLY/TAF_ONLY candidates score more usefully than feeding NULL source fields to a previously fitted joint champion? This is a **research diagnostic**, not an approved TravelPlex routing policy.

Implementation: [source fallback selector](../scripts/pilot_weekly_source_outage.py) and [64 fitted challenger sweep](../scripts/pilot_weekly_challenger_sweep.py). For each of two targets (cancellation, material60) and T−2/T−6 horizons, the frozen original full-source champion is selected on **April 5 validation raw Brier only**. For each blackout, select the minimum April 5 validation Brier among:
- FAA unavailable: STATIC or TAF_ONLY.
- TAF unavailable: STATIC or FAA_ONLY.
- Both unavailable: STATIC.

Algorithms tie-break by fixed literal algorithm name then feature group; no April 6–7 outcomes are read to select. Candidate weights and transformations are unchanged. The already proven source-excluded input-matrix invariance must hold or the diagnostic fails. Each selected alternative and masked champion is compared on **identical April 6–7 scheduled flights and identical all-scheduled daily top-10% review slots**; the aggregate prints raw Brier and actual known caught/false/unknown review counts. Do not rank by an already-exposed test outcome. No source-specific fallback has proven better in all cases.

## December 22: exact-code original public-source validation — SUCCESS

**The new integrated fallback pipeline has now completed its actual original-source GitHub Actions job:** [source workflow #51066685554](https://github.com/HKcode22/ReplitTranvr/actions/runs/51066685554) **SUCCESS**, job **157676492645**, code HEAD `a2fac81da41a71e8553fec8d632291c6e356b51c`. Artifact **#17551486406** `travnr-pilot-entire-seven-day-aviation-three-way-source-quality` was **downloaded and inspected**, and the actual output `algorithm-ablation-64-candidates.json` has verified SHA-256 `b318601e97a1dbacc90306f52334e56e789b13a8144fcc252a9c928a4509ac78`. The accompanying [exact-code offline workflow #51066685429](https://github.com/HKcode22/ReplitTranvr/actions/runs/51066685429) succeeded with **495 Node tests, zero failures**, original teammate/314 checkpoint preservation and strict latest progress index checks.

The reproducible original-source pipeline acquired April 2026 official BTS original with original SHA `71b1ac148bb7a344161b5eeb846aa662fae8d986b37025f8d8d92383b8c13ee7`, archived IEM TAF and existing teammate FAA, built 14,764 original schedule rows (59,056 **not independent** four-horizon feature records), fitted **64 actual model variations** from 8,325 train flights each head/horizon (measured sum of pure model-fit durations **11.6969 seconds** across the 64 short CPU fits, excluding data download, joins, feature transformations and evaluation), chose models on 2,173 April5 validation flights, and evaluated 4,266 previously-exposed Apr6–7 flights. New output contains all **12** source-family availability fallback comparisons (3 outages × 2 outcomes × 2 horizons), same **428** all-scheduled daily 10% advisor reviews and validation-only choices; every record refuses commercial readiness and claims **no predeparture receiver proof**.

The new exact-code source-backed results independently **match the prior original-artifact replay** table below (no unexplained source drift): raw Brier **5/12 better, 7/12 worse**; known disruptions caught **3/12 better, 7/12 worse, 2 unchanged**. Crucial T−2 material60 both absent still **21 vs 40** captures and .059420 vs .058940 Brier (worse); T−6 material60 both absent **21 vs 18** and .059420 vs .065697 (historically favorable). The failure modes are scientifically important: **do not automatically enable any fallback**, and never call this retrospective proxy study live T−2/T−6 airline/FAA/TAF receipt qualification or TravelPlex-ready. All peer original weights untouched; customer permission and future source-clock evidence remain missing.

## Independently recalculated from the actual previously verified original CI artifact

**Evidence source:** Original source workflow [#51058629685](https://github.com/HKcode22/ReplitTranvr/actions/runs/51058629685) SUCCESS, artifact `17548425330`, original aggregate-only `algorithm-ablation-64-candidates.json` SHA-256 `dac46d453072354cd7d63c568455469a9088c4072a777283c922f5d5df17c415`. I downloaded the artifact ZIP, checked the original JSON byte hash, independently replayed the just-implemented **validation-only source-compatible router** on all 64 authentic fitted model summary entries, and ran three source-free selection tests. This is **genuine original-source historical descriptive evidence**; the new source workflow #51066685554 may still be running and is not represented here as complete.

Each test comparison uses the same **4,266 previously exposed April 6–7 BTS flights and 428 fixed all-scheduled top-decile advisor review slots**. The fallback candidate is chosen using **April 5 validation raw Brier only**. Its test Brier is compared to the original validation champion's **postfit same-model source-NULL blackout** score; the table deliberately includes every adverse finding.

| Horizon | Outcome | Unavailable source | Val-selected compatible fallback | Fallback Brier | Masked champion Brier | Known catches fallback / masked | Known false reviews fallback / masked |
|---|---|---|---|---:|---:|---:|---:|
| T−2 | Cancel | FAA | ExtraTrees STATIC | .012651 | .012180 | 4 / 5 | 424 / 423 |
| T−2 | Cancel | TAF | LightGBM FAA_ONLY | .012091 | .012359 | 2 / 5 | 426 / 423 |
| T−2 | Cancel | BOTH | ExtraTrees STATIC | .012651 | .012359 | 4 / 5 | 424 / 423 |
| T−2 | Material60 | FAA | LightGBM STATIC | .059420 | .059036 | 21 / 41 | 407 / 387 |
| T−2 | Material60 | TAF | ExtraTrees FAA_ONLY | .059557 | .058940 | 37 / 40 | 391 / 388 |
| T−2 | Material60 | BOTH | LightGBM STATIC | .059420 | .058940 | 21 / 40 | 407 / 388 |
| T−6 | Cancel | FAA | ExtraTrees STATIC | .012651 | .012109 | 4 / 0 | 424 / 428 |
| T−6 | Cancel | TAF | LightGBM FAA_ONLY | .012140 | .012417 | 0 / 0 | 428 / 428 |
| T−6 | Cancel | BOTH | ExtraTrees STATIC | .012651 | .012417 | 4 / 0 | 424 / 428 |
| T−6 | Material60 | FAA | LightGBM STATIC | .059420 | .061106 | 21 / 21 | 407 / 407 |
| T−6 | Material60 | TAF | LightGBM FAA_ONLY | .063048 | .065697 | 17 / 18 | 411 / 410 |
| T−6 | Material60 | BOTH | LightGBM STATIC | .059420 | .065697 | 21 / 18 | 407 / 410 |

**Counted negative/mixed outcome:** Lower raw Brier on **5 of 12** source-outage/horizon/target comparisons, higher on **7 of 12**. Caught more known events on **3 of 12**, fewer on **7 of 12**, unchanged on **2**. The dangerous tradeoff is T−2 material60 with both sources unavailable: STATIC catches **21 vs 40** for the NULL-masked joint model at the same capacity, **19 fewer** events and a worse Brier; at T−6 material60, STATIC catches **21 vs 18** with Brier .059420 vs .065697 (a historically favorable but exposed evaluation). A lower Brier can also hide worse advisor event capture: at T−2 cancellation, removing TAF and routing to FAA_ONLY has smaller Brier but catches only **2 vs 5** cancellations. These findings **do not justify deploying the fallback** and are not an independently held-out or genuine prediction-time comparison.

No original FAA receiver/durable proof, original airline schedule issue clock, eligible true aircraft assignment, lawful source rights, TravelPlex approval, customer data or live waivers were validated. This report does not promote any model. Compare the exact new-head source CI/artifact separately before calling the integrated pipeline successful.

## Exact evidence and boundaries

The pre-existing source-backed CI #51058629685 successfully fitted 64 historical candidates using original 14,764 April 1–7 BTS scheduled rows plus archived FAA and IEM TAF proxies; training 8,325 April 1–4 known rows, April 5 validation 2,173, April 6–7 development 4,266. The original postfit TAF outage worsened Brier for 29/32 TAF-using models, but that does **not** establish that this new fallback improves performance.

**This batch's source-backed fallback CI: PENDING until an exact-head run actually passes.** It adds no paid data, no new model training protocol, no original airline schedule issue/receipt evidence, no live FAA/TAF receiver/durable clocks, no real customer data or authorization. Result comparisons are already-exposed retrospective diagnostics, not fresh independent tests; source identity and rights qualification are absent. A future live source-aware scorer must check original source receipt/durable/cutoff/retention/rights, represent unknown without a false clear state, abstain when unqualified, and pass later untouched chronological validation. Merely producing this research fallback table does **not** satisfy those conditions.
