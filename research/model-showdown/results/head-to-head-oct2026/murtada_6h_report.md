# travnr horizon model, 6 hours before departure (travnr-horizon-logreg-v0.6)

- Data: trained on 2025-10 to 2026-09; tested on 2026-10. 7,057,696 training flights, 623,037 test flights; 20.5% disrupted in the test month.
- 73% of test flights had an earlier flight on the same plane that day; 0.9% had a known 15+ minute inbound delay 6h out.

| Method | Hit rate in top 10% | Share of disruptions caught (top 10%) | Hit rate in top 20% | AUC |
|---|---|---|---|---|
| Current rule-based score (medium horizon weights) | 40.2% | 19.6% | 36.3% | 0.670 |
| Model, same information as the current score | 46.8% | 22.8% | 40.5% | 0.703 |
| Model plus airport today so far | 53.3% | 25.9% | 43.8% | 0.722 |
| Gradient boosted, same inputs | 56.0% | 27.3% | 45.3% | 0.731 |

Weather is the latest airport weather report at or before the scoring time, from the Iowa State airport weather archive, scored the same way as the live weather check; the rule-based score gets its weather points from it. FAA points are 0 because the historical files hold no FAA data. "airport today so far" is measured from the flights themselves.
