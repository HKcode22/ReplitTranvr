# Actual BTS 2024 March material-outcome daily review-budget comparison

**Real GitHub Actions evidence:** [run 50473283026](https://github.com/HKcode22/ReplitTranvr/actions/runs/50473283026), exact code `d1b5421f1363b18dee9d41f6af2f35cb5ee4d095`, completed SUCCESS. Source: four official 2024 BTS monthly archives; **2,240,444** parsed rows, 120,000 sampled composite-eligible rows. This report records model comparisons, not live partner predictions.

## Locked chronology
January 2024: 29,428 fitted schedule-only examples; February: 27,654 independent intercept-calibration examples; March: 31,917 development examples with **2,492** eligible direct material events (cancelled OR operated gate departure delay >=60 minutes). April: **31,001 sealed rows; outcomes were not evaluated**. The same 31 March service dates and event-eligible legs are compared under predeclared 5%, 10%, and 20% per-date review capacities.

| Predeclared daily capacity | Actual reviewed | Material cases caught | Material cases missed | False reviews | Capture/recall | Precision | Expected cases caught by uniform random daily review | Lift over random expectation |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 5% | 1,614 | 130 | 2,362 | 1,484 | 5.22% | 8.05% | 125.97 | 1.032× |
| 10% | 3,207 | 275 | 2,217 | 2,932 | 11.04% | 8.57% | 250.30 | 1.099× |
| 20% | 6,397 | 568 | 1,924 | 5,829 | 22.79% | 8.88% | 499.45 | 1.137× |

Capacity is calculated as ceil(fraction × eligible flights) separately per BTS reported **service date**, hence total fractions differ slightly from exactly 5/10/20%. Ties are resolved deterministically by flight identity, never outcome. Uniform random references are **analytical expectations conditional on each day's known development outcomes**, not an observed random experiment, a competing vendor, or an actual TravelPlex workflow. They are not evidence of prospective lead time or actionability.

### Scientific conclusion
The direct-material logistic model is **only marginally above uniform random expected capture** at all three reviewer capacities. At 10%, the excess is approximately 24.70 events above a 250.30 uniform expectation, with 2,932 false reviews. It captures only 11.04% of material events and misses 2,217; increasing to 20% still misses 1,924. These results do **not** justify customer alerts, actual agency efficiency claims or claims of superiority to FlightAware/other incumbent status feeds. Avoid choosing the most flattering percentage after observing March: all three were specified before this real experiment.

The independent six-head benchmark remains **2/6 heads with lower March Brier than the January-only constant risk** (cancellation and operated>=15). The direct material March Brier is 0.073985 versus constant 0.073547; model gate status is `RESEARCH_MODEL_FAILS_BASELINE_GATE`. April stayed sealed. Source records are not complete T−6 snapshots and no physical gate-out/aircraft/weather rights are established.

Next scientific work: compare the simpler **train-only smoothed carrier/route** benchmark on the **same March rows**, then decide whether the sparse logistic deserves further study. A separate run is required for that comparator; do not infer it from this result. Subsequently require genuine as-of source availability and prospective labels before any real T-minus claim. No model promoted or published.
