# Pilot canonical tier register

As of 2026-12-18. Read [README.md](README.md) for status semantics. Specific evidence links: [demo CI](https://github.com/HKcode22/ReplitTranvr/actions/runs/50225273006), [QA CI](https://github.com/HKcode22/ReplitTranvr/actions/runs/50225391827), [challenger run](https://github.com/HKcode22/ReplitTranvr/actions/runs/50224640333), [challenger report](../../reports/BTS_2024_2026_CHALLENGERS.md), [competitive strategy](../COMPETITIVE_STRATEGY.md), [sprint](../SEVEN_DAY_PILOT.md).

## Tier F

| ID | Status | Scope and evidence | Related IDs |
|---|---|---|---|
| F001 | VERIFIED | Initial demo inaccessible/unclear; token-free anonymous server and evidence panel implemented, HTTP regressions passed; real Replit visual walkthrough still open. | I001 T001 C001 |
| F002 | VERIFIED | Missing HHMM, contradictory delay labels, malformed rows, source-month mismatch; narrow regression repair, not population-wide proof. | I002 T002 |
| F003 | OPEN | Composite baseline produces many misses and false flags; 1m comparison still insufficient for live alerts. | I003 T003 C003 |
| F004 | VERIFIED | Cancellation and operated delay severity need separate denominators and uncertainty; real run 50272965698 succeeded; operational threshold and calibration remain open. | I004 T004 C004 |
| F005 | OPEN | Archived schedules and final tail are retrospective; true prediction-time identity and clocks not available. | W002 H005 C005 |
| F006 | OPEN | Full-population identity/codeshare dedup, timezone and demographic/coverage limitations not resolved. | W003 H002 |
| F007 | OPEN | 34 raw CSVs and candidate artifacts are temporary runner storage; durable registry/data access strategy not installed. | I005 S002 |
| F008 | BLOCKED | No permitted live status/itinerary feed, verified waiver/fare or prospective paired agency outcome data. | H006 C006 C007 |
| F009 | OPEN | Competitive advantage unproved; no paired vendor/agency workflow experiment. | H006 T006 C007 |
| F010 | OPEN | Independent fresh test beyond prior exposed historical dates not available; no release threshold approved. | H003 T007 |
| F011 | OPEN | Reference model lacks support counts; challengers report metrics but not deployed candidate weights. | I006 C001 C003 |

| F012 | OPEN | BTS contains final outcomes, not actual T−24/T−6/T−90 observations or assigned-tail history. | H005 C005 I014 |
| F013 | OPEN | Direct material CatBoost only captured 1713/8021 at 10% daily review budget; customer superiority unproven. | I011 T010 C003 |

| F014 | OPEN | No actual partner-approved Travelport itinerary email template, receiving mailbox, production PII hosting, or vendor credentials; synthetic .eml import only. | I016 C009 T014 |

| F015 | OPEN | User Replit git pull aborted on an untracked legacy .replit; old Run workflow still invokes absent tsx; pilot browser preview not verified in owner workspace. | W006 H010 I019 T016 C010 |

## Tier W

| ID | Status | Scope and evidence | Related IDs |
|---|---|---|---|
| W001 | VERIFIED | Historical static predictors omit dynamic disruption causes. Completed challenger experiment shows measurable but insufficient improvement; exact source of each miss unknown. | F003 T003 |
| W002 | VERIFIED | BTS publication follows operations, not frozen T-minus issue; final tail and actual weather are not preissue evidence. | F005 |
| W003 | OPEN | Coverage/selection/identity risks plausible; need full-source and subgroup evidence before attributing systematic error. | F006 |
| W004 | VERIFIED | GitHub runner cleanup and artifact expiry explain missing local CSVs; separate Replit filesystem is not CI disk. | F007 I005 |
| W005 | VERIFIED | Calibration can worsen loss under temporal shift; observed challenger results show that it is not automatic improvement. | F003 T003 |


| W006 | VERIFIED | Confirmed from owner shell: pilot .replit untracked collision stopped Git fast-forward; legacy Replit-selected Run task invokes tsx while Node server uses 8799. | F015 H010 |

## Tier H

| ID | Status | Scope and evidence | Related IDs |
|---|---|---|---|
| H001 | VERIFIED | One anonymous web interface loads verified model bytes and explains historical predictions; no booking data. | I001 T001 |
| H002 | IN_PROGRESS | Shared cleaning and explicit denominator accounting; follow with full identity/coverage audit and timezone mapping. | I002 T002 F006 |
| H003 | VERIFIED | Same cohort nested learning curve, train-only encoder, separate calibration and comparison dates; fresh test remains open. | I003 T003 F010 |
| H004 | VERIFIED | Fit cancellation and conditional operated-delay exceedance/quantile models, preserve nulls and target-specific denominators. | I004 T004 |
| H005 | OPEN | Bounded archived forecast feasibility with issued/valid time and UTC airport mapping; no final-tail shortcut. | F005 C005 |
| H006 | OPEN | Paired advisor experiment at predeclared review budget and verified action constraints, compare with incumbent process. | F008 F009 T006 |

| H007 | IN_PROGRESS | Prediction-first rich schedule, frozen history ablation and alternative models; no actual tail or future fields. | F003 C003 I011 T010 |

| H008 | IN_PROGRESS | Bounded prior aircraft leg with UTC, same-tail identity and retrospective cutoff-like filters; no as-of assignment proof. | I014 T013 F012 |

| H009 | VERIFIED | Strict limited email parser, ignored private index, authenticated local dashboard and synthetic main-style visual preview; actual Travelport email compatibility is still unverified. | I016 T014 F014 |

| H010 | IN_PROGRESS | Backup-only preservation and branch-guarded fast-forward recovery; independent Node health endpoint and actual preview HTTP proof; owner workspace validation pending. | F015 I019 T016 |

## Tier I

| ID | Status | Scope and evidence | Related IDs |
|---|---|---|---|
| I001 | VERIFIED | Anonymous demo, score explanation, metadata validation, hypothetical schedule comparison and startup helper implemented; CI 50225273006. | C001 T001 |
| I002 | VERIFIED | Shared BTS QA and leakage regression revision f95f58b; CI 50225391827 passed. | C002 T002 |
| I003 | VERIFIED | One-million sample Python challenger run 50224640333 completed; aggregate report retained in reports/BTS_2024_2026_CHALLENGERS.md. | C003 T003 |
| I004 | VERIFIED | Separate target code and real run 50272965698 completed; report BTS_2024_2026_SEPARATE_TARGETS.md. | C004 T004 |
| I005 | VERIFIED | Permanent source inventory, model hashes, beginner guide and install helper; does not establish durable raw data storage. | F007 C008 |
| I006 | VERIFIED | Portable sparse logistic JSON, real Python-to-Node synthetic parity passed 50300751124; not promoted, actual serving acceptance open. | F011 C003 |
| I007 | IN_PROGRESS | Actual archive 50301369309: zero of 14764 strict joins; diagnostic 50433523095 remote disconnect, bounded retry repair pending verification. | H005 C005 |
| I008 | VERIFIED | Competitive strategy and fresh tier tracking committed; no comparative performance claim. | C007 F009 |

| I009 | VERIFIED | Synthetic decision lab, competitive stop/pivot protocol, and HTTP/fixture CI 50300519425 passed; agency benefit not measured. | F009 C007 T008 |

| I010 | VERIFIED | Paired anonymous evaluator fixture passed 50301256246; real comparative evidence blocked. | F009 C007 T009 |

| I011 | VERIFIED | 50433523105 real 34-month column inventory and CatBoost/LightGBM rich vs base and frozen-history experiments completed; documented negative ablations. | H007 T010 C003 |
| I012 | IN_PROGRESS | Root Replit Run config committed; prior offline CI passed; actual workspace Run workflow confirmation pending. | C001 T011 |

| I013 | IN_PROGRESS | Exact registered portable research candidate retrieval, byte verification and score CLI; latest check pending. | I006 T012 C003 |

| I014 | VERIFIED | Corrected retrospective April same-tail association run 50455001973 passed; final tail remains hindsight and is NOT an as-of feature. | H008 T013 C005 |
| I015 | VERIFIED | Locked three output families and constrained seven-day competition strategy, sourced hypotheses not fake exclusivity. | F012 C003 |

| I016 | VERIFIED | Local saved .eml importer, HMAC idempotency, localhost authenticated review/upload and synthetic agency UI implemented; exact-head offline 50459586077 plus named Sunday booking 50459586078 passed, two synthetic formats. | H009 T014 C009 |
| I017 | VERIFIED | Official Travelport admin/certification path, full ML training run map, external source matrix and Sunday scope documented. | F014 C009 |

| I018 | VERIFIED | NOAA current KSTL/KBOS TAF/METAR bounded actual receipt CI 50459433939, with source field inventory and checksums only; not a historic T-minus feature. | T015 C005 |

| I019 | IN_PROGRESS | scripts/recover-pilot-workspace.sh, check-preview.mjs, pilot-checkpoint.mjs, healthz and separately runnable registered-model smoke workflow; exact-head verification pending. | H010 T016 C010 |

## Tier T

| ID | Status | Scope and evidence | Related IDs |
|---|---|---|---|
| T001 | VERIFIED | Demo HTTP/anonymous/metadata regressions passed 50225168472 and 50225273006; browser visual check not performed. | I001 C001 |
| T002 | VERIFIED | Source QA and postflight-feature invariance regression passed 50225391827. | I002 C002 |
| T003 | VERIFIED | Real 50224640333 704018 fit, 83307 calibration, 90629 comparison, 122046 held out; model performance is development-only. | I003 C003 |
| T004 | VERIFIED | Separate target fixture tests and empirical run 50272965698 succeeded; rare event threshold weak. | I004 C004 |
| T005 | IN_PROGRESS | Real archive acquisition 50301369309 zero matches; diagnostic remote disconnect, retry fixture added; interval semantics remain unqualified. | I007 C005 |
| T006 | BLOCKED | Paired prospective lead-time, advisor effort, policy correctness and action acceptance require permitted customer shadow data. | F008 C007 |
| T007 | OPEN | Fresh final unseen cohort, independent uncertainty, subgroup and declared decision acceptance. | F010 C003 |

| T008 | VERIFIED | Empirical fixed-budget ranking 50300751124 passed; at 10% reviews 1588 of 8021 captured, insufficient. | I009 C007 |

| T009 | VERIFIED | Paired evaluation fixture CI passed 50301256246; real agency evidence blocked. | I010 T006 C007 |

| T010 | VERIFIED | 50433523105 one-million-sample rich/static/history model comparison completed; no claim of commercial accuracy. | I011 H007 |
| T011 | IN_PROGRESS | Root Replit .replit and startup guide; verify actual Run workflow in user's environment. | I012 C001 |

| T012 | IN_PROGRESS | Research CLI validates candidate, parity, cohort and report hashes; actual new CLI invocation pending. | I013 C003 |

| T013 | VERIFIED | Empirical tail association run 50455001973 passed after decimal-flag repair; 8336 T6-like linked matches in restricted population; no as-of assignment. | I014 H008 |

| T014 | VERIFIED | Parser, privacy, deduplication, private auth/upload and public synthetic preview verified exact-head CI 50459586077 and Sunday CI 50459586078; no real partner-email fixture. | I016 C009 |

| T015 | VERIFIED | Real NOAA current endpoint 50459433939 returned 2 TAF and 2 METAR rows, stored aggregate metadata and actual fetch UTC times; no qualifying historical as-of schedule. | I018 C005 |

| T016 | IN_PROGRESS | Replit config, safe shell syntax, real HTTP mock fixture and real registered-model CI; owner Run workflow and browser proof pending. | I019 F015 |

## Tier C

| ID | Status | Scope and evidence | Related IDs |
|---|---|---|---|
| C001 | VERIFIED | Anonymous research demo and HTTP inference path; visual/customer usability not verified; no live notices. | I001 T001 |
| C002 | VERIFIED | Historical 34-month acquisition + shared sampled cleaning executable; population QA is separate open risk. | I002 F006 |
| C003 | IN_PROGRESS | Composite ML research: reference trained; challengers evaluated; candidate serving and fresh acceptance outstanding. | I003 I006 T003 T007 |
| C004 | VERIFIED | Separate historical cancellation and severity fit/eval completed; no live forecast or calibrated decision policy. | I004 T004 |
| C005 | IN_PROGRESS | Time-safe weather/aircraft feature feasibility and prospective source receipt integration. | I007 T005 |
| C006 | BLOCKED | Live itinerary/waiver/fare/policy evidence; no provider or customer authorization. | F008 |
| C007 | OPEN | Advisor workflow value and comparative proof, beyond anonymous demo. | F009 T006 |
| C008 | VERIFIED | Source-visible research provenance, guide, registry and reproducible commands; actual long-term storage unresolved. | I005 F007 |

| C009 | IN_PROGRESS | Operator-private scheduled-leg intake and separate public synthetic agency preview; no mailbox, real partner email mapping or production hosted dashboard. | I016 F014 T014 |

| C010 | IN_PROGRESS | Pilot preview server Node-only, anonymous historic model and separate synthetic agency page, with no production Replit publishing or main/UV022 changes. | F015 H010 I019 |

## Tier S

| ID | Status | Scope and evidence | Related IDs |
|---|---|---|---|
| S001 | VERIFIED | Separate pilot from UV022; reuse one cleaning path and no paid source, no production DB or original worker stack. | I002 C002 |
| S002 | VERIFIED | Large CSVs out of Git; small hashes and evidence in Git; temporary artifact not permanent storage. | I005 F007 |
| S003 | VERIFIED | One anonymous demo startup helper; no token required for anonymous schedule-only input. | I001 |
| S004 | VERIFIED | One heavy comparison workflow for related research; fast push regression independent; no repeat training for documentation edits. | I003 I004 |
| S005 | VERIFIED | One canonical tier register, generated counts, no duplicate old ledgers or imported status. | I008 |
| S006 | OPEN | Use bounded weather prototype and compare incremental value before full archive or new providers; no mandatory optional-source dependency. | H005 I007 |

| S007 | VERIFIED | Reused only agency-dashboard visual patterns from main; excluded old auth, GDS, PII and mixed legacy server; public anonymous demo isolated from private trip index. | I016 C009 |
| S008 | IN_PROGRESS | Keep legacy .replit only as a local backup; no tsx dependency, default Replit Run task or full old main React backend in pilot. | F015 I019 |
