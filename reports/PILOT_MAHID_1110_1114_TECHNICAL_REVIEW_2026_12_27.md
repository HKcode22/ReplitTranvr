# Pilot technical review — Mahid's five merged operational fixes and model inference

UTC 2026-12-27T11:30:44.405Z; Pacific Dec 27, 2026, 3:30:44 AM PST; inspected exact HEAD a1da344c1a1c03d7fdad114f5d880930cc1f79b0.

## What changed and why

| PR | Actual behavior | Review |
|---|---|---|
| [1110](https://github.com/HKcode22/ReplitTranvr/pull/1110) | Board rows omit queried airport; shared lookup, bounded destination lookup, retry empty sample | Correct root cause class; retries must stay within durable caps |
| [1111](https://github.com/HKcode22/ReplitTranvr/pull/1111) | AirportContract country.code normalization, v2 cache, unreadable board stop | Correct documented shape; unverified legacy remains distinct |
| [1112](https://github.com/HKcode22/ReplitTranvr/pull/1112) | Lowercase country codes normalized; sampler diagnostic counts and probe | Correct normalization; standalone paid probe uses in-memory ledger, NOT the supervisor's durable budget; do not run during active test without separately reconciled spend |
| [1113](https://github.com/HKcode22/ReplitTranvr/pull/1113) | Prefix-isolated backup listing and deployment hold on restore/audit refusal | Correct fail-closed direction; no automatic resume or new prefix to evade spending/history. Actual bucket and runtime unverified |
| [1114](https://github.com/HKcode22/ReplitTranvr/pull/1114) | Five predecessor-origin FAA inputs, 23 fixed parity-row defaults, preserve raw no-default predictions | Scientifically useful drift hypothesis, not accuracy or approval. Same policy name/weight hash hides input change; reporting now separates it |

## Beginner technical architecture

Historical BTS outcome labels plus cutoff-specific FAA/weather/network/aircraft input features feed Python LightGBM training. The saved V3 manifest has nine fitted binary heads (DOT, cancellation, Material60 at T24/T6/T2; T24 inherited V2). DOT is arrival 15+ or cancellation/diversion; Material60 is cancellation or departure 60+. Each prediction vector runs through learned tree splits, raw logistic transformation and saved isotonic calibration; not a hand-scored heuristic. The JavaScript feature encoder, tree reader, scorer, hash freeze and grade joins are the deployment/inference pipeline. Rules engine consumes research scores, applies human review thresholds and verifies entered options; no actual booking or GDS integration. T2/6/24 dimensions reported 159/163/118; see models/combined/v3/manifest.json and server/ml/combined/{combined-model,features,lightgbm-text}.mjs. V3.1 is policy around existing weights, not retraining. Plan fields remain unknown. Mahid's imputation now fills 23 missing numeric fields from saved parity fixtures before ML inference; actual finite values win. Pre-fill coverage remains separate. The exact preserved artifacts remain unchanged.

## Scientific findings and actual new code

Packaging scripts package_v2.sh and package_v3.sh both use October 2026 parity inputs, after final-model Sep calibration. They are NOT training medians; 360 fixture rows can repeat across heads. The PR reports simulation vs prior vs filled mean at T6 DOT .248/.780/.239, cancel .003/.368/.005, Material60 .097/.764/.089; Spearman rises .57→.92, .68→.83, .70→.96. These are same-fixture drift checks, not blind accuracy. Do not unquarantine FAA plans or certify predecessor FAA completeness: fetchAdvisories retrieves only today/yesterday UTC; earlier Tin minus24h can precede this coverage. Signature/receipt scope and actual schedule identity must be proven. No scoring or paid-run behavior changed by this audit. `--report` now partitions exact frozen input-policy records (legacy untagged, parity-row-median-v1, invalid), withholds aggregate calibration/Brier/review capacity across mixed policies, and calculates paired Brier for stored filled vs no-default probabilities with same admitted known label, separate per head/horizon. It validates default names/values and stored raw probabilities, preserves frozen denominator and no provider calls. Tests for mixed and invalid policies authored. Exact successor CI pending. Prior exact HEAD six workflows green (offline 52081632289, readiness 52081632270, sensitivity 52081632306, promotion 52081632255, team 52081632263, preview 52081632256). Runtime launch not verified.

## Actual completed source-outage research

Run [52051364243](https://github.com/HKcode22/ReplitTranvr/actions/runs/52051364243), both jobs SUCCESS, 8 fits, 104438 train per fit, 51878 development flights, 5215 review slots. Native reload parity workflow passed. Mean clean→outage-trained catch counts and Brier:

| Target / stress | catches | Brier |
|---|---:|---:|
| Cancellation available | 277→328 | .022033→.020725 |
| Cancellation origin missing | 149→171 | .026983→.022272 |
| Cancellation peers missing | 292→353 | .021093→.021891 |
| Cancellation all FAA missing | 161→184 | .023795→.025101 |
| Material60 available | 1342→1280 | .083875→.084402 |
| Material60 origin missing | 782→866 | .099724→.097727 |
| Material60 peers missing | 1329→1289 | .083656→.085198 |
| Material60 all FAA missing | 802→900 | .099100→.101062 |

Do not promote. Stress masking is simulated, exposed development not blind, 45-feature research candidates not V3.1 head-to-head. Cancellation robustness improves several ranking cases but not all probability calibration; Material60 mixed. Preserve artifacts and results. No new fit in this audit. Prioritize honest matched live outcome comparison, train-only missing-input treatment on official combined architecture and complete source supply; don't duplicate team model.

## Owner boundaries

Mahid owns actual Replit locks, deployment, rights and spend. Do not republish an active experiment solely for report changes; no automatic backup resume, no reset or fresh prefix without cross-run spend reconciliation, no standalone paid probe. Keep FAA plan quarantine. TravelPlex actual partner mailbox, GDS permission, live status and acceptance remain outstanding. User deadline Dec 28 23:59 PST; eight-day outcomes cannot be complete by then. LIVE_CUSTOMER_HOLD. No paid requests, customer records, email or deployment by this audit.
