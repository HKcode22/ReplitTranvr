# Travnr actual FAA/TAF source-outage experiment — original 64 fitted model and 14,764 historical flights

**New actual model engineering on the combined teammate FAA + issued-TAF source work (new exact-head CI PENDING):** I integrated a **predeclared original-source outage counterfactual** into the already-successful **64 genuinely fitted April 2026 BTS model variants** (four algorithms × four original static/FAA/TAF feature groups × two real target heads × T−2/T−6). It evaluates each *unchanged* trained model and frozen feature encoder under three original-source failures—**FAA unavailable, TAF unavailable, BOTH unavailable**—on exactly the same **4,266 already-examined April 6–7 original scheduled flights**, with the same 428 daily top-10% review slots. All unavailable source feature values are set explicitly to NULL and passed through existing missingness indicators (never fake zero/no program/clear weather). Reports genuine before/after Brier, ROC-AUC, AP and known disruptions captured, known false advisor reviews, unknown outcomes, and score changes. Strict invariance tests guarantee that masking a family not actually used by a fitted static or FAA/TAF-only model changes **zero** scores. No new fit, hidden outcome, partner booking or customer deployment. Source audit has to succeed before any new outage-benefit or degradation numbers are claimed.

**Prior authentic seven-day source evidence:** GitHub [original real FAA+TAF+BTS source workflow #50998101558 SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50998101558), SHA `0f215978a92f444a7e53ed5696fd8990a3bc1898`, aggregate artifact **#17521706802** downloaded and inspected. It fit **64 genuine CPU research models** (all 4 algorithms × 4 feature groups × 2 heads × T−2/T−6) from **14,764** original scheduled flight rows across April 1–7 at ATL/ORD/STL, with **59,056** horizon-specific local-only joined feature rows. Model train Apr 1–4 = **8,325** known rows per target/horizon; validation Apr 5 = **2,173**; previously viewed retrospective Apr 6–7 = **4,266**. All 64 models made estimates on those same final BTS scheduled flight proxies and archival FAA/TAF issued-time research inputs—**neither original airline timetable issued at T−2/T−6 nor original provider receiver/durable clocks are qualified**. Existing model/peer V1/V2/V3 source files remain intact. No extra training in this counterfactual.

**An important existing negative result motivating this experiment:** The originally selected **T−6 cancellation** validation-Brier challenger, regularized LightGBM with joint FAA+TAF fields, had on the previously viewed two historical test days **Brier 0.01210868, ROC-AUC 0.28694, AP 0.01070 and caught 0 known cancellations in 428 top-10% advisor review slots**. The T−2 cancellation validation-selected ExtraTrees+FAA/TAF had Brier **0.01217998**, AUC **0.69099**, AP **0.02315**, and captured **5/428** top-decile reviewed flights (423 known false reviews). These are small, source-proxy-only retrospective results, **not evidence that adding FAA/TAF helps genuine T−2/T−6**; therefore we must measure what happens when a source is missing rather than assume a joint model is robust.

## Scientific question

Can our originally fitted 2026 pilot FAA/TAF challengers deliver consistent research scores and human review rankings when FAA advisory originals, issued IEM TAF originals, or both are unavailable at the modeled predeparture horizon? This is an **intervention on the historical input feature matrix**, not a real airline-issued publication/receipt/outage event. It cannot establish source availability or experimental causality in customer operations. The previously viewed April 6–7 labels may be used to diagnose effects but **never to select a deployment or train a new probability model**.

## Fixed experiment design — no outcome-guided parameter changes

1. Reuse April 1–7, 2026 existing original BTS source download, teammate FAA Parquet originals and historical IEM TAF archive, exactly the current production-free research workflow. Original source and matched label-row SHA256 gates are unchanged. Do not open any protected future or reserved independent cohort.
2. Fit the existing same **64 research candidates**, using the same Apr 1–4 training, Apr 5 calibration, Apr 6–7 analysis split, no new algorithms or transformed feature groups.
3. For each trained model, **after fitting**, create three otherwise-identical original test matrices: `FAA_UNAVAILABLE` sets **all** 21 FAA numerical fields NULL; `TAF_UNAVAILABLE` sets all 5 TAF fields NULL; `BOTH_UNAVAILABLE` sets all 26 NULL. Keep same historical flight identity, final BTS schedule proxy, sample order, outcomes, model hyperparameters, fit-derived train-only encoder and calibration.
4. Use existing missingness indicators. No missing-data input becomes an invented safe zero. Static challengers and FAA-only models with only TAF masked must yield exactly their original scores, and the converse for TAF-only challengers.
5. On each unchanged 4,266-flight evaluation cohort, measure raw Brier/ROC-AUC/AP/log-loss, average absolute score change and proportion changed. Compare **same all-scheduled** 428 day-top-10% advisor reviews and the exact changes in catches/false reviews/unknown labels. Do not fill absent customer sources with retrospective final status.
6. Separately report all 64 cases and the **existing Apr 5 validation-Brier chooser** for each target/horizon (only four pre-selected challenger rows) so we cannot cherry-pick a favorable April 6–7 dropout response. Explicitly preserve any model collapse or counterintuitive "improvement" as an experimental observation, not new algorithm superiority.
7. The published artifact must remain **aggregate JSON/Markdown only**, with no actual flight identities, private labels, model weights, travel itineraries, mailbox data or customer contacts.

## Exact changed-file table

| Actual file | Code effect | Source proof |
|---|---|---|
| `scripts/pilot_weekly_source_outage.py` | New input-only, immutable no-training `mask_original_source_families`; strict exact 26 original FAA/TAF field schema, original schedule/labels/outcome untouched, original source-family completeness census | New exact-head Python/source CI pending |
| `scripts/test_pilot_weekly_source_outage.py` | Three adversarial unit tests for family specific and combined NULL masking, immutability of source and postflight labels, rejection of an arbitrary/truncated/retrospective source schema, honest non-null provenance | New source CI pending |
| `scripts/pilot_weekly_challenger_sweep.py` | Same 64 trained challenger weights; compute FAA/TAF/BOTH outage Brier/ROC-AUC/AP, score displacement and exact 5/10/20%-budget human review differences without refitting; show an all-64 table and pre-existing validation-chosen four-candidate summary | New real source CI pending |
| `scripts/test_pilot_weekly_challenger_sweep.py` | Existing actual sklearn/LightGBM synthetic fits extended to verify all 3 postfit scenarios and zero change to static model probabilities, same 76 known synthetic cases and reviewer capacity | New CI pending |
| `.github/workflows/pilot-weekly-aviation-source.yml` | Extend original multi-source full 7-day genuine BTS + teammate FAA + issued IEM TAF real source workflow; strict additional source-free unit tests, 64×3 source-outage JSON checks and no customer promotion | New source CI pending |
| `.github/workflows/verify.yml` | Compile new original-source offline Python regression files on every pilot branch push | New exact-head offline CI pending |
| Governance, status and checkpoint progress | Fresh I199/T206 genuinely runnable experiment checkpoint and permanent handoff, original peer + original 314 checkpoints preserved byte-identically | New short CI pending |

## Previous genuine model comparison — before source outage

| Horizon | Target | Frozen Apr 5 Brier chooser | Actual earlier Apr 6–7 original Brier | ROC-AUC | AP | Known event catches / 428 reviews |
|---|---|---|---:|---:|---:|---:|
| T−2 | Cancellation | ExtraTrees, FAA+TAF | 0.01217998 | 0.69099 | 0.02315 | 5 |
| T−2 | Material60 | ExtraTrees, FAA+TAF | 0.05903551 | 0.52323 | 0.06849 | 41 |
| T−6 | Cancellation | Regularized LightGBM, FAA+TAF | 0.01210868 | 0.28694 | 0.01070 | **0** |
| T−6 | Material60 | Regularized LightGBM, FAA+TAF | 0.06110625 | 0.48092 | 0.05637 | 21 |

All four were **chosen on April 5 validation only** and those held-day grades already became visible earlier; they are **not independent holdouts** or selected customer models. The T−6 cancellation AUC below 0.5 is especially concerning and suggests our original joint source challenger may be unreliable in some settings; the new source outage analysis tests sensitivity, not automatically fixes ranking.

## Strict limitations and next action

**Actual results of the NEW three-outage analysis are not available until its exact-head original-source workflow passes.** After CI succeeds, report individual loss and advisor capture changes without hiding negative outcomes or granting any customer approval. Independently qualify airline-issued timetable versions, genuine live provider issue/receive/durable clocks, intended T−2/T−6 forecast freshness, provider rights, missing inbound tail propagation and opt-in TravelPlex permissioned shadow trial. The current BTS timetable and archival FAA/TAF issue proxies cannot stand in for those rights or records.

No new model will be automatically promoted, no protected July–October outcomes opened, no customer PNR or source consumption purchased.
