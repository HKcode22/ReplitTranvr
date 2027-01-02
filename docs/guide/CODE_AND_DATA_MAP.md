# Code and data map

_Generated 2027-01-02 03:20 UTC. Captures mean: of all serious delays or cancellations, how many were in the 10% of flights an advisor would review each day (Jul-Aug 2025 / Sep-Dec 2025)._

## The one idea that removes most of the confusion
- **`server/` is the product that runs**, in JavaScript (`.mjs`): the live feed, advisor page, booking intake, and the official V3.1 model.
- **`scripts/` is the workshop**, mostly Python (`.py`): experiments, training, checks. The pilot candidate models and their small prediction service are here because they are research and not yet part of the product.
- They do **not** import each other today. Joining them is open work (items M1, R1).

## Folders
| Folder | What is in it |
|---|---|
| `server/ml/` | Feature building and scoring in JavaScript; `combined/` runs V3.1 |
| `server/live/` | Flight provider (AeroDataBox), FAA, weather, alerts, grading, advisor page (mostly Mahid; board options by Raya) |
| `server/booking/` | Itinerary email parsing and rebooking rules (waivers, ticket, corporate policy) |
| `server/integration/` | Booking API, API keys, webhooks (Raya); synthetic Concur intake |
| `server/demo/`, `server/ui/` | Public research preview |
| `scripts/` | Experiments `pilot_x*.py` / `pilot_e*.py`, their tests `test_pilot_*`, data downloaders |
| `models/combined/` | V1, V2, V3 official model files |
| `models/candidates/` | Saved research candidates (each folder has a README) |
| `tests/` | JavaScript product tests |
| `.github/workflows/` | What runs automatically on each push (training, tests) |
| `checkpoints-progress/` | One small immutable record per commit |
| `docs/guide/` | These plain-language guides |
| `governance/` | The plan and the scientific rules |

## The pilot candidate pipeline, file by file
| Step | File | What it does |
|---|---|---|
| 1 Download | `scripts/download_bts.py` | Gets monthly government flight files and records their fingerprints |
| 2 Build table | `pilot_e04_full_year_rich.py`, `pilot_bank_matrix.py` | Joins timetable, FAA notices and observed weather into one table |
| 3 Forecasts | `pilot_x30_full_forecast.py` | Reads airport forecasts issued before the cut-off |
| 4 Same-day status | `pilot_x56_census_candidate.py` | Share of earlier flights already badly late |
| 5 Usual inbound | `pilot_x46_usual_inbound.py` | Which flight normally brings this aircraft in |
| 6 Train and test | `pilot_x71_forecast_candidate.py` and other `pilot_x*` | Fit on Jan-Apr, adjust percentages on May-Jun, test on Jul-Aug and Sep-Dec |
| 7 Save | `models/candidates/pilot-*` | Model files plus `model.json` with fingerprints |
| 8 Load | `pilot_candidate_scorer.py` | Refuses changed files |
| 9 Live inputs | `pilot_live_features.py`, `pilot_forecast_features.py`, `pilot_portable_features.py` | Builds the same inputs from a status snapshot |
| 10 Serve | `pilot_scoring_service.py` | Checks the request, picks a model or refuses |
| 11 Record | `pilot_shadow_log.py` | Writes each prediction once; adds outcomes later |
| 12 Show | `pilot_shortlist_page.py`, `pilot_demo.py` | Advisor list |
| 13 Booking in | `pilot_booking_adapter.py` | Booking format -> predictions (new) |
| 14 Check | `pilot_x75_rehearsal.py`, `pilot_x95_candidate_audit.py` | Same answers as research? Where is it wrong? |

## Data: what we got, from where, and what we did with it
| Source | What | Months | Used for | Catch |
|---|---|---|---|---|
| BTS (US government, free) | Every domestic flight: times, delays, cancellation, tail | Six-hub candidates: all 2025. All-airport: 2024 (April excluded after the incident) and 2025. Early studies listed 2024-Oct 2026 | Labels (what happened) and replayed "status" | Published about 2 months late; not a live feed |
| FAA advisories (fly.faa.gov) | Ground stops and delay programs with issue times | 2025, parts of Dec 2024 and Jan-Mar 2026 | `retained_*`, `net_faa_*` inputs | No proof of when we would have received them |
| Iowa State archive (mesonet) weather reports | Airport observations (METAR) | Same as training | `wx_*`, `trend_*`, `peer_wx_*`, `dest_wx_*` inputs | Same receipt gap |
| Iowa State archive forecasts | Airport forecasts (TAF) | 2025, six hubs | `*_full_taf_*` inputs | Issue time stands in for receipt |
| NOAA / NWS | Current weather | Live experiment and readiness checks | Live server | Not used to train pilot candidates |
| AeroDataBox (paid) | Live airport boards and flight status | Live experiment only | Mahid's experiment | I made no calls |
| FAA aircraft registry | Aircraft age and type | Live server | Live inputs | Not in pilot candidates |

**Not used:** any real traveler, booking or ticket data. Months April-June 2026 are restricted and July-October 2026 protected by the [data standard](../../governance/ML_SCIENCE/DATA_AND_EVALUATION_STANDARD.md).

Raw downloads are not stored in Git; each CI job downloads them and records fingerprints.
