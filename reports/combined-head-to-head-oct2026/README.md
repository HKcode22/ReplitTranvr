# Head-to-head on October 2026 (sealed month, scored once)

Both models retrained from their own unchanged code on October 2025 to September 2026 and scored on all 623,037 October 2026 flights. Prediction files were hashed (SHA-256, files *_frozen_hash*.txt) before outcomes were joined by scripts/evaluate.py.

Disrupted = arrived 15+ min late, cancelled or diverted. 20.5% of October flights.

| Prediction time | Murtada tree: hit rate riskiest 10% | Hamza logistic: hit rate riskiest 10% | Murtada AUC | Hamza AUC | Day-resampled 95% interval of the difference |
|---|---|---|---|---|---|
| 2 h | 78.4% | 34.7% | 0.814 | 0.633 | 40.5 to 45.9 points |
| 6 h | 56.0% | 34.7% | 0.731 | 0.633 | 17.3 to 24.6 points |
| 24 h | 48.8% | 34.7% | 0.707 | 0.633 | 11.5 to 16.1 points |

Hamza's model is schedule-only, so its score is identical at every prediction time. On its own target (cancelled or departed 15+ late) it has AUC 0.662, Brier skill 0.053 and calibration error 0.015.

High-confidence slice, Murtada 2 h: scores 95%+ cover 2.2% of flights, 97.8% of them disrupted; 90%+ cover 3.3%, 96.2% disrupted.

Full metrics per label (DOT, cancellation, cancelled or 60+ late, cancelled or departed 15+ late) are in eval_official_*.json.
