# Frozen review capacity and advisor abstention — 26 December 2026

Base `0599064ccfd809d1ba67e6870938954ccfe3d9d5`. **LIVE_CUSTOMER_HOLD**. This change repairs a retrospective shadow-evaluation calculation; it does not establish customer benefit, alter model weights, or authorize live use.

## Finding and repair

The advisor's `levelOf` marks a score unscored when any probability is invalid/missing, the model abstains, or cancellation probability exceeds a broader disruption head. The frozen review-capacity report previously evaluated each head separately and only honored the explicit abstain flag. In an actual-function synthetic reproduction, `{dot: 0.1, material: 0.2, cancel: 0.8}` had advisor level `unscored` but was counted as one rankable cancellation score and filled a simulated review slot. That could overstate the actionable review coverage of a shadow cohort; no evidence here establishes that this occurred in actual customer data.

The report now uses the advisor's existing score qualification for all heads. Unscored rows retain their dated workload and independently matched known or unknown outcome, so known missed events remain in the denominator; they cannot fill simulated review slots. `unscoredAdvisorGroups` exposes the count. If duplicate copies conflict, the count and admission do not depend on which copy was seen first. This report still ranks each qualified head separately at fixed hypothetical capacities; it is not a replay of actual act/watch decisions or proof of intervention.

| Validation | Evidence and limitations |
|---|---|
| Before/after | Old actual function counted the contradictory fixture as rankable; new regression includes missing head, contradictory head, valid score, known misses and reversed duplicate ordering. |
| Focused tests | 46/46 grading/capture tests and 915/915 full-suite tests passed after the final edit, including pending outcomes and fixed review denominators. |
| Prior hosted CI | Exact-base [offline #51959901999](https://github.com/HKcode22/ReplitTranvr/actions/runs/51959901999) and [synthetic booking #51959901959](https://github.com/HKcode22/ReplitTranvr/actions/runs/51959901959) succeeded. New commit CI pending at authoring. |
| Historical evidence | Eight schedule-clock historical fits were recorded in [#51921470912](https://github.com/HKcode22/ReplitTranvr/actions/runs/51921470912); previously reported cumulative 170 historical fits plus four calibrators remains unchanged. No actual historical rows were reprocessed by this change. |

The latest historical fixed ensemble on 51,878 development flights had static versus clock Brier 0.021268 versus 0.021938 for cancellation and 0.095159 versus 0.095291 for Material60. At 5,215 daily-budget review slots, captures were 194 versus 176 of 1,124 cancellations and 917 versus 910 of 5,584 Material60 events. This is exposed retrospective research, not prospective live effectiveness; no model was promoted.

## Customer readiness and owner dependencies

| Area | Current status and next evidence |
|---|---|
| Product and safety | Local tests and bounded synthetic workflow checks only; actual advisor deployment and acceptance remain unverified. |
| Data and ML | Genuine rights and retained original as-of flight/source receipts, plus independent prospective labels, calibration and advisor evaluation remain needed. |
| Partner | Owner must coordinate explicit TravelPlex and traveler permission; Mahid and Almurtada coordinate AeroDataBox access, rights and retention. |
| Operations | Authorized hosting, access controls, retention, backup and recovery must be commissioned and verified. |
| Decision | No paid acquisition, traveler data, production deployment, booking or outbound contact occurred. Keep customer use on HOLD until genuine gates pass. |

Owner schedule: experiment freeze December 27 18:00 PST; code/evidence freeze December 28 20:00 PST; delivery December 28 23:59 PST. These dates do not create missing consent or scientific evidence. Existing originals, earlier reports and protected cohorts remain unchanged.
