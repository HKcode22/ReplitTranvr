# Round 2 sealed grade: v1 vs v2 on April and June 2026

Rules frozen in ../../FINAL_CANDIDATE_R2.md before any prediction was made. Each model trained only on the 12 months before the graded month, calibrated on the month before it, and saved and hashed its predictions before outcomes were joined. Flights with a blank BTS tail number (always cancelled) removed; numbers with them kept are in grade.json and differ by 0.1 to 0.5 points.

Top-10% hit rate (share of the riskiest 10% of the month's flights that were 15+ min late, cancelled or diverted), with the paired 95% interval for v2 minus v1 (days resampled):

| Horizon | Month | Flights | v1 | v2 | v2 - v1 (95%) | AUC v1 / v2 | Brier skill v1 / v2 |
|---|---|---|---|---|---|---|---|
| 2 h | Apr 2026 | 597,302 | 78.0% | 80.4% | +2.0 to +2.8 | 0.809 / 0.830 | 0.292 / 0.324 |
| 2 h | Jun 2026 | 606,745 | 89.7% | 91.7% | +1.2 to +2.5 | 0.827 / 0.846 | 0.337 / 0.370 |
| 6 h | Apr 2026 | 597,302 | 53.9% | 58.9% | +3.9 to +6.3 | 0.720 / 0.753 | 0.122 / 0.160 |
| 6 h | Jun 2026 | 606,745 | 68.6% | 72.9% | +2.8 to +5.6 | 0.750 / 0.778 | 0.174 / 0.212 |
| 24 h | Apr 2026 | 597,302 | 42.4% | 49.1% | +4.5 to +9.1 | 0.682 / 0.711 | 0.057 / 0.095 |
| 24 h | Jun 2026 | 606,745 | 57.5% | 63.7% | +4.1 to +8.3 | 0.715 / 0.740 | 0.114 / 0.151 |

Disruption rate: 21.0% in April, 27.1% in June. Acceptance rule (interval above zero in both months) is met at all three horizons.

High-confidence slice, v2 at 2 h: flights scored 90% or higher were 3.2% of April flights (97.0% disrupted) and 6.5% of June flights (96.6% disrupted).

Notes:
- v1 at 24 h here is the combined-with-holiday component alone, not the three-model average that shipped in v1.
- April and June 2026 were training months inside the September 2026 practice runs; no choice was made from a score on them. November 2026 (BTS mid-January) stays untouched.
- Inputs built from recent outcomes (plane record, airline and airport yesterday, schedule padding) need a live store of outcomes; BTS publishes about two months late.
