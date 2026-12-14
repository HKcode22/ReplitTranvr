# travnr horizon model, 6 hours before departure (travnr-horizon-logreg-v0.6)

- Data: trained on 2025-10 to 2026-08; tested on 2026-09. 6,487,430 training flights, 570,266 test flights; 23.8% disrupted in the test month.
- 72% of test flights had an earlier flight on the same plane that day; 1.0% had a known 15+ minute inbound delay 6h out.

| Method | Hit rate in top 10% | Share of disruptions caught (top 10%) | Hit rate in top 20% | AUC |
|---|---|---|---|---|
| Current rule-based score (medium horizon weights) | 43.7% | 18.4% | 40.2% | 0.667 |
| Model, same information as the current score | 52.5% | 22.1% | 46.5% | 0.714 |
| Model plus airport today so far | 58.4% | 24.6% | 49.3% | 0.727 |
| Gradient boosted, same inputs | 61.7% | 26.0% | 51.1% | 0.739 |

Weather is the latest airport weather report at or before the scoring time, from the Iowa State airport weather archive, scored the same way as the live weather check; the rule-based score gets its weather points from it. FAA points are 0 because the historical files hold no FAA data. "airport today so far" is measured from the flights themselves.
