# travnr horizon model, 24 hours before departure (travnr-horizon-logreg-v0.4)

- Data: trained on 2025-10 to 2026-08; tested on 2026-09. 6,487,430 training flights, 570,266 test flights; 23.8% disrupted in the test month.
- 72% of test flights had an earlier flight on the same plane that day; 0.0% had a known 15+ minute inbound delay 24h out.

| Method | Hit rate in top 10% | Share of disruptions caught (top 10%) | Hit rate in top 20% | AUC |
|---|---|---|---|---|
| Current rule-based score (medium horizon weights) | 39.6% | 16.7% | 37.1% | 0.642 |
| Model, same information as the current score | 50.0% | 21.0% | 44.6% | 0.703 |
| Model plus airport today so far | 50.0% | 21.0% | 44.6% | 0.703 |
| Gradient boosted, same inputs | 52.9% | 22.2% | 46.5% | 0.714 |

Weather is the latest airport weather report at or before the scoring time, from the Iowa State airport weather archive, scored the same way as the live weather check; the rule-based score gets its weather points from it. FAA points are 0 because the historical files hold no FAA data. "airport today so far" is measured from the flights themselves.
