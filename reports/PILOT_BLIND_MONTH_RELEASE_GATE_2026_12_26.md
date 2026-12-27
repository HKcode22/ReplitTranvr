# Pilot — official shadow model blind-month release gate

**UTC:** 2026-12-27T02:10:52.505Z  
**Pacific:** Dec 26, 2026, 6:10:52 PM PST  
**Parent:** `0f622ff55f4f2c0144f0600775e36f7eb27fb086`

## Actual changes

The official V3.1 shadow bootstrap is registered by policy and actual saved artifact SHA. A future changed official binding must carry a signed, full-calendar-month evaluation receipt against the previous official model, with a previously established independent Ed25519 review key. The CI checks actual loaded artifact identity against registry and compares the prior ref. The evaluator reads bounded anonymous exact per-flight rows, full three-head/three-horizon grid, fixed full-roster daily 10% capacity, identical support, unknown labels and conservative capture bounds. Requires >=95% scored support, <=2% unknown outcomes, >=100 known positives and negatives per cell, non-worse Brier and capture across all cells, ECE no more than .005 worse, and strict T2 cancellation or Material60 Brier and capture win in the same cell. These conservative thresholds are predeclared engineering choices; review with the team before registering a future month. Protocol must be signed and frozen before the blind calendar month and fit/calibration/exposure dates must precede it. Independent signed attestation covers original source cutoffs, no tail leakage, frozen scores, independent outcomes and full matured roster. Aggregate signed receipt rechecks the metrics; original private rows need not be committed. No actual key or blind month evidence exists in the repo. The baseline is explicitly a shadow selection, not a blind-month win. Tests use generated ephemeral keys and fictional rows, not live evidence.

This is a CI/application guard, not a GitHub-admin rule. Require the new `blind-month-release` check and independent review on pilot via repository rules before allowing release-policy or scorer changes; connector cannot set admin rules. Install independent evaluator public key in a separate reviewed unchanged-model commit; keep private key outside repo. Without key and valid signed receipt, new official binding is refused. No automatic promotion or live deployment.

## Regression correction

Prior cutover offline #52041972731: 931/932 passed, one old direct-load test called live scorer with an unbound raw bundle. Updated test now verifies official loaded V3.1 prediction parity with untouched direct V3 scorer when plan inputs are absent; verifies unbound model rejection. No weakening of runtime artifact check. Team booking CI #52041972664 SUCCESS. New exact CI pending.

No paid locks or owner settings changed; current eight-day shadow preflight still requires actual runtime checks. Customer HOLD. 
