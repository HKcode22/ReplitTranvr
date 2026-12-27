# Real added aviation source coverage: six US hubs, archived METAR, T−2/T−6

**Pilot 5B research, December 21, 2026. Fresh original source and model CI pending, not a completed coverage/accuracy claim.**

The original 163 saved combined v2/v3 peer model names include FAA, NWS, aircraft, METAR and TAF, but their source clock or coverage on the 20-million historical BTS sample is not yet established. The previously verified April 7-day team FAA+IEM TAF join had **14,764 original BTS flights from only ATL, ORD and STL**, each at four horizon proxies, not a 20-million flight fully joined data source.

This new experiment **actually expands a source-backed joint study to six airport origins**: ATL, ORD, STL plus **DEN, DFW and LAX** (Mountain, Central and Pacific timezones including DST). We reuse the existing public **IEM ASOS/METAR historical archive** rather than purchasing a new commercial service.

### Before training a single model

1. Acquire **10 official BTS monthly original files**, Jan/Apr/Jul/Oct 2025 and Jan–Jun 2026. Build an outcome-independent selected scheduled flight sample for these six airports with the same existing source cleaner and strict monthly original SHA.
2. Retrieve 60 bounded original public IEM ASOS station/month histories (6 stations × 10 distinct months) with exact original byte SHA, station identity, original observation timestamps and calendar validity. **No original 2025/26 receiver log is invented from today's archive download.**
3. For each original flight's published scheduled departure, calculate both T−6 and T−2 *retrospective cutoff proxies*, apply existing conservative **30-minute buffer + maximum 3h observation age**, and reject unknown/ambiguous DST times or conflicting most-recent METAR.
4. Produce and independently verify a **pre-fit original source QA file**: six airports, 10 months, 18 original + derived numerical weather features (temperature, dew point, wind/gust, visibility, age, recent three-hour trends, dewpoint depression, low-visibility/gust flags), per-horizon and train/cal/development availability, failures, missingness and source SHA. Real flight-weather vectors remain **private on the CI runner**.
5. Only after pre-fit QA passes, fit **six real CPU CatBoost models**: static schedule reference separately for cancellation/material60 and four weather-augmented versions (2 targets × T−2/T−6). Compare **same-flight** scheduled source rows and known target labels, calibrate using Jan–Mar 2026 only and grade on already-exposed Apr–Jun 2026; report top 5/10/20% daily advisor false reviews and paired date-block uncertainty. Save no trained weights or private individual flight data in the public artifact.

**Separate report is not proof we have 20 million weather-joined training flights.** If some IEM month/station is missing or genuinely incompatible, the source QA will fail and no model may be declared trained. Unknown observation is represented as **missing**, not "good weather". Forecast TAF is different from observed METAR. Further FAA/aircraft features must retain original issuance/receiver clocks, airline version/flight identity and source rights.

These experiments evaluate only BTS 10-month selected US domestic reporting carriers and airport-origin METAR weather; no current live commercial API provider, real-time partner feed, customer PNR, airline waiver/seat/fare, GPU, production database, UV022/main changes, or live TravelPlex booking.

[Source-first six-hub workflow](../.github/workflows/pilot-six-hub-weather.yml) · [new exact BTS source cohort exporter](../scripts/export-six-hub-weather.mjs) · [IEM weather source, QA and matched model engineer](../scripts/pilot_six_hub_methistory.py) · [owner research road map](PILOT_GENUINE_MULTIYEAR_RESULTS_AND_CI_TRIAGE.md).
