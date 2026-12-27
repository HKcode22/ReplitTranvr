# Pilot — training-only schedule and weather reference feature experiments

**UTC:** 2026-12-26T23:53:36.153Z  
**Pacific:** 12/26/2026, 15:53:36 PST  
**Parent pilot SHA:** `42e233b618992c99415ef240d8f6bb0cdfe3bacf`

## Owner priority correction
Focus remaining research before the December 27 18:00 PST science freeze on available lawful BTS, FAA, NOAA/IEM and preserved combined-team models; AeroDataBox acquisition, owner permissions and paid supervisor commissioning are delegated to Mahid and Almurtada and are not this batch's focus. No need to wait for paid activation or owner action. Parent exact offline [#51963818146](https://github.com/HKcode22/ReplitTranvr/actions/runs/51963818146) passed 922/922 with 571 checkpoints. Existing eight-fit clock encoding challenger was mixed/negative; prior reported historical tally 170 fits plus four calibrators. No existing model promoted.

## Fixed hypotheses before fitting
- Schedule context: eight outcome-free log counts from the four 2025 training schedule samples and four conditional shares provide numerical support for sparse carrier-route categories, route frequency, historical origin-hour bank, and carrier concentration. Zero is observed absence **in the training sample**, not no real-world service; undefined denominator stays missing. This is a sampled historical reference, not a live airport bank.
- Airport-relative weather: six midrank percentile transforms of temperature, dew point, wind, gust, visibility and temperature/dew spread using only finite training-period T120 METAR values at the same origin. Minimum 100 flight-weighted source rows per airport-feature; unavailable source stays unknown; constant values use midrank, not divide by zero. This is flight-weighted reference, not climatology, and no later weather reference or label is used.
- BTS-only schedule study: 9 vs 21 columns; 2 targets × 2 learners × 2 variants = eight intended actual fits.
- Joint BTS+FAA+IEM METAR study: fixed matched 39/51/45/57-column factorial baseline, schedule-support, relative-weather, both; 2 targets × 2 learners × 4 variants = sixteen intended actual fits. Original six-hub cohort and public original FAA/METAR vector hashes checked. Two independent CI matrix jobs concurrently, two target workers per job. Sources reconstructed from pinned public BTS archive and preserved FAA files; joint job requests historical public IEM archive, not paid flight data. No private flight vectors or weights uploaded; aggregate report and fit receipts only.

## Scientific limits and measurements
Train Jan/Apr/Jul/Oct 2025, calibrate Jan 2026, exposed comparison Feb–Mar 2026. Exclude April–June 2026 before feature fit and evaluation; protected dates not scored. All reference statistics fixed on the train role, not outcome-informed; comparisons are same-row and same learners, fixed 50/50 ensembles, Brier, AUC, AP, calibration and all-scheduled 10% review capacity, with paired day-block differences. No search on exposed development, independent prospective claim or automatic promotion. Fit evidence pending CI; 24 intended is not 24 completed. The canonical scientific/operational release decision remains LIVE_CUSTOMER_HOLD; available-data research proceeds independently from paid/consent gates.

## Artifacts
`scripts/pilot_train_reference_features.py`, `scripts/test_pilot_train_reference_features.py`, `.github/workflows/pilot-training-reference-models.yml`. Tests cover date/column isolation, training-only counts, unseen groups, midranks, missing weather, future query perturbations and nonfinite input. GitHub CI preflights and exact artifact readback required. No actual provider permission, new customer record, paid calls, or changes to main/UV022. Science freeze December 27 18:00 PST; code/evidence freeze December 28 20:00 PST; hard delivery December 28 23:59 PST.
