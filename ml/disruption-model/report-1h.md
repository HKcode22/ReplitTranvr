# travnr horizon model, 1 hours before departure (travnr-horizon-logreg-v0.6)

- Data: trained on 2025-10 to 2026-08; tested on 2026-09. 6,487,430 training flights, 570,266 test flights; 23.8% disrupted in the test month.
- 72% of test flights had an earlier flight on the same plane that day; 13.7% had a known 15+ minute inbound delay 1h out.

| Method | Hit rate in top 10% | Share of disruptions caught (top 10%) | Hit rate in top 20% | AUC |
|---|---|---|---|---|
| Current rule-based score (short horizon weights) | 71.5% | 30.1% | 53.3% | 0.730 |
| Model, same information as the current score | 81.0% | 34.1% | 62.9% | 0.802 |
| Model plus airport today so far | 84.3% | 35.5% | 65.4% | 0.817 |
| Gradient boosted, same inputs | 87.1% | 36.6% | 67.4% | 0.831 |

Weather is the latest airport weather report at or before the scoring time, from the Iowa State airport weather archive, scored the same way as the live weather check; the rule-based score gets its weather points from it. FAA points are 0 because the historical files hold no FAA data. "airport today so far" is measured from the flights themselves.
