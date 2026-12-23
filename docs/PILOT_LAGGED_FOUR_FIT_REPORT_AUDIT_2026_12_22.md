# Independently verify original lagged LightGBM four-fit evidence — December 22 Pacific

This source-free report verifier is a separate set of code from `scripts/pilot_lagged_history_experiment.py` and does **not** refit, promote or acquire any protected data. The original fitting workflow [#51270270816](https://github.com/HKcode22/ReplitTranvr/actions/runs/51270270816) is executing original public BTS acquisition under source SHA `32237381cf1885644b1bbdac7ed0517737ec76b0`. No fitting results were available when this verifier was authored.

When a genuine completed run produces `lagged-results/report.json`, independently download the GitHub Actions artifact, preserve its original ZIP SHA256 and JSON SHA256, and run:

```bash
python scripts/audit_pilot_lagged_history_aggregate.py report.json \
  --source-sha 32237381cf1885644b1bbdac7ed0517737ec76b0 \
  --sha256 ORIGINAL_REPORT_JSON_SHA256
```

The verifier refuses mismatched model source commits, original schedule months, feature columns, known train/calibration/Q2 label populations and events, incomplete month publication lag, nonsensical fitting seconds/weights, source-unknown denominator disappearance, mixed target/head studies, model metric mismatches, biased daily review slot accounting, and forged bootstrap Brier differences. It cross-checks prior original BTS six-fit independently verified event counts, not invented new labels. All four LightGBM fits are research-only. Both 23-feature and 34-feature challenger results must share the same original known flight populations, and 2026 Q2 is **already-exposed development**.

The six negative/false-positive tamper tests run in a lightweight Python GitHub Actions workflow, independently of the large raw BTS source download and training. No new paid API, partner traveler, shadow deployment, or UV022 contact.
