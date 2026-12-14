# travnr horizon model, 2 hours before departure (travnr-horizon-logreg-v0.6)

- Data: trained on 2025-10 to 2026-08; tested on 2026-09. 6,487,430 training flights, 570,266 test flights; 23.8% disrupted in the test month.
- 72% of test flights had an earlier flight on the same plane that day; 11.8% had a known 15+ minute inbound delay 2h out.

| Method | Hit rate in top 10% | Share of disruptions caught (top 10%) | Hit rate in top 20% | AUC |
|---|---|---|---|---|
| Current rule-based score (short horizon weights) | 62.8% | 26.4% | 48.7% | 0.708 |
| Model, same information as the current score | 76.8% | 32.3% | 60.2% | 0.786 |
| Model plus airport today so far | 80.0% | 33.7% | 62.7% | 0.800 |
| Gradient boosted, same inputs | 82.7% | 34.8% | 64.3% | 0.812 |

Weather is the latest airport weather report at or before the scoring time, from the Iowa State airport weather archive, scored the same way as the live weather check; the rule-based score gets its weather points from it. FAA points are 0 because the historical files hold no FAA data. "airport today so far" is measured from the flights themselves.
