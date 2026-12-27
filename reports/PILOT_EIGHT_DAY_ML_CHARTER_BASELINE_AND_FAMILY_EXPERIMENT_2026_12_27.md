# Pilot — eight-day ML execution charter, model census and first prioritized experiment

UTC 2026-12-27T13:25:49.491Z; Pacific Dec 27, 2026, 5:25:49 AM PST; inspected parent 54ec2bb0fa72f0d0c0cba6e6f6b6cfb2f8ff31da.

## Owner-requested permanent governance
Created governing charter, practical applied ML methods playbook, factual model inventory/metric baseline and machine-readable A1–A8 queue, integrated into AGENTS and existing landing pages. Schedule remains Jan 4 18:00 science, Jan 5 20:00 code, Jan 5 23:59 delivery PST. Bounded concurrent historical work; partner, source and independent evidence not waived; preserve all prior checkpoints, models, runs and deadlines. No automatic promotion or runtime changes.

## Actual evidence readback
Exact parent 971/971 and five workflows SUCCESS. 31 serialized combined weights (V1 13, V2 9, V3 9), 28 distinct Git blobs, nine official shadow heads (three exact V2 T24 copies). Historical reported running fit count 216 + 24 actual recent receipts = 240, not independently deduplicated lifetime count. Current live outcome metrics unavailable. Baseline document records exact archived V2/V3 DOT AUC/Brier/AP/ECE/precision/recall and separate cancellation/Material60 historical matched studies. Final V3 weights trained through Aug26: Apr/Jun archives are not independent current artifact holdout.
#52109338120 job 161128435829 SUCCESS: eight actual native LightGBM fits (104438 each) and aggregate artifact 17977276164 (5,021,275 bytes, metadata/log read, no ZIP readback here). Full weather improves available AUC/Brier but catches decrease 293→267 cancel and 1302→1278 M60. Simulated all-FAA absence: FAA schedule masked vs trained weather fallback cancel Brier .021365→.020995, AUC .562459→.671121, catches 176→227; M60 .095396→.091573, AUC .588349→.661394, catches 847→1023. Paired day-block M60 Brier difference -.003823 [-.007822,-.000797]; cancellation interval crosses zero. #52107828974 and #52051364243 both success, eight fits each, heterogeneous outcomes; no automatic winner.

## New implementation and exact hypothesis
A3-FAMILY-01: test two model families on exact shared 76 full-weather and 52 weather-only scopes. Native LightGBM refits are matched controls; CatBoost alternatives, fixed mean, January-only isotonic and condition calibration, full-source and simulated all-FAA-absent comparison, descriptive error slices by airport/month/carrier (sparse hold). Fixed same 2025 train/Jan26 cal/Feb–Mar26 exposed dev, 51878 development flights, 5215 review slots. One source reconstruction, two concurrent target workers, 8 intended fits, no paid data. Original FAA/BTS vector fingerprints, source support gate, weather receipt census and native saved-weight parity. Actual new fit results pending. No customer or live accuracy claim. Added focused governance and model-count regression (hashes exact saved files, queue safeguards) and separate workflow. Previous failed/negative studies preserved. No owner shell required for this batch. Owner/partner dependencies as charter. LIVE_CUSTOMER_HOLD.

## Files
- governance/PILOT_EIGHT_DAY_ML_EXECUTION_CHARTER.md
- governance/PILOT_ML_METHODS_PLAYBOOK.md
- governance/PILOT_MODEL_EVIDENCE_BASELINE_2026_12_27.md
- governance/PILOT_ML_EXECUTION_QUEUE.json
- scripts/pilot_weather_family_comparison.py, scripts/test_pilot_weather_family_comparison.py
- .github/workflows/pilot-weather-family-comparison.yml
- tests/pilot-ml-execution-charter.test.mjs, .github/workflows/pilot-ml-execution-charter.yml
- AGENTS.md, governance/README.md, current handoff and status, timestamped index.

New exact CI pending.