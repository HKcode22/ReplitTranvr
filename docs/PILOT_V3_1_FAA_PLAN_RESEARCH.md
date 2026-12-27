# V3.1 FAA plan research candidate

This additive research candidate evaluates the existing V3 weights with a stricter FAA plan input. It requires the original as-of scoring envelope, including the prediction-time operating tail and inbound status proof at T2 and T6. The V3.1 identifier describes a feature policy applied to saved V3 weights. It does not identify newly fitted weights, a live prediction, or validated accuracy.

| FAA evidence | Feature behavior |
|---|---|
| Complete admitted batch and consistent level at its latest fresh signature | Keep original level encoding |
| Complete admitted batch with no applicable row at that fresh signature | Preserve the existing no-listed-plan value |
| Missing posting time, contradictory signature/posting/receive clocks, or conflicting latest levels | Withhold the feature |
| Plan posted after the cutoff | Exclude from that cutoff |
| Missing, incomplete, late or stale batch | Withhold the feature |

Origin, destination and inbound-origin plan values are recomputed by the adapter. Inbound origin uses its own source batch. The adapter discards direct inputs for those three fields. All remaining inputs continue through the existing source-clock scorer. Batch completeness, clock receipts and origin association are declarations supplied by the caller for research and need independent verification before any live interpretation. Archived FAA plan signature evidence supplies a historical proxy, with no authentic receiver clock inferred.

The candidate tests use existing V3 weights on the same constructed T2 flight input. They verify matching numerical scores when a qualified plan agrees with the current input, and the same scores as explicitly missing inputs after conflicting or unclear plans are withheld. This is an engineering parity check. The retained FAA archive census independently finds 1,603 airport-signature groups with conflicting levels across the six study hubs. That aggregate counts source groups across the pinned archive, not changed flights, independent posting receipts or model wins.

## Reproducing the peer claims

Mahid reported 642/984 versus 307/984 cancellations and 2,812/5,444 versus 1,334/5,444 Material60 events at T2. These correspond to about 65.2% versus 31.2% cancellation recall and 51.7% versus 24.5% Material60 recall on the reported denominators. Capture counts require the same scheduled-flight roster, target labels, eligibility and review workload to support a fair comparison.

Supply the exact dated private prediction files, the exact original eligible outcome roster and the original run or report. Include candidate IDs and weight digests, actual fit/calibration end dates, target, horizon, score and roster commitments, matched and full-roster workload, and absence or abstention handling. Supply separate pre- and post-fix prediction files, plus the feature-source inputs needed to reproduce the FAA correction. Verification of the all-hub, all-airline, weather, no-plane and blend claims also requires original strata definitions and paired prediction variants. Keep per-flight exports in authorized private custody.

The existing `scripts/pilot_combined_target_evaluation.py` compares the two target-specific exports separately using `--target cancellation` and `--target material_60`, each at `--horizon 120`, with the same dated roster. The private Material60 data bridge can adapt the existing carrier-prefixed Parquet prediction shape. An aggregate output alone cannot support a same-flight join. Packaged V3's October 2025–August 2026 fitting and September 2026 calibration overlap the claimed February–March study period. Genuine earlier rolling-origin fit and calibration artifacts are required for an unseen-period claim.

The TravelPlex decision stays `LIVE_CUSTOMER_HOLD` pending qualified flight-linked original data, independent evaluation, authorized partner access and consent, hosting and real advisor utility. The candidate is intended for an owner-reviewed draft PR.

## Feed integration candidate

The feed candidate loads the saved V3 bundle for 24, 6 and 2 hour scoring and labels frozen scores `travnr-combined-v3.1-faa-plan`. It withholds origin, destination and inbound FAA plan levels when the live capture has no independently qualified posting chronology. This is the conservative V3.1 policy. The source-only plan selector can admit values later when the feed retains the required issue, receive, durable and completeness evidence. The frozen row records the policy name and the saved V3 artifact set hash. Existing V3 aircraft assignment and original cutoff validation still need operational acceptance before a paid eight-day run can make a live accuracy claim. A synthetic feed cycle demonstrates model selection and one frozen score without paid calls.

The model promotion decision remains subject to the existing `PRODUCT_MODEL_GOAL.md` held-out and prospective evidence rule. This candidate is a draft release for owner review. No blind future month was used in this implementation.
