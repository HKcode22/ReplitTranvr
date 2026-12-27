# Travnr pilot — pinned original-source eight-fit scientific readback

**Created:** 2026-12-24T01:47:53.541Z (Pacific December 23, 2026 at 5:47:53 PM PST).  
**Source:** [Authentic historical GitHub Actions run #51471475828](https://github.com/HKcode22/ReplitTranvr/actions/runs/51471475828), immutable artifact ID `17722952063` and original 2026 pilot eight-fit aggregate.  
**Status:** source report independently read and compared; reusable gate implemented; new CI audit run must be checked at exact SHA. This is **historical development only**, no independent original live receipt, no untampered project-wide test period and `customerReady=false`.

## Exact source-derived training population

| Target | 2025 train known | January 2026 cal known | February–March 2026 dev known | Feb–Mar known events |
|---|---:|---:|---:|---:|
| Cancellation | 104,438 | 26,126 | 51,878 | 1,124 |
| Cancellation OR operated departure 60+ min (Material60) | 104,438 | 26,126 | 51,878 | 5,584 |

Original cohort contains 263,176 original source-flight rows across 2025 selected months and 2026 January–June; the exposed model development population is only 51,878 known flights. Q2 source months were acquired but not scored or used for fitting in this experiment. Do not conflate scanned/available rows with fitted or evaluated rows.

## Baseline prevalence transfer and original ML metrics

| Metric | Cancellation | Material60 |
|---|---:|---:|
| 2025 training event prevalence | 1.7848% | 10.4378% |
| January calibration event prevalence | 4.4821% | 12.4474% |
| Feb–Mar development event prevalence | 2.1666% | 10.7637% |
| Fixed train-prevalence Brier baseline | 0.021211 | 0.096062 |
| Prespecified original incumbent | CatBoost unweighted | Equal-weight LightGBM + CatBoost unweighted |
| Original incumbent full-Jan calibrated Brier | 0.021209 | 0.083281 |
| Known event captures, daily 10% advisor review | 318 | 1,339 |

For cancellation unweighted CatBoost, **uncalibrated** Brier was 0.020079 and ECE 0.004785 versus **full-Jan calibrated** Brier 0.021209 and ECE 0.034461. Prediction ranking AUC/AP may remain unchanged while conditional probabilities worsen. **Do not retrospectively promote raw uncalibrated predictions on this exposed Feb–Mar evaluation.**

The original weighted CatBoost cancellation model captured 305 events at the same daily 10% review burden, compared with the predeclared unweighted CatBoost 318. Material60 weighted ensemble captured 1,331 versus 1,339 unweighted. Previously completed weighted experiment was mixed/negative, and no more repetition is justified without a fresh original cohort or genuinely new hypothesis.

## What the reproducible validator actually checks

The exact original source SHA plus FAA and IEM vector hashes, 8 actual fit receipts, target labels and role splits, raw/January-calibrated evaluation population support, airport/month/carrier reliability-bin census, source feature presence by role, original predeclared baselines, fixed 5/10/20% all-scheduled reviewer capacity with unknown outcomes, reproducible candidate-versus-incumbent deltas, and the explicit false customer/holdout/receiver-time guardrails.

It deliberately does not claim that an aggregate digest independently verifies a provider's historical issued-at/received-at source clocks, exact aircraft assignment, real customer permission or prospective utility. Pending source jobs are not considered completed.

## Reproduction

```bash
# Download existing original aggregate only, never rerun original expensive BTS/FAA/IEM acquisition.
gh run download 51471475828 --repo HKcode22/ReplitTranvr --name travnr-pilot-original-joint-event-weighting-eight-fits --dir /tmp/travnr-original-evidence
python scripts/audit_pilot_joint_aggregate.py /tmp/travnr-original-evidence/event-weighting-results/report.json --out /tmp/travnr-original-evidence/revalidated-science.md
```

The new `pilot-original-aggregate-audit.yml` workflow makes the same proof inspectable through Actions without owner-side Shell commands.
