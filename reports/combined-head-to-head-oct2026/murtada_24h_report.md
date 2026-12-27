# travnr horizon model, 24 hours before departure (travnr-horizon-logreg-v0.4)

- Data: trained on 2025-10 to 2026-09; tested on 2026-10. 7,057,696 training flights, 623,037 test flights; 20.5% disrupted in the test month.
- 73% of test flights had an earlier flight on the same plane that day; 0.0% had a known 15+ minute inbound delay 24h out.

| Method | Hit rate in top 10% | Share of disruptions caught (top 10%) | Hit rate in top 20% | AUC |
|---|---|---|---|---|
| Current rule-based score (medium horizon weights) | 37.1% | 18.1% | 34.7% | 0.656 |
| Model, same information as the current score | 45.1% | 21.9% | 39.4% | 0.695 |
| Model plus airport today so far | 45.1% | 22.0% | 39.4% | 0.695 |
| Gradient boosted, same inputs | 48.8% | 23.8% | 41.3% | 0.707 |

Weather is the latest airport weather report at or before the scoring time, from the Iowa State airport weather archive, scored the same way as the live weather check; the rule-based score gets its weather points from it. FAA points are 0 because the historical files hold no FAA data. "airport today so far" is measured from the flights themselves.
