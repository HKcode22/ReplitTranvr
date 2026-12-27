# Round 4: combined model vs Hamza's newest models (Dec 27 2026)

Same flights, same outcomes, same horizon (2 hours before departure). Hamza's six-hub flight set (STL, ORD, ATL, DEN, DFW, LAX),
February and March 2026: 51,878 flights. Both models trained only on data before January 2026 and calibrated on January 2026.

- Hamza: his best finished model, the 69-input destination weather + FAA network ensemble (LightGBM + CatBoost, slope calibrated),
  run here from his code as written (scripts/combined-round4/run_hamza_*.sh). The rebuilt flight set matched his fingerprint
  0da6160a...9cac and the scores matched his CI to three decimals (cancellation AUC 0.825, Material60 AUC 0.739).
  His newer runs (training-only reference features, peer-hub METAR, unified FAA-schedule fusion, portable Material60) all score below it.
- Ours: combined v3 recipe (train 2025-01..2025-12, calibrate 2026-01), and a second version with every plane input removed.
- Labels: Hamza's own cancellation and Material60 (cancelled or 60+ min late) labels. Flights matched by his own flight identity hash: 100%.
- Measure: events caught when each day's riskiest 10% of scheduled flights are reviewed (Hamza's rule), plus AUC.
  140 flights with a blank plane number in BTS (all cancellations) are left out.

| Outcome | Hamza 69 | Ours, no plane inputs | Ours v3 |
|---|---|---|---|
| Cancellations caught (of 984) | 307 | 518 | 642 |
| Cancellation AUC | 0.820 | 0.932 | 0.958 |
| 60+ min or cancelled caught (of 5,444) | 1,334 | 1,671 | 2,812 |
| Material60 AUC | 0.736 | 0.806 | 0.909 |

Day-bootstrap 95% interval for ours v3 minus Hamza, events caught: cancellations +244 to +432, Material60 +1,308 to +1,666.
Ours leads at every airport and every airline with enough events, and on calm days, storm-warning days and FAA-program days.

A blend fit on one month and checked on the other gives Hamza's score a small weight and catches the same flights as ours alone (within 3).

Not run: Hamza's April to June 2026 months are his protected holdout, so neither model was scored there.

Files: comparison results in `reports/combined-round4/`, scripts in `scripts/combined-round4/`.
