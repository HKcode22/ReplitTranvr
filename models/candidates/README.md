# Retrained candidates (shadow only)

Each folder here is a candidate retrained with the v3 recipe on a later window. A candidate is never the live model: the live run keeps its own model for a fair grade, and `scripts/live-compare.mjs --candidate <folder>` scores the candidate on the run's own frozen inputs, graded only on flights after `manifest.liveTrainedThrough`. Promotion needs the rule in `live-compare.mjs` (`decide()`) and leaves v1, v2 and v3 untouched.

- `coct-2026-10/`: v3 recipe one month later. BTS Nov 2025 to Sep 2026, isotonic calibration on Oct 2026, 2 h and 6 h retrained, 24 h copied from v3. Plane facts from the FAA registry file of Dec 25 2026 with the live 80-model list. The plain-Node scorer reproduces the Python probabilities on 240 parity rows (largest gap 1e-9). On the 40 v3 parity flights from Oct 2026, the rebuilt inputs match v3's stored inputs on 157 of 159 (2 h) and 161 of 163 (6 h) features; the two that differ are TAF categories on 3 rows.
