# Final grade: October 2026 (sealed month, scored once)

The combined model was frozen in [FINAL_CANDIDATE.md](../../research/model-showdown-final-candidate.md) (pushed before October was read). Its October predictions were saved and SHA-256 hashed (hashes_*.txt, blend_hashes.txt) before outcomes were joined. One run (6 h) was stopped by a memory kill before it saved anything and was run again with the same configuration (final_c6.log).

All 623,037 October 2026 flights. Disrupted = arrived 15+ min late, cancelled or diverted (20.5%).

| Prediction time | Hamza: hit rate riskiest 10% | Murtada: hit rate | Combined: hit rate | Combined minus Murtada, day-resampled 95% interval | AUC Murtada / Combined | Brier skill Murtada / Combined |
|---|---|---|---|---|---|---|
| 2 h | 34.7% | 78.4% | **80.9%** | +2.1 to +2.8 points | 0.814 / 0.822 | 0.302 / 0.324 |
| 6 h | 34.7% | 56.0% | **57.7%** | +1.1 to +2.1 points | 0.731 / 0.740 | 0.134 / 0.147 |
| 24 h | 34.7% | 48.8% | 49.0% | -0.6 to +0.8 points (tie) | 0.707 / 0.711 | 0.094 / 0.099 |

Against the acceptance rule written before scoring (beat both at every horizon, interval excluding zero, Brier no worse): **met at 2 h and 6 h; not met at 24 h, where the hit rate is a tie** (AUC, Brier and calibration error are better: 0.008 vs 0.022).

## High-confidence flights (2 h)
| Combined score | Share of all flights | Share really disrupted |
|---|---|---|
| 95%+ | 2.7% | 97.6% |
| 90%+ | 3.9% | 96.0% |
| 80%+ | 5.9% | 91.9% |

## Separate heads (Hamza's design)
| Head | 2 h AUC | Share caught in riskiest 10% | Brier skill | For comparison |
|---|---|---|---|---|
| Cancellation (0.48% of flights) | 0.923 | 78.2% | 0.226 | Murtada's single score ranks them at AUC 0.808; its percentages are not built for this label |
| Cancelled or departed 60+ late (7.6%) | 0.874 | 61.8% (hit rate 46.7%) | 0.341 | Murtada's single score: hit rate 41.1%, AUC 0.845 |
Hamza's static model on the same two labels: AUC 0.525 and 0.637.

## Live floor: no plane-based inputs
BTS records the plane that really flew, after swaps; live, only the plane assigned at the moment is known. With every plane-based input removed:
| | Murtada recipe | Combined |
|---|---|---|
| 2 h | 59.4% | 59.9% |
| 6 h | 54.6% | 54.2% |
Live accuracy will land between these numbers and the table above, depending on how often the assigned plane changes. Only a prospective live test can measure it.

## Where it still misses
- 24 hours out: no same-day facts exist yet, so every model sits near 49%.
- About 61% of disrupted flights are not in the riskiest 10% at 2 h: delays that start at the gate with no earlier sign in the data used here.
- The plane gap above.
- What would move it: FAA ground-stop and ground-delay-program history (FAA advisory archive), a prospective live capture to measure true live accuracy, and more training history (19 months ran out of memory on this machine).
