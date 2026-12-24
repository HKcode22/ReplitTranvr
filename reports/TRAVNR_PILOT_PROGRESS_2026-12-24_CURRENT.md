# Travnr pilot — exact owner progress snapshot

**Generated:** 2026-12-24T04:45:55.060Z  
**Repository:** `HKcode22/ReplitTranvr`  
**Branch:** `pilot`  
**Exact Git HEAD:** `eb133cdd4c038ee5f24cc334937471c81b63549f`  
**Working tree at generation:** has uncommitted changes

## Bottom line

The software/demo track is **VERIFIED for its stated scope**. The project is **not customer-ready**: `customerReady=false`, delivery status is `VERIFIED_SYNTHETIC_DEMO_ONLY`, and live customer use remains on hold. The remaining blockers are flight-time source custody, lawful/approved access and privacy, independent prospective outcomes, and TravelPlex human acceptance.

This report separates model/repository work from customer gates. A green test or a historical score is not a live prediction, source-rights proof or partner approval.

## Exact-head CI evidence

| Run | Result | Stage | What it proves |
|---|---|---|---|
| [51511477086](https://github.com/HKcode22/ReplitTranvr/actions/runs/51511477086) | SUCCESS | current_pushed_head_offline_regression | Pushed exact-head offline syntax, model/demo regression and checkpoint/TIERS gates completed successfully |
| [51511477082](https://github.com/HKcode22/ReplitTranvr/actions/runs/51511477082) | SUCCESS | current_pushed_head_registered_synthetic_preview | Pushed exact-head registered historical-model HTTP and fictional TravelPlex advisor preview completed successfully |
| [51511477064](https://github.com/HKcode22/ReplitTranvr/actions/runs/51511477064) | SUCCESS | current_pushed_head_immutable_ml_evidence_trace | Pushed exact-head ML evidence catalog links and pinned historical run conclusions rechecked successfully |

Catalog verified through: `2026-12-24T04:44:36Z`. Exact-head successes: **3**; exact-head failures: **0**.

## Model inventory — what actually exists

The repository preserves **3 combined generations**, **31 manifest head references**, **163 distinct v2/v3 feature names**, and the registered research/candidate entries below. These are saved research assets, not a production release.

| Bundle | Tracked files | Head references | Unique model files |
|---|---:|---:|---:|
| v1 | 29 | 13 | 13 |
| v2 | 21 | 9 | 9 |
| v3 | 21 | 9 | 9 |

| Bundle | Horizon | Target | Learner | Features in saved metadata | Training reference |
|---|---:|---|---|---:|---|
| v1 | 2h | dot | lgbm | 68 | c2 |
| v1 | 2h | cancel | lgbm | 68 | c2 |
| v1 | 2h | material | lgbm | 68 | c2 |
| v1 | 6h | dot | lgbm | 69 | c6 |
| v1 | 6h | cancel | lgbm | 69 | c6 |
| v1 | 6h | material | lgbm | 69 | c6 |
| v1 | 24h | dot | hgb | 44 | c24_murtada |
| v1 | 24h | dot | lgbm | 55 | c24_hol |
| v1 | 24h | dot | lgbm | 54 | c24_nohol |
| v1 | 24h | cancel | lgbm | 55 | c24_hol |
| v1 | 24h | cancel | lgbm | 54 | c24_nohol |
| v1 | 24h | material | lgbm | 55 | c24_hol |
| v1 | 24h | material | lgbm | 54 | c24_nohol |
| v2 | 2h | dot | lgbm | 144 | c2v2 |
| v2 | 2h | cancel | lgbm | 144 | c2v2 |
| v2 | 2h | material | lgbm | 144 | c2v2 |
| v2 | 6h | dot | lgbm | 148 | c6v2 |
| v2 | 6h | cancel | lgbm | 148 | c6v2 |
| v2 | 6h | material | lgbm | 148 | c6v2 |
| v2 | 24h | dot | lgbm | 118 | c24v2 |
| v2 | 24h | cancel | lgbm | 118 | c24v2 |
| v2 | 24h | material | lgbm | 118 | c24v2 |
| v3 | 2h | dot | lgbm | 159 | c2v3 |
| v3 | 2h | cancel | lgbm | 159 | c2v3 |
| v3 | 2h | material | lgbm | 159 | c2v3 |
| v3 | 6h | dot | lgbm | 163 | c6v3 |
| v3 | 6h | cancel | lgbm | 163 | c6v3 |
| v3 | 6h | material | lgbm | 163 | c6v3 |
| v3 | 24h | dot | lgbm | 118 | c24v2 |
| v3 | 24h | cancel | lgbm | 118 | c24v2 |
| v3 | 24h | material | lgbm | 118 | c24v2 |

### Registered research artifacts

- `bts-static-2026-06-to-10-run-50009938787` — RESEARCH_ONLY_NOT_CUSTOMER_READY; run 50009938787; validation rows 23579; AUC 0.6853566937382455; Brier 0.16948162208268647.
- `bts-static-2024-01-to-2026-10-run-50011607358` — RESEARCH_ONLY_NOT_CUSTOMER_READY; run 50011607358; validation rows 52778; AUC 0.6402453196154644; Brier 0.1794667574955902.

- Candidate run 50300751124 — RESEARCH_ONLY_NOT_PROMOTED; 704018 training rows and 90629 comparison rows.

No registered research/candidate entry is a customer release: **true**. No model weights were retrained or promoted by this snapshot.

## Repository footprint and preserved work

Tracked files: **1516** across **18 top-level areas. Checkpoint archive: **455** timestamped reports in **6** date folders; latest filename: `2026-12-24T04-42-25-920Z-cc02d08b7f62.md`.

| Area | Tracked files |
|---|---:|
| `.github` | 80 |
| `.gitignore` | 1 |
| `.replit` | 1 |
| `AGENTS.md` | 1 |
| `checkpoints-progress` | 465 |
| `data` | 3 |
| `docs` | 124 |
| `examples` | 23 |
| `governance` | 32 |
| `models` | 75 |
| `package.json` | 1 |
| `README.md` | 1 |
| `reports` | 147 |
| `research` | 14 |
| `schema` | 3 |
| `scripts` | 322 |
| `server` | 89 |
| `tests` | 134 |

Recent commits below are read from Git and include the actual changed-file paths, not a manually asserted task list.

| Commit | Subject | Changed files | Sample exact paths |
|---|---|---:|---|
| `eb133cdd4` | Add exact owner progress and checkpoint inventories | 16 | `M AGENTS.md`<br>`A checkpoints-progress/2026-12-24/2026-12-24T04-42-25-920Z-cc02d08b7f62.md`<br>`M checkpoints-progress/2026-12-24/README.md`<br>`M checkpoints-progress/CURRENT_STATUS.md`<br>`M checkpoints-progress/LATEST_PILOT_HANDOFF.md`<br>`M checkpoints-progress/README.md`<br>`M governance/CHECKPOINTS.md`<br>`M governance/ML_CI_EVIDENCE.md` |
| `cc02d08b7` | Record source-backed model readback and readiness | 11 | `A checkpoints-progress/2026-12-24/2026-12-24T04-23-23-554Z-4933f696ae8e.md`<br>`M checkpoints-progress/2026-12-24/README.md`<br>`M checkpoints-progress/CURRENT_STATUS.md`<br>`M checkpoints-progress/LATEST_PILOT_HANDOFF.md`<br>`M checkpoints-progress/README.md`<br>`A docs/PILOT_T2_SOURCE_EVOLUTION_8FIT_RESULTS_2026_12_24.md`<br>`M governance/CHECKPOINTS.md`<br>`M governance/ML_CI_EVIDENCE.md` |
| `4933f696a` | Clarify current model and report evidence heads | 10 | `A checkpoints-progress/2026-12-24/2026-12-24T04-05-30-200Z-b902b3fa9916.md`<br>`M checkpoints-progress/2026-12-24/README.md`<br>`M checkpoints-progress/CURRENT_STATUS.md`<br>`M checkpoints-progress/LATEST_PILOT_HANDOFF.md`<br>`M checkpoints-progress/README.md`<br>`M governance/CHECKPOINTS.md`<br>`M governance/ML_CI_EVIDENCE.md`<br>`M governance/ML_CI_RUNS.json` |
| `b902b3fa9` | Add owner-readable pilot progress and model map | 11 | `A checkpoints-progress/2026-12-24/2026-12-24T04-01-27-463Z-5b0397d58c00.md`<br>`M checkpoints-progress/2026-12-24/README.md`<br>`M checkpoints-progress/CURRENT_STATUS.md`<br>`M checkpoints-progress/LATEST_PILOT_HANDOFF.md`<br>`M checkpoints-progress/README.md`<br>`M governance/CHECKPOINTS.md`<br>`M governance/ML_CI_EVIDENCE.md`<br>`M governance/ML_CI_RUNS.json` |
| `5b0397d58` | Close exact-head synthetic pilot demo and review readback | 10 | `M AGENTS.md`<br>`A checkpoints-progress/2026-12-24/2026-12-24T03-35-55-869Z-afebeb816383.md`<br>`M checkpoints-progress/2026-12-24/README.md`<br>`M checkpoints-progress/CURRENT_STATUS.md`<br>`M checkpoints-progress/LATEST_PILOT_HANDOFF.md`<br>`M checkpoints-progress/README.md`<br>`M docs/PILOT_21MONTH_FIXED_RECENCY_45D_RESULTS.md`<br>`M docs/PILOT_MASTER_CONTINUATION_PROMPT_2026_12_22.md` |
| `afebeb816` | Record fixed recency study result and close weighting search | 12 | `M AGENTS.md`<br>`A checkpoints-progress/2026-12-24/2026-12-24T03-29-49-181Z-f959fe115a09.md`<br>`M checkpoints-progress/2026-12-24/README.md`<br>`M checkpoints-progress/CURRENT_STATUS.md`<br>`M checkpoints-progress/LATEST_PILOT_HANDOFF.md`<br>`M checkpoints-progress/README.md`<br>`A docs/PILOT_21MONTH_FIXED_RECENCY_45D_RESULTS.md`<br>`M docs/PILOT_MASTER_CONTINUATION_PROMPT_2026_12_22.md` |
| `f959fe115` | Verify pilot checkpoint preservation evidence | 9 | `M AGENTS.md`<br>`A checkpoints-progress/2026-12-24/2026-12-24T03-15-48-447Z-90942c9f06b8.md`<br>`M checkpoints-progress/2026-12-24/README.md`<br>`M checkpoints-progress/CURRENT_STATUS.md`<br>`M checkpoints-progress/LATEST_PILOT_HANDOFF.md`<br>`M checkpoints-progress/README.md`<br>`M docs/PILOT_MASTER_CONTINUATION_PROMPT_2026_12_22.md`<br>`M governance/PILOT_TRAVELPLEX_FRIDAY_2026_12_25.md` |
| `90942c9f0` | Record verified pilot preservation gates | 9 | `M AGENTS.md`<br>`A checkpoints-progress/2026-12-24/2026-12-24T03-11-17-801Z-ffdd69ca56ef.md`<br>`M checkpoints-progress/2026-12-24/README.md`<br>`M checkpoints-progress/CURRENT_STATUS.md`<br>`M checkpoints-progress/LATEST_PILOT_HANDOFF.md`<br>`M checkpoints-progress/README.md`<br>`M docs/PILOT_MASTER_CONTINUATION_PROMPT_2026_12_22.md`<br>`M governance/PILOT_TRAVELPLEX_FRIDAY_2026_12_25.md` |

## Readiness gates

| Gate | State | What is still true |
|---|---|---|
| Engineering/demo | **VERIFIED** | Registered historical model, anonymous HTTP service, fictional advisor workflow and fail-closed safety contracts |
| Historical ML research | **VERIFIED_RESEARCH_ONLY** | BTS/FAA/weather retrospective studies, preserved V1/V2/V3 heads and negative challenger decisions |
| Prediction-time airline source | **OPEN** | Lawful flight-linked schedule/status/tail evidence with issue, first-received and durable clocks at the actual cutoff |
| Independent prospective value | **OPEN** | Future flights scored before outcomes, target-specific calibration and fixed human review-budget results |
| TravelPlex authorization/privacy/hosting | **OWNER_PARTNER_REQUIRED** | Trial scope, traveler consent, retention, provider rights, approved hosting and human operating process |
| Customer acceptance | **OPEN** | Named TravelPlex review, acknowledgement and authorization for a controlled shadow trial |

## What counts as advancement from here

1. Qualify a lawful airline-issued schedule/status/tail source at the real T−2/T−6 cutoff, retaining source version, issue/observation, first-received and durable timestamps.
2. Run one frozen, target-specific prospective cohort before outcomes are known; report calibration, review-budget capture, abstention and human workload against a simple baseline.
3. Obtain TravelPlex scope, consent/privacy, provider-rights, hosting and human-policy approvals.
4. Keep `customerReady=false` until those facts and a partner acknowledgement are independently recorded.

## Owner reading path

- [Latest pilot handoff](../checkpoints-progress/LATEST_PILOT_HANDOFF.md)
- [Current status](../checkpoints-progress/CURRENT_STATUS.md)
- [TravelPlex delivery board](../governance/PILOT_TRAVELPLEX_FRIDAY_2026_12_25.md)
- [Saved combined model map](../models/combined/README.md)
- [Full feature atlas generator](../scripts/report-combined-feature-atlas.mjs)
