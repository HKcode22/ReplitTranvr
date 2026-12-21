# Pilot canonical tier register

As of 2026-12-19 UTC, Sunday checkpoint Dec 20. Read [README.md](README.md) for status semantics. Specific evidence links: [demo CI](https://github.com/HKcode22/ReplitTranvr/actions/runs/50225273006), [QA CI](https://github.com/HKcode22/ReplitTranvr/actions/runs/50225391827), [challenger run](https://github.com/HKcode22/ReplitTranvr/actions/runs/50224640333), [challenger report](../../reports/BTS_2024_2026_CHALLENGERS.md), [competitive strategy](../COMPETITIVE_STRATEGY.md), [sprint](../SEVEN_DAY_PILOT.md).

## Tier F

| ID | Status | Scope and evidence | Related IDs |
|---|---|---|---|
| F001 | VERIFIED | Initial demo inaccessible/unclear; token-free anonymous server and evidence panel implemented, HTTP regressions passed; real Replit visual walkthrough still open. | I001 T001 C001 |
| F002 | VERIFIED | Missing HHMM, contradictory delay labels, malformed rows, source-month mismatch; narrow regression repair, not population-wide proof. | I002 T002 |
| F003 | OPEN | Composite baseline produces many misses and false flags; 1m comparison still insufficient for live alerts. | I003 T003 C003 |
| F004 | VERIFIED | Cancellation and operated delay severity need separate denominators and uncertainty; real run 50272965698 succeeded; operational threshold and calibration remain open. | I004 T004 C004 |
| F005 | OPEN | Archived schedules and final tail are retrospective; true prediction-time identity and clocks not available. | W002 H005 C005 |
| F006 | OPEN | Legacy composite mode quarantines sampled normalized predictor/outcome conflicts; schedule-only family mode now quarantines every sampled repeated identity without outcome comparison (synthetic tests only, exact-head CI pending); full-population identity/codeshare dedup, timezone and demographic/coverage limitations remain unresolved. Repeated complete source bytes are rejected and sampling fraction is strict; selected family reservoir identities are rescanned against valid schedule rows in all sources, with SHA-256 stability checks, to quarantine repeats outside the reservoir (synthetic fixtures only); unsampled identities and full-population dedup remain unresolved. Regression fixtures only; previous metrics require cohort-matched rerun. | W003 H002 |
| F007 | OPEN | 34 raw CSVs and candidate artifacts are temporary runner storage; durable registry/data access strategy not installed. | I005 S002 |
| F008 | BLOCKED | No permitted live status/itinerary feed, verified waiver/fare or prospective paired agency outcome data. | H006 C006 C007 |
| F009 | OPEN | Competitive advantage unproved; no paired vendor/agency workflow experiment. | H006 T006 C007 |
| F010 | OPEN | Independent fresh test beyond prior exposed historical dates not available; no release threshold approved. | H003 T007 |
| F011 | OPEN | Reference model lacks support counts; challengers report metrics but not deployed candidate weights. | I006 C001 C003 |

| F012 | OPEN | BTS contains final outcomes, not actual T−24/T−6/T−90 observations or assigned-tail history. | H005 C005 I014 |
| F013 | OPEN | Direct material CatBoost only captured 1713/8021 at 10% daily review budget; customer superiority unproven. | I011 T010 C003 |

| F014 | OPEN | No actual partner-approved Travelport itinerary email template, receiving mailbox, production PII hosting, or vendor credentials; synthetic .eml import only. | I016 C009 T014 |

| F015 | VERIFIED | Owner preserved original untracked .replit, fast-forwarded to f0fda808, passed 37 local tests and generated 84-tier checkpoint. New active port conflict is tracked in F016. | W006 H010 I019 T016 C010 |

| F016 | IN_PROGRESS | Original 8799 collision bypassed by registered Node 8800 default; owner localhost PILOT_PREVIEW_PASS and actual 44-test checkout proven. Separate selected Replit Run task still attempts legacy tsx; browser Preview unconfirmed. | W007 H011 I020 T017 C010 |

| F017 | OPEN | Real prospective T−24/T−6/T−90 source-issued receipts, independent schedule history, assignment and POST labels absent; only real manual capture timestamps recorded. | H012 I024 T019 C012 |

| F018 | OPEN | Owner local branch diverged at 1142e49; old sync failed, latest npm scripts absent locally. Guarded .replit-only recovery implemented/tested; actual owner-local commit content and recovery still unverified. | W008 I025 T020 |

| F019 | IN_PROGRESS | Private advisor rules research checks operator-typed ticket facts with no live waiver, airline-action, GDS, fare, inventory or partner-policy feed. All private browser verdicts, refund/cost/payer/routing and PNR lines now fail closed to agent verification; genuine policy applicability and operator acceptance remain open. | F008 C006 I116 T111 |

## Tier W

| ID | Status | Scope and evidence | Related IDs |
|---|---|---|---|
| W001 | VERIFIED | Historical static predictors omit dynamic disruption causes. Completed challenger experiment shows measurable but insufficient improvement; exact source of each miss unknown. | F003 T003 |
| W002 | VERIFIED | BTS publication follows operations, not frozen T-minus issue; final tail and actual weather are not preissue evidence. | F005 |
| W003 | OPEN | Coverage/selection/identity risks plausible; need full-source and subgroup evidence before attributing systematic error. | F006 |
| W004 | VERIFIED | GitHub runner cleanup and artifact expiry explain missing local CSVs; separate Replit filesystem is not CI disk. | F007 I005 |
| W005 | VERIFIED | Calibration can worsen loss under temporal shift; observed challenger results show that it is not automatic improvement. | F003 T003 |


| W006 | VERIFIED | Confirmed from owner shell: pilot .replit untracked collision stopped Git fast-forward; legacy Replit-selected Run task invokes tsx while Node server uses 8799. | F015 H010 |

| W007 | VERIFIED | Local 8799 collision and HTTP 404 for current /healthz proven by owner shell; no evidence proving which process owns listener. | F016 H011 |

| W008 | VERIFIED | Owner actual logs show healthy registered model on 8800 and separate local Git divergence, not missing GitHub scripts or a failed model. | F018 I025 |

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

| H010 | VERIFIED | Backup and branch-guarded fast-forward proved in owner Replit shell; 37/37 tests and local checkpoint passed. Browser route separate F016. | F015 I019 T016 |

| H011 | VERIFIED | Registered model 8800 Node process and local HTTP preview check confirmed in owner's shell; only legacy Run selector/browser remains open. | F016 I020 T017 |

| H012 | IN_PROGRESS | Small actual-now anonymous schedule capture design with independent window candidates; source issue/receipt qualification and operational labels still missing. | F017 I024 T019 |

## Tier I


| ID | Status | Scope and evidence | Related IDs |
|---|---|---|---|
| I001 | VERIFIED | Anonymous demo, score explanation, metadata validation, hypothetical schedule comparison and startup helper implemented; CI 50225273006. Local browser exercise of synthetic preset and keyboard-scroll decision table; this working-tree change needs exact-head CI. Actual Replit browser verification remains OPEN. | C001 T001 |
| I002 | VERIFIED | Shared BTS QA and leakage regression revision f95f58b; CI 50225391827 passed. | C002 T002 |
| I003 | VERIFIED | One-million sample Python challenger run 50224640333 completed; aggregate report retained in reports/BTS_2024_2026_CHALLENGERS.md. | C003 T003 |
| I004 | VERIFIED | Separate target code and real run 50272965698 completed; report BTS_2024_2026_SEPARATE_TARGETS.md. | C004 T004 |
| I005 | VERIFIED | Permanent source inventory, model hashes, beginner guide and install helper; does not establish durable raw data storage. | F007 C008 |
| I006 | VERIFIED | Portable sparse logistic JSON, real Python-to-Node synthetic parity passed 50300751124; not promoted, actual serving acceptance open. | F011 C003 |
| I007 | IN_PROGRESS | Weather diagnostic 50455002018 passed: 11843/14764 bounded candidate intervals, but ZERO qualified weather model inputs. Forecast validity and as-of receipts open. | H005 C005 |
| I008 | VERIFIED | Competitive strategy and fresh tier tracking committed; no comparative performance claim. | C007 F009 |

| I009 | VERIFIED | Synthetic decision lab, competitive stop/pivot protocol, and HTTP/fixture CI 50300519425 passed; agency benefit not measured. | F009 C007 T008 |

| I010 | VERIFIED | Paired anonymous evaluator fixture passed 50301256246; real comparative evidence blocked. | F009 C007 T009 |

| I011 | VERIFIED | 50433523105 real 34-month column inventory and CatBoost/LightGBM rich vs base and frozen-history experiments completed; documented negative ablations. | H007 T010 C003 |
| I012 | IN_PROGRESS | Root Replit Run config committed; prior offline CI passed; actual workspace Run workflow confirmation pending. | C001 T011 |

| I013 | IN_PROGRESS | Exact registered portable research candidate retrieval, byte verification and score CLI; latest check pending. | I006 T012 C003 |

| I014 | VERIFIED | Corrected retrospective April same-tail association run 50455001973 passed; final tail remains hindsight and is NOT an as-of feature. | H008 T013 C005 |
| I015 | VERIFIED | Locked three output families and constrained seven-day competition strategy, sourced hypotheses not fake exclusivity. | F012 C003 |

| I016 | VERIFIED | Two-format synthetic .eml import, HMAC idempotency and protected local review CI 50459586078 plus real-model website one-command Sunday smoke 50465147671; no real mailbox/partner sample. | H009 T014 C009 |
| I017 | VERIFIED | Official Travelport admin/certification path, full ML training run map, external source matrix and Sunday scope documented. | F014 C009 |

| I018 | VERIFIED | NOAA current KSTL/KBOS TAF/METAR bounded actual receipt CI 50459433939, with source field inventory and checksums only; not a historic T-minus feature. | T015 C005 |

| I019 | VERIFIED | Registered-model preview smoke 50462972933 and offline 50462972857 passed; owner sync to f0fda808 verified, browser route still OPEN F016. | H010 T016 C010 |

| I020 | VERIFIED | Read-only port diagnostic and development-only Replit default 8800 map tested with actual model in 50464348583; occupied 8799 untouched. | H011 T017 C010 |
| I021 | VERIFIED | No raw email SHA in new booking index; sanitizer drops legacy custom fields and CLI acknowledges schedules remain sensitive. Booking CI 50463894162. | C009 T018 |
| I022 | VERIFIED | Three-family research probability, nesting and quantile contract with explicit missing abstention; offline CI 50463953654. | C003 T018 |
| I023 | VERIFIED | Public /research scoreboard of real CPU training, negative ablations and unpromoted models; preview CI 50464049826 passed. | C001 T017 |

| I024 | VERIFIED | Append-only local prospective manual schedule capture, no caller backdating, PII or provider; offline CI 50464991146. Two-format plus live HTTP Sunday smoke added separately. | H012 T019 C012 |

| I025 | VERIFIED | Guarded pilot sync retains Replit-only divergent local commits in named backup branch, refuses any local code divergence; disposable Git CI 50466736004 passed. | F018 T020 |
| I026 | VERIFIED | Read-only shadow journal audit rejects fabricated UTC/horizon/qualification fields, counts real capture density and exact duplicates; CI 50466784370 passed. | T021 C012 |

| I027 | VERIFIED | Writer and audit share one strict UTC/PII/qualification validator; existing insecure file modes and wrong envelope schema refused. Distinct manual-schedule horizon counts avoid repeat/synthetic inflation. Exact CI 50472248517, 50472294695 PASS; still unqualified source evidence. | T022 C012 F017 |

| I028 | VERIFIED | As-of feature gate rejects calendar-normalized UTC and submillisecond input before any source field qualification; exact offline CI 50472351286 PASSED, not real provider evidence. | T023 F017 C005 |

| I029 | VERIFIED | Bounded Sunday selftest differentiates vacant, verified and foreign listener; launches pinned historical model on vacant port, checks live HTTP and fictional booking, then stops only own child. Real-model CI 50473007844 PASSED; Replit UI still unverified. | T024 F016 C010 |

| I030 | VERIFIED | 5/10/20% same-BTS-service-date material review benchmark measured on 31,917 March real BTS rows; only 1.032–1.137× uniform expected capture. Real run 50473283026; no actionable T-6 accuracy. | T025 C003 F003 |

| I031 | VERIFIED | Train-only carrier/route smoothed-rate comparator fitted to genuine Jan 2024 BTS; same-row March Brier beats logistic 3/6 heads but direct material fails constant. Source-backed CI 50473390738. | T026 C003 F003 |

| I032 | VERIFIED | Source selection is outcome-blind; 2,240,444 official BTS rows, 120,000 sampled; per-head observed-label denominators and ambiguous-identity quarantine verified in 50475016369. No observed model gain. | T027 C003 F006 |

| I033 | VERIFIED | Actual 31-date March paired Brier uncertainty on six heads; direct material interval versus Jan constant [-.001149,.002055] crosses 0. Real 50475016369; no operational acceptance. | T028 C003 F003 |

| I034 | VERIFIED | Real 50475016369 verified six family training-support maps; 28,333 Jan operated-label rows vs 29,428 cancel/material. Scorer abstains for any unsupported family. | T029 C003 F006 |

| I035 | VERIFIED | Actual unsampled Jan–Mar BTS 1,658,258 valid source records audited; six extreme numeric departure delays flagged (4 Jan, 2 March), April outcome stats withheld. CI 50476070226. Bounds remain research-sensitive. | T030 F006 C003 |

| I036 | VERIFIED | Real BTS 50476070226 compared 9 schedule tokens to 5 extra interactions, source/time matched; interactions 0/6 Brier wins and 75.77% unique-token hash collision fraction. Experiment retained, not promoted. | T031 C003 F003 |

| I037 | VERIFIED | Real feature ablation and development-only all-raw-source QA completed with trained weights, SHA-matched synthetic scores and 0/6 richer Brier improvements; CI 50476070226. No release. | T032 I035 I036 C003 |

| I038 | VERIFIED | Authentic 50477543604 completed six fixed CatBoost Jan-fit Feb-calibrated March-evaluated models and six SHA256-bound CBM artifacts; 5/6 Brier heads improved vs Node, material rank still weak. April sealed. | T033 C003 C004 |

| I039 | VERIFIED | Real archived six CBMs reloaded and SHA checked with Feb intercept, true historical synthetic score and tamper denial in run 50479029497; no coverage/production approval. | T034 C003 F007 |

| I040 | VERIFIED | Actual 1,220,875 official May/June 2024 BTS records, frozen 120k later-date cohort evaluated without refit. Direct material .099199 vs Jan constant .096651 (worse). Real run 50479474224; no promotion. | T035 C003 F010 |

| I041 | VERIFIED | SHA-checks six authentic CBMs vs frozen original and later BTS source; verified 50480252042. Research-valid but May/June material Brier skill -2.64%; customer release refused. | T036 C003 F010 |

| I042 | VERIFIED | 14 original exact SHA/status CI links, model stages and failure/root cause indexed atop CHECKPOINTS; GitHub API metadata CI 50480783483 and 50480901740 PASSED. | T037 C003 |

| I043 | VERIFIED | Authentic 50480901816 six CBMs + 120k May/June schedules, May-only intercept and June untouched evaluation. Material .095461→.094661 but Jan constant .093324 still wins; NO GO. | T038 C003 F010 |

| I044 | VERIFIED | Actual 50482298739 trained six 2023 pre-cutoff four-season + Jan24 CBMs on 100k additional source schedules; all six same-March Brier improved, material still fails expanded constant. | T039 F010 C003 |

| I045 | VERIFIED | Manual exact-version T24/T6/T90 pairwise/triple overlap and duplicate/changed schedule guard, 0 qualified forecasts, passed 50482864424 regression. | T040 C003 F008 |

| I046 | VERIFIED | Authentic May/June BTS real 50483712377 verified same 120k source and all 12 CBM SHAs, Feb offsets, 6/6 paired Brier gain; material still > Jan constant; no model promotion. | T041 F010 C003 |

| I047 | VERIFIED | Actual 50484447159 hashes all 12 genuine trained CBMs, 2023/2024 sources, Feb offsets, same 120k and six metrics; technical pass but customer release refused. | T042 F010 C003 |

| I048 | VERIFIED | Actual 50485955787: six original SHA-bound CBMs, 120k MayJune; 2366 raw severity cross, material direct .098238/composed .096462/Jan constant .096651; research only. | T043 C003 F010 |

| I049 | VERIFIED | Actual 50486512593 downloaded and SHA-verified all six 2023-season CBMs, applied frozen Feb offsets, scored fictional March24 only, enforced research-only/PII/live date refusal. | T044 F010 C003 |
| I050 | VERIFIED | Paired advisor/comparator evaluator rejects extra/private fields, reports known-outcome fully monitored rates and scales to 130k matched pairs; exact pilot offline CI 50488275483 passed. Added matched discordance and deterministic unknown-monitoring bounds by known outcome; 50581771131 offline PASS. Synthetic only; partner comparison remains unproven. | T045 C007 F009 |
| I051 | VERIFIED | Strict research candidate schedule token consistency, explicit inadequate-support override label and 2/2 local regressions verified by exact-head pilot CI 50488407889; no model promotion. | T046 C003 F011 |
| I052 | VERIFIED | Fixed reviewer capacity accounting exposes actual fraction/rounding and invalid dates; exact-head 50488511711 green with 120 offline tests. No customer workload evidence claimed. | T047 C007 F009 |
| I053 | VERIFIED | Validation now fail-closes unknown train labels, impossible days and train/validation chronology, with deterministic bounded Brier bootstrap; exact-head CI 50488741802 passed. No new data/model claims. | T048 C003 F010 |
| I054 | VERIFIED | Canonical manual schedule identity avoids object-order inflated distinct schedules/horizon captures; exact-head pilot CI 50488825024 passed, no qualified source receipts. | T049 C012 F017 |
| I055 | VERIFIED | Demo scorer refuses partial model-support policy, normalizes hypothetical carrier policy, and corrects port 8800 instructions; exact-head pilot CI 50488905203 PASS. No Replit browser verification. | T050 C001 C010 F016 |
| I056 | VERIFIED | Strict model fit/evaluate binary-label and partition Gregorian-date guards passed exact-head pilot CI 50488994322; original model artifacts unchanged. | T051 C003 F006 |
| I057 | VERIFIED | BTS pre-read and parsed-stream SHA agreement with BOM/quoted sample passed exact-head CI 50489091272; old source experiments still keep original pins. | T052 C002 F007 |
| I058 | VERIFIED | Shared normalized nine-token contract for family, smoothed-rate, interactions and portable scoring; exact-head pilot CI 50489508664 PASS. Research only; no model promotion. | T053 C003 F006 |
| I059 | VERIFIED | Matched six-head monthly Brier/logloss, two train-only references and low-support guards passed corrected exact-head CI 50489696354 (initial 50489638964 floating assertion failure documented). No model promotion. | T054 C003 C004 |
| I060 | VERIFIED | Training-only empirical conditional operated q10/median/q90, cancellation/missing exclusion and development pinball implemented, exact-head pilot CI 50489820720 green. No real BTS quantile metrics or prospective claims yet. | T055 C003 C011 |
| I061 | VERIFIED | Actual official BTS 50489924170 PASS at 55d72c550a4b, 2,240,444 raw rows/120k schedule-first; six-head trained and q10/50/90 observed. Material Brier .074250 vs train-only .073544 (worse); 10% daily review recall 258/2492, no promotion. Full evidence report pinned. | T056 C003 C004 C008 |
| I062 | VERIFIED | Model/report SHA and six-head source/cohort crosscheck via new four-file scorer; offline exact-head 50490556391 passed 143/143 including updated legacy fixtures. Real source-backed four-file scorer CI 50490556393 was still running at author time; no customer model. | T057 C003 C008 |
| I063 | VERIFIED | Real BTS 50490781278 PASS: full-six train-support coverage only 14,877/31,917=46.61%; 17,040 abstain; material support-qualified 15,338/31,917 and Brier .080197 worse than same-row Jan constant .078702. Model SHA unchanged; real report SHA 842588146cce. No customer model. | T058 C003 C011 |
| I064 | VERIFIED | Private synthetic itinerary source and index value/mode/symlink guards passed exact-head 50491094440 (150/150 tests) and independent synthetic booking 50491094438 (8/8 tests, end-to-end PASS). No real inbox/provider rights. | T059 C009 F014 |
| I065 | VERIFIED | Genuinely fitted 3-quantile pinball SGD Jan-only from 28,332 observed operated BTS flights; real source 50491964171 PASS, March n31,647: q10 2.24578 vs ref 2.24977, median 9.10877 WORSE than ref 9.08421, q90 10.04255 vs ref 10.36148. Raw crossing 42; coverage 7.71/45.60/88.51%, no promotion. | T060 C003 C011 |
| I066 | VERIFIED | Fit min-25 vs audit min-1 row contract and batched single 3x8192 integrity scan; exact-head offline 50491964185 and real BTS 50491964171 passed after root-cause repair. Failed 50491775675/50491775562 and 50491873421/50491873395 preserved. | T061 C003 |
| I067 | VERIFIED | Corrected projected quantile CDF and source-backed true pinball/coverage readback; offline 50491964185 and genuine 50491964171 PASS. No release; full numeric card in reports/BTS_2024_OPERATED_QUANTILE_REGRESSION.md. | T062 C003 |
| I068 | VERIFIED | Exact-head 50492146626 offline PASS on train-order invariance/paired report SHA and source 50492146658 PASS. Model SHA ed2a7061976a7aa15ae3f4dd659eb25a76813de676fd0b742c2ac6e09879cbbf, report SHA 3fbbc65defd4b5bcc6f45720594356fbb46803314090881847590873942443e0; q10/50/90 losses essentially unchanged from prior source, 42 raw crossings, no customer release. | T063 C003 C008 |
| I069 | VERIFIED | Real official BTS source 50562874674 PASS, artifact SHA verified: of 31,917 March schedules 14,877 scoreable, 1,215 of 2,492 material events unscorable. At 10% all-scheduled/day budget learned score catches 343 vs train-only smoothed rate 245 with 2,864 false reviews. Same learned model Brier still worse constant; no customer ready. | T064 C003 C007 |
| I070 | VERIFIED | Exact-head 50563132641 offline PASS 162/162 and registered-model HTTP/fictional Sunday end-to-end 50563132660 PASS; SIGTERM/port free proved before selftest PASS, no foreign process killed. Actual owner Replit Run/browser remains unverified. | T065 C001 C010 |

| I071 | VERIFIED | Add frozen-training-only support bottleneck counts per dimension and family, sole missing dimensions and service-day coverage; enforce canonical six target identities and strict civil dates. No threshold or weights change; 50564085372 source PASS and 50564085318 offline PASS, route missing 16935, sole route 13874. | T066 C003 |

| I072 | VERIFIED | Predeclared nested January training-size experiment: 30k identity-hash fitting subset versus larger 240k overall sampled cohort, identical February calibration and March development, April sealed. Separate model/report hashes; actual 50565725611 PASS, 48.52% to 71.95% support; both fail baseline. | T067 C003 |

| I073 | IN_PROGRESS | Pin Node 22 explicitly in pilot Replit development configuration following owner Run npm-not-found report; document concrete nonduplicate advisor value and route-support bottleneck. Browser runtime verification remains open. | T068 F016 C007 |

| I074 | IN_PROGRESS | Synthetic advisor decision lab exposes next human verification or recovery action for every case, including capacity deferral and missing evidence; explicitly retains existing monitoring. | T069 C007 |

| I075 | VERIFIED | Run the existing nested-size comparison in isolated GitHub Actions on pilot; manual dispatch or relevant code change only, exact SHA and artifact hashes, no scheduled collection or promotion. | T070 I072 C003 |

| I076 | VERIFIED | Add beginner-readable ML scorecard with exact matched training evidence; add conditional median MAE, RMSE, bias and interval coverage/width metrics on known-operated development only. | T071 C003 |

| I077 | VERIFIED | Bounded 21-month schedule-first 2m-scale cancellation/material comparison with disjoint 2024 history reference, 2025 fit, 2026 calibration/development, static vs history CatBoost, no protected months or promotion; actual 50572726947 PASS, both models fail constant Brier. | T072 C003 |

| I078 | VERIFIED | Bounded IEM observed-weather proxy joins only pre-cutoff origin observations; matched static vs weather CatBoost material prediction at three airports with explicit missingness and separate calibration. No receipt or TAF qualification. | T073 C005 |

| I079 | VERIFIED | Extend observed-weather matched comparison to 10 months, four fit seasons, three calibration and three development months; add cutoff-safe recent trend features, month metrics, missingness and per-model fit seconds. | T074 C005 |

| I080 | VERIFIED | Add outcome-blind full-source unique scheduled departure density at three airports to existing seasonal weather experiment; compare matched trend control, no actual congestion or as-of claim. Grouped training CI index; 50574960639 actual PASS, Brier mixed. | T075 C005 |

| I081 | VERIFIED | Compare bounded slope/intercept calibration to raw and intercept-only probabilities for material; separate matched cancellation static/combined/weighted fits on existing seasonal cohort. Actual seven fitted 50575244747 PASS; no development-label fit or release. | T076 C003 C005 |

| I082 | VERIFIED | Matched historical reference × latest weather factorial on existing seasonal cohort; separate frozen Jan–Mar 2024 aggregate support/rates, independent calibration, 50575579019 PASS; combo worse Brier despite more capture, no promotion. | T077 C003 C005 |

| I083 | VERIFIED | Seasonal matched static/weather conditional numerical delay CatBoost mean and quantile models, calibration-only interval widening, eight fitted 50576685579 PASS; weather RMSE 52.556, static 53.025; no release. | T078 C003 C005 |

| I084 | VERIFIED | Independent bounded readback of actual ten-month weather training artifact, SHA-256 model files, paired Brier, matched calibration denominators and fixed-review accounting. 50576218981 PASS, model SHA/readback artifact 17346030437; no rerun or promotion. | T079 C003 C005 |

| I085 | VERIFIED | Independently reconcile fixed Apr/May/Jun monthly event counts and weighted Brier/log loss against aggregate fitted weather metrics; real 50576340431 PASS. | T080 C003 C005 |

| I086 | VERIFIED | Extend existing as-of source evidence guard for airport observation with origin ICAO, observed/source/receipt clocks, 3h age and bounded weather values; no trust or rights asserted; 50576433744 PASS. | T081 C005 |

| I087 | VERIFIED | Re-read actual 2m-model CBMs and pinned source subsets without refitting, reproduce original raw/intercept metrics, test independent calibration-only positive slope to address rare-event prevalence drift; actual 50576605401 PASS, material Brier now beats constant; cancellation fails, no held-out outcomes. | T082 C003 |

| I088 | VERIFIED | Repair actual severity-export CI 50575883410 ReferenceError by validating complete canonical month manifest, source counts and SHA repair 50576685566 PASS, real eight fits 50576685579 PASS. | T083 I083 |

| I089 | VERIFIED | Independently re-read all seven real source-backed weather/cancellation CatBoost files, match cancellation metrics, bounded weighting, calibration scope, paired Brier and 5/10/20% reviews; 50576827189 PASS. | T084 C003 C005 |

| I090 | IN_PROGRESS | No-refit prior weather/history CBM blend, fixed Jan–Feb-only weight/calibration, separate March guard, development month/airport and advisor-capacity comparison. | T085 C003 C005 |

| I091 | VERIFIED | Independent readback of actual eight CatBoost conditional-delay files, matched RMSE/MAE, quantile intervals and by-month error reconciliation; source CI 50578333205 PASS. | T086 C003 C005 |

| I092 | IN_PROGRESS | Surface worst-month numerical RMSE and whether each exposed month beats static and train-only mean, without turning retrospective stability into customer acceptance. | T087 C003 C005 |

| I093 | VERIFIED | Actual Jan–Apr BTS 50578842727 PASS on source SHA 48748332; frozen Feb shrinkage selected without March outcomes, changed candidate to 5/6 heads beating own train constants while unchanged raw-model admission remains 2/6 (operated >=60 still FAIL by 0.000000238); immutable report/model source SHA and evidence card. Added SHA-bound report calibration replay to separate offline candidate output; exact-head CI pending. Registered public model unchanged, customer NO GO. Exact-head calibration replay offline CI 50628197690 PASS; real supported artifact replay remains unverified. | T088 C003 F003 F010 |

| I094 | VERIFIED | Preserved independent source-log readback of frozen Jan–Feb 2026 weather+history risk blend, March descriptive and Apr–Jun matched Brier/logloss/AUC/AP and advisor capacity: report BTS_2026_FROZEN_WEATHER_HISTORY_BLEND.md, CI 50577310250 PASS; no live model promotion. | T089 C003 C005 F009 |

| I095 | VERIFIED | Genuine official BTS 50579561292 PASS on SHA 2b4b16a7: 320-replicate 31-date matched intervals for all six heads, unchanged original model SHA, source and report hashes independently read back. Material shrinkage-vs-original difference excludes zero but vs Jan constant includes zero; no ranking/customer release. | T090 I093 C003 |

| I096 | VERIFIED | 50580784474 real original NOAA TAF 2/2 + METAR 2/2: 4 source rows, both products SHA256/length independently read back from 17347766141 archive, actual fetch/durable/issued/observed UTC. Entire scope source-only; airline as-of/rights/customer model not proven. | T091 C003 C012 S010 |

| I097 | IN_PROGRESS | 50580784474 real NOAA originals plus explicitly fictional T−6 STL/BOS schedule produced one KSTL TAF full-product-clock candidate and one independent METAR observation-clock candidate; 0 qualified model features/predictions. Source join preserves manual/airline-rights uncertainty and no promotion. Added latest-source selection, duplicate suppression and conflicting/invalid latest-row abstention; 50581953829 and 50581953850 PASS. New strict bounded decoded TAF segment experiment with verified body and fictional schedule, 50582163882 offline PASS and 50582163906 real NOAA PASS (one segment decoded on fictional KSTL +6h). Six-grid real NOAA job 50582396478 PASS: 6/6 strict decoded research segments and 6/6 METAR clock candidates on same original acquisition, 0 qualified features; full offline 50582396364 passed 220 tests but failed a checkpoint format validator, repaired in follow-up. | T092 I096 C003 C012 |

| I120 | VERIFIED | Independently read first completed 25-month official-BTS same-cohort result [50587772661](https://github.com/HKcode22/ReplitTranvr/actions/runs/50587772661): material network raw Brier .078495 vs original .078917, 10% reviews capture 5312/25375 events, cancellation Brier worsens .011399→.011500. ZIP/report/six new CBM SHA-256 readback and common-fit constant in [report](../../reports/BTS_2026_EXPANDED_SEASONS_MATCHED.md). Later holiday/early-selection workflows pending; no customer model release. | T115 I100 I102 I103 C003 F003 |
| I119 | VERIFIED | Five-arm two-head research scorecard exposes a shared expanded-fit training-prevalence constant on identical Apr–Jun development rows, its Brier/log loss and signed arm-minus-constant differences. It labels the original 2025-only model's fit mismatch and keeps no-selection/no-customer flags. Exact-head fast scorer [50593990839](https://github.com/HKcode22/ReplitTranvr/actions/runs/50593990839) and offline [50593990841](https://github.com/HKcode22/ReplitTranvr/actions/runs/50593990841) PASS at 5a2f54cf; later authentic five-arm output still pending. | T114 I110 C003 F003 |
| I118 | VERIFIED | BTS manifest update rehashes every unselected month it will retain, refusing missing or changed local CSVs before network/manifest replacement; selected stale months still refetch. Exact-head offline [50593501593](https://github.com/HKcode22/ReplitTranvr/actions/runs/50593501593) PASS at e890fbc5. This adds one read of retained CSVs per invocation and does not authenticate publisher custody. | T113 I114 F007 C002 |
| I117 | VERIFIED | Official BTS ZIP extraction bounds the selected CSV stream and checks its CRC without decompressing unrelated members; original target survives selected-member CRC failure. Exact-head offline [50592848747](https://github.com/HKcode22/ReplitTranvr/actions/runs/50592848747) PASS. Fresh official January 2024 extraction/resume produced the same CSV digest as the pinned 34-month inventory; this is one-month compatibility, not a revised cohort or ML result. | T112 I114 C002 |
| I116 | VERIFIED | Private rules route suppresses all unverified waiver, airline, refund, price, payer, office routing and PNR assertions; shows one manual verification task. Synced local help explains historical test data and absent retention/feed. Exact-head offline [50592418628](https://github.com/HKcode22/ReplitTranvr/actions/runs/50592418628) and synthetic booking [50592418627](https://github.com/HKcode22/ReplitTranvr/actions/runs/50592418627) PASS; real partner rules remain unqualified. | T111 F019 C009 |
| I115 | VERIFIED | Registered-model and candidate artifact helpers suppress GitHub download errors that can contain signed storage URLs. Exact-head offline [50591873154](https://github.com/HKcode22/ReplitTranvr/actions/runs/50591873154) and registered preview [50591873105](https://github.com/HKcode22/ReplitTranvr/actions/runs/50591873105) PASS. Direct cloud CLI fetch hit storage 403; GitHub connector transfer supplied exact ZIP digest/model SHA and local Sunday selftest PASS. Owner Replit browser still unverified. Local macOS real registered and candidate downloads now pass pre/post verification via no-clobber sibling-link publication; this working-tree change still needs exact-head CI. Replit browser remains unverified. | T110 C001 C008 |
| I114 | VERIFIED | BTS downloader resume validates every saved official month URL, CSV name, digest shape, size and duplicate month before accepting cached bytes. Local files remain untouched on invalid metadata; exact-head offline [50591873154](https://github.com/HKcode22/ReplitTranvr/actions/runs/50591873154) PASS. This protects provenance bookkeeping, not publisher authentication or a new 34-month empirical result. | T109 I002 C002 |
| I113 | VERIFIED | Added source-free read-only two-model anonymous prediction handoff comparator for teammates' separate Replit model; exact target/source identity, training cutoff, full missingness, paired Brier/AUC/AP and 10%-daily advisor review, no model execution or source-rights promotion. New exact CI pending; actual teammate model unavailable. 50590509516 fast Python external candidate contract PASS and 50590509888 offline CI PASS; actual teammate's unpublished Replit model unavailable, so real source-matched model blend not verified. | T108 I112 C003 |
| I112 | VERIFIED | Implemented future paired T−6h versus T−2h retrospective *research* metric audit with strict as-of source issue/receipt/durable clocks, hashed flight/schedule identity, post-issue outcomes, missingness denominators, Brier/AUC/AP and fixed 10% UTC review budget; completely unverified input cannot become customer forecast. source-free CI completed as cited. 50590509888 full Node and governance tests PASS for synthetic paired T2/T6 source-clock/score metric audit; external model/label authenticity and real flight evaluation remain OPEN. Added four matched retrospective METAR proxy time-cutoff fits to existing seasonal weather study (24h/6h/2h/90m), same static schedule identities and labels, no as-of qualification; source CI pending. Implemented real 2026 April public BTS final-schedule proxy to actual archived IEM TAF issue/validity join at T24/T6/T2/T90; only aggregate observed source coverage, no airline original receipt or live predictions. Real source CI pending. Real source 50633277019 PASSED: 853 sampled April 1–2 BTS final schedules, initial narrow IEM history yielded strict T24 74, T6 614, T2 667, T90 663; T24 8.7% is artificially depressed by lack of preceding-day archived products. Expanded bounded historical lookback and source CI pending. No original operational T-minus rights/receipts. | T107 I111 C003 |
| I111 | VERIFIED | Added independent T-2h=120m manual and synthetic pilot capture/NOAA original-time eligibility candidate, four-horizon audit and bounded eight-fictitious-flight NOAA census; no unverified live flight model/rights. Exact source-free CI completed as cited. [50590023529](https://github.com/HKcode22/ReplitTranvr/actions/runs/50590023529) real bounded NOAA 8-fictional-probe source CI PASS; [50590392015](https://github.com/HKcode22/ReplitTranvr/actions/runs/50590392015) full Node/checkpoint CI PASS. Verifies research-candidate clocks only, NOT a licensed/operational T2 model. | T106 I110 C003 |
| I110 | IN_PROGRESS | Built two-target five-arm source-matched retrospective owner-readable model scorecard with Brier/AUC/AP, false-review/recall at 10% daily advisor capacity, per-day intervals and Jan-Feb/March calibration methods. Strict never-promotion repeated Apr-Jun development guard. | T105 I105 I109 C003 |
| I109 | VERIFIED | Implemented local paired cancellation and direct material-60 CatBoost research scoring; separately SHA-verifies two frozen model/bundle heads and enforces identical 25-month source and training manifests; reports physical outcome-family consistency, never fabricates conditional severity or live action. Fast CI 50589303644 PASS. 50589303644 verified actual two tiny CatBoost CBM offline paired scoring and explicit outcome-family inconsistency/abstention; authentic matched sources pending. | T104 I108 I107 C003 |
| I108 | VERIFIED | Bound anonymous offline CatBoost research scorer to BOTH immutable original feature-bundle SHA-256 and CBM SHA-256; fail-closed tampered aggregate JSON and duplicate keys, verified unit scorer; split fast offline CI from long 25-month BTS refit to reduce unnecessary source acquisition. 50588635247 verified CBM SHA + aggregate bundle SHA and tampering failures; no production model. | T103 I107 I106 C003 |
| I107 | VERIFIED | Implemented strict local anonymous historical CBM research scoring CLI with frozen 25-month aggregate/source bundle, explicit SHA/feature-order check, out-of-domain abstention and all alert/action/customer readiness FALSE; no live deployment. Fast CI 50588635247 PASS. 50588635247 source-free scoring test PASS; genuine source-backed candidate bundle remains in I106; no customer serving. | T102 I106 C003 |
| I106 | IN_PROGRESS | Built JSON-only frozen aggregate feature bundle (2024 Q1 history risk, 2024/25 label-blind schedule counts, carrier-route network, deterministic holiday), reproduces five CatBoost input tensors and 31 same-source scored flights per head before research artifact publication; Corrected strict original 2024 reference vs 2024/25 training aggregate source roles before data CI, enhanced historical-rate versus schedule-count isolation tests; source CI pending. | T101 I103 I104 I105 C003 |
| I105 | IN_PROGRESS | Apply original immutable 2m January–February fit + March fixed-margin method selection separately to both heads and each of five model families before comparing on exposed Apr–Jun; 10 early calibration choices and paired day uncertainty, no promotion. Exact-head CI pending. | T100 I101 I104 C003 |
| I104 | IN_PROGRESS | Added 11 publicly known US federal/Thanksgiving/Christmas/July4/Memorial-Labor/long-weekend calendar-only static signals on exact 25-month matched original-source cohort; independent network-plus-holiday CatBoost and feature importance on fit only; corrected nested year/minimum generator grammar before verified training; CI pending, no release. | T099 I103 I100 C003 |
| I103 | IN_PROGRESS | Added frozen earlier-training schedule graph/topology and route/carrier concentration, 11 numeric features, against unchanged 16-bank baseline on exact BTS 25-month same-cohort source. No hindsight/holdout or live tail; calendar-contract issue in underlying shared feature validator corrected; exact CI pending. | T098 I102 I100 C003 F009 |
| I102 | IN_PROGRESS | Built 16 label-blind train-only scheduled service-bank frequency/seasonality measures (10 group exposures, 2 ratios, 4 calendar) and same-cohort paired CatBoost material/cancel comparison. Caught and repaired one-key frequency index mismatch before authentic source evaluation, added correct positive numeric assertions. 50585888269 failed preflight from testing numerical Python before installing existing research dependencies, repaired dependency-before-test ordering. 50585983525 now failed preflight on a wrong expected fixture destination-hour count (BOS 08:00 1, not 2); updated test with separate route four-hour bank check, source/ML still pending; no promotion. | T097 I100 C003 F009 |
| I101 | VERIFIED | Added original 2m immutable CBM Jan–Feb 2026 calibration fit, March method selection among raw/intercept/slope with predeclared improvement margin, frozen comparison on exposed Apr–Jun without using its labels to select method; initial 50584944554 failed because its old whole-file comparison rejected an unrelated additive family report import; repaired with scoped exact extractor and four other unchanged source files, 50585039261 verified exact source/CBM readback, chronological calibration and 2026 development metrics; no promotion. | T096 I087 C003 |
| I100 | IN_PROGRESS | Diagnosed 34-month catalog vs actual 2024–25 fit and 2025-only 2m cohort; confirmed harmful Jan–Mar 2026 intercept shift and bounded added 2024 Sep–Dec fit, frozen 2024 Q1 historical reference and same-identity 2026 comparison. New source SHA/model readback CI pending, no promotion. CPU exact-cohort CatBoost/LightGBM/XGBoost and optional GPU TabICLv2 benchmarking added on original Jan-fit/Feb-calibrate/Mar-dev BTS bridge, strict prefit source/feature health and sealed April; scientific source CI pending; no model chosen. New matched modern CPU run 50632420056 failed before model fit because original BTS bridge exported public six-part flight key, not SHA. Fixed to verify schedule identity against static predictors then hash in memory. New actual source CI pending. Optional owner-invoked Colab GPU CatBoost/XGBoost and bounded TabICLv2 bash entrypoint added with public BTS-only chronological source gate, no automatic commercial model adoption, no execution yet; source-free bash syntax CI pending. | T095 I077 C003 F009 |
| I099 | IN_PROGRESS | Added full-schedule missing-outcome identification bounds for reviewer precision, captured/missed material events and recall; separates unknown-outcome uniform random expected capture bounds without changing model scores, support, or daily quotas. Exact-head CI pending, no customer outcome data. Added material-only support and explicit train-only carrier/route fallback sensitivity with fixed risk thresholds, review-all/none and unknown-outcome net-benefit bounds; source results pending. | T094 I069 C007 F009 |
| I098 | VERIFIED | Added actual-private-journal to saved-NOAA original-body hash readback and current decision-time audit using existing local manual schedule writer. It deduplicates schedule keys, excludes synthetic/expired, enforces original bytes and preserves 0 model features/customer scores. Owner-local inputs only, no external API in audit. Canonical UTC identity and empty-journal source checks verified by offline 50581771131; actual owner private input remains unverified. | T093 I096 I097 C003 C012 |

| I121 | IN_PROGRESS | Independently audited colleague merged v1/v2 historical DOT grade, source clocks, different cancel/material targets, final-tail and project-wide holdout caveats; new source-clock-only other-flight rolling carrier/airport network-pressure research helper. Historical gain reported, true prospective/cancellation/material acceptance OPEN. [audit](../../reports/2026-12-20-pilot-team-model-audit.md) [directions](../PILOT_MODEL_IMPROVEMENT_DECISIONS.md). New CI pending. | F003 F005 I112 T116 C003 |

| I122 | IN_PROGRESS | Unified combined-v2 LightGBM, original team source/model engineering and training transparency in binding pilot governance/AGENTS. Added executable actual official BTS LightGBM per-fit UTC/sec/rows/model-SHA/Git-SHA training evidence (NOT peer v2 reproduction); dedicated nine-peer-weight/metadata-parity proof and real historical parity-fixture null-count/tree split-use audit, distinct from original external training duration. Exact-head public-source training and frozen evidence CI pending. [code/evidence guide](../../docs/LIGHTGBM_TRAINING_PROOF_AND_TEAM_DIRECTIONS.md) [binding team direction](../TEAM_COMBINED_MODEL_DIRECTION.md). Actual source-matched timed GitHub fitting CI 50698966940 SUCCESS on independent official 2024 BTS study: cancellation 29,428 fit 0.19472s SHA 5a1cf25d; material 29,427 fit 0.19791s SHA bbca19f3, full fit+evaluation 14.48954s, artifacts 17395113471/17395796731; NOT peer 2026 v2 original training. | I121 T117 C003 |

| I123 | IN_PROGRESS | Team combined v2 frozen LightGBM source-clock research integration masks unqualified dynamic FAA/NWS/TAF/tail/airline/airport predictors per original SHA and pre-cutoff self-declared observed≤published≤received≤durable; refuses missing schedule and untrained T90, no real source custody/live release. Source-free actual weight smoke tests and exact-head CI pending; original feature rights/quantitative lift remain OPEN. Real archived 40-row/head T2/T6 model missing-aircraft sensitivity measured 50699719934; additional source-clock v2 research gate now **abstains** on unverified/future precise-aircraft inputs at T2/T6 instead of outputting uncalibrated extreme risk, no global optional source prerequisite for separately validated baseline. | I122 T118 C003 |

| I124 | IN_PROGRESS | Added actual combined LightGBM v2 nine-weight calibrated head consistency and aircraft/tail-source sensitivity replay on frozen real historical parity samples; measures cancellation≤DOT/material violations and sensitivity to missing potentially retrospective original tail facts. Does not apply model correction or infer accuracy; exact-head proof CI pending. | I123 T119 C003 |

| I125 | IN_PROGRESS | Source-first team LightGBM finding: real saved T2/T6 frozen scores are extremely sensitive to retrospective exact-tail/previous-leg facts (40 archived rows/horizon, 50699719934 PASS). Hardened independent source-clock score interface to refuse T2/T6 scorer when any supplied critical aircraft fact lacks timely original SHA/observed→published→received→durable research envelope or no qualified aircraft evidence exists; original receiver custody/authentication, mandatory matched material/cancellation accuracy and prospective availability still OPEN. Original official BTS 2024 timed fit 50698966940 PASS, not peer v2 re-fit. | I124 T120 C003 |

| I126 | IN_PROGRESS | Joint LightGBM v2 source root-cause audit and additional *actual operational aviation source* engineering. Confirmed teammate FAA ATCSCC scraper→parser→618519B real events /143506B real plans Parquet→FAA/NWS/SPC/plane/tail history + live feature matrix→train-combined LightGBM 9 heads. Implemented strictly bounded **read-only** official FAA 2026-07-23 3-original-HTML SHA/signature/airport readback and actual teammate Parquet matching, 30-day CI artifact with no raw PNR and no original receiver/rights claims. Audited historical DOT v2 matched improvement and full-source missing original/ADB aircraft+NWS event-time caveats; original source CI **PENDING** until read. [canonical source audit](../AVIATION_DATA_PROVENANCE.md). Read-only source CI 50701834066 **PASS** actual FAA original advisory bodies 113/114 GDP + 118 operations plan, 3 real original SHA signatures matched by UTC+airport to authentic derived Parquets (1+1+8 time/airport-level rows): **25225 FAA events/216 airports**, **59555 FAA plan rows/147 airports**; [30d artifact #17396179524](https://github.com/HKcode22/ReplitTranvr/actions/runs/50701834066/artifacts/17396179524). Historical live receiver and commercial rights still OPEN. | I125 T121 S006 C003 |

| I127 | IN_PROGRESS | Measured full authentic peer FAA operational source quality expansion: read both committed binary derived Parquets (25225 original FAA events, 59555 plan rows) and quantify source signature range, airport/family/kind distribution, missing original start/end/average/max delay, impossible end-before-start, repeated airport/family/issue, distinct daily/monthly distribution and plan levels. This explicitly audits risky peer fallback of replacing unknown FAA event program bounds with 3-hour duration; no missing program means confirmed no disruption. Self-contained Python tests and one-shot same-source CI will publish aggregate only. NEW SOURCE QUALITY CI PENDING; no as-of reception or model uplift implied. Authentic full-source Parquet quality run [50702159138](https://github.com/HKcode22/ReplitTranvr/actions/runs/50702159138) PASSED: GDP 9205, GS 9089, ARR 4610, SCH 1369, DIV 948, AFP 4; **1418/25225 events (5.62%) missing original start or end bound**, 12 repeated airport/family/kind/signature keys. Published source-source hashes, original FAA 3 messages and exact derived matrices; receiver/rights and semantic old-site HTML body drift still OPEN. | I126 T122 S006 C003 |

| I128 | IN_PROGRESS | **Data-first joint aviation source integration:** same authentic SHA-pinned April 1–2 2026 public BTS scheduled flight proxies crosschecked against the exact teammate 25225 real FAA event and 59555 plan Parquet originals **AND** actual historically issued IEM TAF on the **same sampled flights**, for independent 1440/360/120/90 minute cutoffs. Zero postflight labels or final BTS tail IDs; no raw schedules in published artifacts, missing original FAA program intervals never imputed, no advisory not miscalled no restriction; source clocks still archival issue proxies not original receiver. Existing TAF workflow now publishes combined aggregate multi-source intersection/missingness, CI PENDING. Original teammate local 2026 raw cache/model input matrices/fit clocks not tracked; deletion unknown. **Real public source CI 50703876414 SUCCESS**: 853 public actual BTS schedule proxies joined to same-source FAA/issued IEM TAF at T24/T6/T2/T90; FAA adds explicit operational source when strict TAF unavailable for 32 T6, 26 T2, 35 T90 flights; source rights/receiver still unknown, no model lift. | I127 T123 S006 C003 |

| I129 | IN_PROGRESS | Created non-invasive **owner-side original peer local-source retention/fitting provenance inventory**, checks exact /home/user/work known raw/cache/FAA/NWS/feature and out/prod_v2/c2,c6,c24 result.json file existence, SHA/size bounded, original numeric fit `seconds` if present, never prints raw rows/credentials/PNR. Missing data on current Replit machine does NOT prove Claude deleted a different workstation source. [owner instructions](../../docs/OWNER_PEER_WORKSPACE_RECOVERY.md); independent CI and owner actual workspace presence pending. | I128 T124 C003 |

| I130 | IN_PROGRESS | **Actual outcome-blind FAA+TAF feature matrix construction**, not just source coverage: four 853-row local private ephemeral per-flight 1440/360/120/90 research proxy input vectors from original BTS SHA, real teammate FAA Parquet and issued IEM TAF. Independent numerical FAA GS/GDP/ARR/SCH explicit signed/bounds unknown/proposed/cancelled indicators, plan level and strict TAF wind/gust/visibility/ceiling; missing source and original intervals stay NULL, no outcomes/tail/customer identity or uploaded flight data. Aggregate 4×853 feature missingness and SHA artifact only. Exact-head real public-source CI PENDING; not training/rights/real as-of acceptance. **Actual original-source CI 50704504413 SUCCESS**: physically generated 3412 local private non-PII numeric vectors (853 genuine BTS final-schedule proxies × 4 issue-time horizons) from actual teammate FAA and IEM archival TAF, [aggregate SHA/missingness artifact 17398175430](https://github.com/HKcode22/ReplitTranvr/actions/runs/50704504413/artifacts/17398175430). Not original receiver, commercial license or genuine model training. | I129 T125 S006 C003 |

| I131 | IN_PROGRESS | New binding scientific source/ML protocol + accessible pilot training handbook trace one team's original combined peer LightGBM (Oct25–Aug26 11-month train, Sep calibrate, Oct blind, 3m MAX per-head fit NOT actual original train rows), distinct static BTS 300k with 253334/22338/24328 rows, 2024 29k actual LightGBM 0.19s fit vs original 2026 elapsed UNKNOWN. Explain source/feature example, exact training files, absent original external raw without claiming Claude deletion, algorithmic leakage. Machine-readable genuine nine-model metadata audit and strict synthetic mature-label encoding CI pending; original team weights preserved. Actual compressed frozen-v2 metadata audit [CI 50714002674](https://github.com/HKcode22/ReplitTranvr/actions/runs/50714002674) PASS proves 9 real heads: T2 144/T6 148/T24 118 feature columns per target (cancel/material/DOT), 11 train+1 calibration months; original per-head 2026 row totals and full fit time remain **UNKNOWN**; artifact 17401496540. New binding science and beginner guide actually committed; no customer promotion. | I130 T126 C003 |

| I132 | IN_PROGRESS | New **original peer local three-horizon Parquet training-population census**: reads only flight_date in batches from original /home/user/work feat/wx2_2h, wx2_6h and wx_24h Parquets when they exist, returns original file SHA/rows and Oct25–Aug26 train / Sep26 calibrate / Oct26 blind date partition candidate counts, theoretical 3m cap, never outcome labels/flight numbers/tails. Explicitly NOT an attestation of original 2026 per-head fitted rows or actual original result.json seconds without original source version/label-selection proof. Missing original source on another machine not deletion. Synthetic CI pending, owner needs access to actual peer original machine only. **Exact source safe audit CI 50714717705 PASS** original column-only real pyarrow synthetic fixtures and no-deletion safeguards; original external data not present in GH runner, so owner original machine cohort population/date counts remain **UNMEASURED**. No original training source SHA/run link, result.json seconds or genuine model fitting claim. | I131 T127 C003 |

| I133 | IN_PROGRESS | Joint teammate merged PR #1099 live feed/advisor alerts review: new AeroDataBox paid API/15min loop, private booking watchlist, 9-head scorer with missing-aircraft source-clock uncertainty and optionally outbound advisor email were discovered after binding source-first science work. Hardened `scripts/live-feed.mjs` to refuse paid cycles/loop by default even if existing Replit ADB secret; only explicit separately approved `PILOT_LIVE_PAID_AUTHORIZED=YES` permits real run, independently `PILOT_ADVISOR_EMAIL_SEND_AUTHORIZED=YES` needed for send mode. No live provider calls/deploy, preserving dry-run/status. Existing v2 direct scorer still not scientifically equivalent to protected research source-clock gate; thresholds/source rights/flight identity and T90 OPEN. CI pending, science governance updated. | I132 T128 C005 C006 |

| I134 | IN_PROGRESS | **Actual FAA original-to-derived time/identity scientific correction**: original archived teammate FAA Parquet lacks immutable advisory IDs and has minute-precision signature. Replaced source selection's arbitrary last-row Parquet tie with deterministic conflict refusal for distinct (kind,start,end) of the same airport/family/latest signed minute, preserving identical duplicates. Joint BTS/FAA/IEM 4-horizon source census distinguishes conflicting same-minute original, uncertain bounds and no known source; private 3412-row numeric research features keep signed-active/interval NULL on conflict with independent `faa_*_same_signature_conflict=1`. Full authentic teammate FAA Parquet DQ now counts ambiguous groups separately from exact repeated actions. Original exact-head source CI/empirical counts pending; no new fitted model or original receipt/rights claim. Real exact-head original FAA audit [50723155003](https://github.com/HKcode22/ReplitTranvr/actions/runs/50723155003) PASSED: **7 distinct conflicting airport/family/source-claimed-minute action groups**, **6 exact repeated actions** over 25225 events; no original advisory IDs retained. Same-flight 853 BTS/FAA/IEM CI 50723155156 PASSED with **zero conflicting latest-action** in narrow two-day sample. Source rights/original IDs/receiver clocks still OPEN. | I133 T129 S006 C003 |

| I135 | IN_PROGRESS | **Complete original BTS month streaming for a true 7-service-day 3-airport outcome-blind research source cohort** instead of capped first-120k-record/853 two-day subset: official April 2026 monthly original BTS SHA, exactly all eligible Apr 1–7 ATL/ORD/STL public scheduled rows to private runner-only three-column JSONL; one bounded existing IEM historical TAF archive Mar30–Apr9; real original teammate FAA 25225 event/59555 plan Parquet joined at T24/T6/T2/T90 with per day/airport/horizon full-population source status, explicit ambiguous FAA/source interval, nullable numeric source-feature missingness and SHA-only aggregated artifact. No labels/flight/tail/PNR exported, no new paid provider, no model training; new multi-source source CI pending and exact population UNKNOWN until passed. [Owner-friendly science/implementation guide](../../docs/PILOT_AVIATION_SEVEN_DAY_SOURCE_EXPANSION.md). | I134 T130 S006 C003 |

| I136 | IN_PROGRESS | Scale legitimate full-week joint public BTS × original team FAA × IEM TAF **original issuer-time research** by memoizing identical **airport+UTC scheduled clock+T24/T6/T2/T90** FAA/TAF source-state selections; source numeric features remain NULL-safe, source original hashes and rights unchanged, **every** original schedule row still counted in per-airport/date/horizon coverage and feature missingness. New aggregate distinguishes unique source-clock lookups from reused clock lookups, not treating either as training flight count. Actual seven-day source CI pending; no measured speedup or model improvement claimed. **Authentic memoized source CI #50724212704 SUCCESS**, exact 0b5dcf3b, [source artifact #17406030570](https://github.com/HKcode22/ReplitTranvr/actions/runs/50724212704/artifacts/17406030570): 28620 unique airport+scheduled UTC+horizon source selects, 30436 per-row source status reuses of 59056 report-row/horizon accountings (14764 original BTS report rows ×4). Independently compared original uncached artifact #17406175085—EVERY original source SHA, horizon source status and feature-missingness aggregate identical, only cache audit fields new. This source optimization is VERIFIED; no model skill or receiver rights proven. | I135 T131 S006 C003 |

## Tier T

| ID | Status | Scope and evidence | Related IDs |
|---|---|---|---|
| T001 | VERIFIED | Demo HTTP/anonymous/metadata regressions passed 50225168472 and 50225273006; browser visual check not performed. | I001 C001 |
| T002 | VERIFIED | Source QA and postflight-feature invariance regression passed 50225391827. | I002 C002 |
| T003 | VERIFIED | Real 50224640333 704018 fit, 83307 calibration, 90629 comparison, 122046 held out; model performance is development-only. | I003 C003 |
| T004 | VERIFIED | Separate target fixture tests and empirical run 50272965698 succeeded; rare event threshold weak. | I004 C004 |
| T005 | IN_PROGRESS | Bounded archived weather diagnostic 50455002018 passed; strict valid issuer/interval/receipt evidence not established, so ZERO T-6 feature claims. | I007 C005 |
| T006 | BLOCKED | Paired prospective lead-time, advisor effort, policy correctness and action acceptance require permitted customer shadow data. | F008 C007 |
| T007 | OPEN | Fresh final unseen cohort, independent uncertainty, subgroup and declared decision acceptance. | F010 C003 |

| T008 | VERIFIED | Empirical fixed-budget ranking 50300751124 passed; at 10% reviews 1588 of 8021 captured, insufficient. | I009 C007 |

| T009 | VERIFIED | Paired evaluation fixture CI passed 50301256246; real agency evidence blocked. | I010 T006 C007 |

| T010 | VERIFIED | 50433523105 one-million-sample rich/static/history model comparison completed; no claim of commercial accuracy. | I011 H007 |
| T011 | IN_PROGRESS | Root Replit .replit and startup guide; verify actual Run workflow in user's environment. | I012 C001 |

| T012 | IN_PROGRESS | Research CLI validates candidate, parity, cohort and report hashes; actual new CLI invocation pending. | I013 C003 |

| T013 | VERIFIED | Empirical tail association run 50455001973 passed after decimal-flag repair; 8336 T6-like linked matches in restricted population; no as-of assignment. | I014 H008 |

| T014 | VERIFIED | Parser, privacy, private auth/upload and synthetic UI CI 50459586078; new actual-model + two synthetic emails one-command integration 50465147671 PASSED. Real partner format untested. | I016 C009 |

| T015 | VERIFIED | Real NOAA current endpoint 50459433939 returned 2 TAF and 2 METAR rows, stored aggregate metadata and actual fetch UTC times; no qualifying historical as-of schedule. | I018 C005 |

| T016 | VERIFIED | Verified real registered-model HTTP 50462972933 and offline 50462972857 at 9c54b809; owner Replit browser workflow remains unverified. | I019 F015 |

| T017 | VERIFIED | Actual model served on both 8799 and 8800 via GitHub CI 50464049826, with /research, scoring and agency preview; Replit browser remains open. | I020 F016 C010 |
| T018 | VERIFIED | Booking privacy regressions 50463894179 and three-family contract fixtures 50463953654 passed; not prospective prediction acceptance. | I021 I022 C003 |

| T019 | VERIFIED | Tests distinguish T24/T6/T90 capture proximity, enforce system-clock UTC, reject PII/post-departure/invalid dates and symlink output. CI 50464991146. | I024 F017 |

| T020 | VERIFIED | Real disposable Git graphs prove local .replit-only backup/re-sync and refusal of unrelated local source edits; offline CI 50466736004. | I025 F018 |
| T021 | VERIFIED | Shadow audit tests for forged recorded UTC/eligibility, PII injection, duplicate and empty-denominator logic; offline CI 50466784370. | I026 C012 |

| T022 | VERIFIED | Direct-writer forbidden fields/cutoff/PII and file-mode safety regression, plus no-inflated manual horizon denominators passed exact CI 50472294695. Tests do not prove external receipts. | I027 C012 |

| T023 | VERIFIED | Civil-UTC mismatch, 24:00, excess precision, offset timezone and genuine millisecond/TAF regression passed CI 50472351286; prospective receipt acquisition remains OPEN. | I028 C005 |

| T024 | VERIFIED | Unit reuse/foreign-port tests and real registered historical model self-start + synthetic booking/HTTP checks PASSED on 5be1775 (offline 50473007840; model 50473007844). No Replit browser or customer validation. | I029 F016 C010 |

| T025 | VERIFIED | 5/10/20% comparison and date-matched uniform expectation verified in actual source-backed run 50473283026; April outcomes SEALED and 2/6 logistic heads beat constant. No release acceptance. | I030 C003 |

| T026 | VERIFIED | Actual 4-month BTS run 50473390738 with six train-only smoothed-rate metrics and April still SEALED; direct material Brier .074474 worse than constant .073547. | I031 C003 |

| T027 | VERIFIED | Real 50475016369 sampled schedule-before-outcome; Jan 29,428 cancellation vs 28,333 operated training; March 31,917 vs 31,647 eligible; April 31,001 SEALED. | I032 H002 C003 |

| T028 | VERIFIED | Exact source 50475016369 and grouped-date regression passed; no IID flight inference, April sealed, uncertain material performance explicitly reported. | I033 C003 |

| T029 | VERIFIED | Actual source runner and regression verify per-head train-eligible support sums and SHA-bound synthetic research scoring; no customer alert authorization. CI 50475016369. | I034 C003 |

| T030 | VERIFIED | Full-source Jan–March quality counters/eligible labels and changed-April audit invariance proved with actual source and regression; CI 50476070226. April outcome evaluation SEALED. | I035 F006 |

| T031 | VERIFIED | Real same-source 6-head 5/10/20 capacity, Brier/logloss/AUC/AP/ECE and hash/cleaned-input checks passed 50476070226. Measured interaction features inferior in Brier and ECE. | I036 C003 |

| T032 | VERIFIED | Exact-head 50476070226 real BTS + 50476070188 offline + 50476070132 historical-demo CI PASS; all six heads/source SHA/denominators, 5/10/20 review and source-issue limits preserved. | I037 T030 T031 |

| T033 | VERIFIED | CI 50477543604 verified exact same source SHA, six target denominators, Node score parity, March CatBoost Brier/AP/AUC/ECE, date-block CI, and 5/10/20 daily review budgets; no promotion. | I038 C003 |

| T034 | VERIFIED | Actual six-file reload, positional feature contract, Feb-only shifts, April/current-date/PNR refusal and forged bytes rejection verified in 50479029497; 50479029542 offline green. | I039 C003 |

| T035 | VERIFIED | Real 50479474224 passed 6 target heads, frozen CBM SHA/Feb calibration, May/Jun subgroups, 61-date paired intervals, 5/10/20 budgets; April untouched and project-wide pristine holdout OPEN. | I040 C003 |

| T036 | VERIFIED | Exact-head offline 50480252028 and real archived BTS six-weight/frozen-source 50480252042 passed. Event-rate drift, calibration bias, monthly Brier and anti-promotion tamper tests verified. | I041 C003 |

| T037 | VERIFIED | Live 50480783483 and 50480901740 verified 14 previous GitHub run IDs/branch/SHA/conclusion; 50480901697 regression passed. Latest runs added to index. | I042 C003 |

| T038 | VERIFIED | 50480901816 exact-source PASS and 50480901697 offline PASS: six head/offset/denominators, June-only error and identical 5/10/20 material review ranking; April SEALED. | I043 C003 |

| T039 | VERIFIED | Real 50482298739 verified original Node SHA, six CBM hashes, 2024 source/split and same March six-head Brier parity, 31 date clusters and 5/10/20 queue. April sealed. | I044 C003 |

| T040 | VERIFIED | Actual 50482864424 passed same-schedule three clocks, amended-schedule separation, synthetic/no-window exclusion, 0 source-issued qualifications. | I045 C003 |

| T041 | VERIFIED | 50483712377 real source PASS, 50483712381 exact offline PASS, 50483712359 CI SHA PASS. Six heads, 61-date intervals and 5/10/20 quotas; no release. | I046 C003 |

| T042 | VERIFIED | Real 50484447159 + offline 50484447130, metadata 50484447145 PASS; 12 SHA, six targets, month loss/uncertainty/review, 0 live early-warning proof. | I047 C003 |

| T043 | VERIFIED | Real 50485955787 six-head source label/coherence audit, per-month Brier/ROC/AP/ECE/logloss, 61-date paired interval and 5/10/20 review; no customer model. | I048 C003 |

| T044 | VERIFIED | Exact real 50486512593 six model readbacks, nine features, monotone delay and direct/composed probabilities, no customer forecast; offline 50486512561. | I049 C003 |
| T045 | VERIFIED | Exact-head pilot offline CI 50488275483 PASS on f2b65178a60e: paired notice denominator, private-field/UTC rejection and 130k pair regression. Added paired outcome discordance and all-known-outcome missing-monitoring bounds; 50581771131 offline PASS. Synthetic only, no customer win claim. | I050 C007 |
| T046 | VERIFIED | Exact-head CI 50488407889 passed strict schedule features, support abstention and unsupported research override tests; this is synthetic input integrity, not live performance. | I051 C003 |
| T047 | VERIFIED | Exact-head pilot offline 50488511711 PASS, 120 tests / 0 failures, including 5 reviewer-budget tests and checkpoint gate. No live advisor metrics. | I052 C007 |
| T048 | VERIFIED | Exact-head pilot CI 50488741802 passed the chronology, observed labels, true date and deterministic bootstrap regressions; still retrospective and no customer model. | I053 C003 |
| T049 | VERIFIED | Exact-head offline CI 50488825024 passes stable schedule key/duplicate and manual T24/T6 candidate coverage with zero qualified receipts. | I054 C012 |
| T050 | VERIFIED | Exact-head pilot CI 50488905203 passed demo supported/partial-metadata and normalized carrier tests; no live app acceptance implied. | I055 C001 C010 |
| T051 | VERIFIED | Exact-head pilot offline 50488994322 passed unknown training/evaluation labels, bounded fitting and invalid-calendar partition regression. No source-backed model quality claim. | I056 C003 |
| T052 | VERIFIED | Exact-head CI 50489091272 passed source fingerprint and strict parser regression; source-backed provenance unchanged from prior training. | I057 C002 |
| T053 | VERIFIED | Exact-head 50489508664 passed cross-model schedule token contract, route/hourbin and injection regressions; no actual as-of parity. | I058 C003 |
| T054 | VERIFIED | Fixed IEEE test assertion to 1e-12 and exact-head CI 50489696354 green; first failed run 50489638964 preserved for audit. | I059 C003 |
| T055 | VERIFIED | Exact-head 50489820720 PASS on conditional-operated quantiles, train-only support fallback, pinball math, reported censoring and holdout invariance; historical outcome labels remain unqualified as T-minus. | I060 C003 |
| T056 | VERIFIED | Exact-source 50489924170 SUCCESS, model+report SHA and uploaded archive 17309928804; 2/6 heads beat naive, direct material fails and q10/50/90 remain empirical baseline. Offline 50489924139 PASS. | I061 C003 C008 |
| T057 | VERIFIED | Fixed four stale three-input scorer fixtures (failed 50490344610); exact-head offline 50490556391 PASS 143/143, true model/report hash and cohort guards. Four-file official source replay 50490556393 pending at author time. | I062 C003 C008 |
| T058 | VERIFIED | 50490781323 offline PASS 148/148 and 50490781278 official source PASS with full-six 46.61% qualified/53.39% abstained; direct material .080197 vs same-member constant .078702. Protected Apr SEALED. | I063 C003 |
| T059 | VERIFIED | Exact-head 50491094440 offline PASS 150/150 and 50491094438 synthetic booking end-to-end PASS, including unsafe symlink/mode and allowed-field PII refusal tests; no live client records. | I064 C009 |
| T060 | VERIFIED | Actual official 2024 BTS source CI 50491964171 PASS fitted three Jan-only conditional quantiles on 28,332 operated rows, evaluated March 31,647 with paired empirical pinball, 42 crossings; measured q50 regression worse and CDF miscalibration. No live T-minus model. | I065 C003 |
| T061 | VERIFIED | Actual successful offline 50491964185 and real BTS 50491964171 verified separate row minima, batched quantile scoring and earlier failed runs 50491775675/50491775562, 50491873421/50491873395 were repaired. | I066 C003 |
| T062 | VERIFIED | Exact-head offline 50491964185 and source-backed 50491964171 PASS; 28,332 train, 31,647 March development, empirical same-row pinball and 42 raw crossings; no customer admission. | I067 C003 |
| T063 | VERIFIED | Exact-head 50492146626 offline PASS 156/156, 50492146658 source PASS with actual original BTS train/model/report SHA and non-promoted four-file scorer, artifact 17310974827; q10 2.2457800, q50 9.1087654, q90 10.0425520, 42 crossings. | I068 C003 |
| T064 | VERIFIED | Exact-head 50562874617 159/159 + genuine BTS 50562874674 PASS on 120k schedule-first sample: 5/10/20% support-constrained material review 143/343/701 vs Jan-smoothed 130/245/630; 1,215 known material events outside all-six training support. April SEALED. | I069 C003 C007 |
| T065 | VERIFIED | Exact-head 50563132641 162/162 unit tests, 50563132660 actual registered historic model/synthetic local HTTP PASS, temporary owned child exit and free-port proof; owner browser/Replit Run choice still OPEN. | I070 C001 C010 |

| T066 | VERIFIED | Regression cases for overlapping/sole missing dimensions, daily reconciliation, label invariance, wrong six-head identities and invalid dates; 50564085372 and 50564085318 PASS. | I071 C003 |

| T067 | VERIFIED | Synthetic nested cohort identity/label-invariance and sealed-field access tests; actual matched BTS 50565725611 PASS, both science gates fail. | I072 C003 |

| T068 | IN_PROGRESS | Static configuration regression requires Node runtime module and existing 8800 mapping; exact-head CI and owner browser check needed. | I073 F016 |

| T069 | IN_PROGRESS | Regression checks all five dispositions, capacity-zero fallback and no action approval; actual browser and agency value unverified. | I074 C007 |

| T070 | VERIFIED | Actual official BTS nested fit CI, independently read back comparison/model/report SHA, fixed cohort and sealed outcomes; 50565725611 PASS; artifact 17341680058. | I075 I072 C003 |

| T071 | VERIFIED | Verify point error and interval metrics against manual residual calculations, same-row empirical baseline and cancellation exclusion; 50571437927 actual source PASS and 50571437929 offline PASS. | I076 C003 |

| T072 | VERIFIED | Large-priority month/target export tests, actual 50572726947 PASS, full denominators, Brier/paired review and model SHA. | I077 C003 |

| T073 | VERIFIED | Verify weather source station/time, ambiguous latest observations, no post-cutoff join, stale and missingness; actual 50572916143 PASS, weather Brier .088362 vs static .100095 and constant .091339. | I078 C005 |

| T074 | VERIFIED | Test trend window cutoff, missing gust and ambiguous latest; actual 50574096702 PASS; latest Brier .089552 vs static .091712, trends .090154. | I079 C005 |

| T075 | VERIFIED | Source SHA, deduplication, schedule-only counts, missing member refusal and matched pressure ablation; source CI pending. | I080 C005 |

| T076 | VERIFIED | Verify calibrator strict inputs, minimum class support, monotonicity, overconfidence correction, bounded fit-only weights and actual source 50575244747 PASS, unweighted combined cancellation AUC .70663, weighting worse. | I081 C003 |

| T077 | VERIFIED | Reference-only label and date isolation, unseen groups fallback, export SHA, 50575579019 four genuine fits PASS; paired result mixed. | I082 C003 C005 |

| T078 | VERIFIED | Known-operated outcome eligibility, negative/zero minutes, RMSE/MAE/pinball/coverage, calibration order statistic and paired day comparison tests; real 50576685579 PASS, interval observed 82.05% coverage; retrospective only. | I083 C003 C005 |

| T079 | VERIFIED | Four standalone negative scientific-integrity tests and actual prior 50574096702 model/readback CI; 50576218981 PASS; source and future receipt remain unqualified. | I084 C003 C005 |

| T080 | VERIFIED | Negative tests reject missing months, conflicting event rows and weighted metric inconsistencies; real prior 50576340431 PASS and offline 50576340490 PASS. | I085 C003 C005 |

| T081 | VERIFIED | Test valid observation, wrong station, post-issued, stale, missing/invalid weather, fraudulent receipts and extra fields; 50576433744 exact-head offline PASS; independent source trust not proven. | I086 C005 |

| T082 | VERIFIED | Verify original source SHA/selection/loader parity, model file SHA and original prediction metrics before any recalibration comparison; 50576605401 PASS: four original CBM SHA, original metrics, separate prior-only calibration. | I087 C003 |

| T083 | VERIFIED | Test full ten-month manifest and fail-closed missing source, partition and SHA; 50576685566 tests PASS, 50576685579 real fitted rerun PASS. | I088 T078 |

| T084 | VERIFIED | Negative tests reject false cancellation counts, development-label calibration, incorrect daily reviewer accounting and corrupted model SHA. Actual CBM readback 50576827189 PASS; no future release. | I089 C003 C005 |

| T085 | IN_PROGRESS | Test fixed-grid bounded probabilities, model & source SHA parity, independent early calibration, unchanged protected outcomes; real prior source CI pending. | I090 C003 C005 |

| T086 | VERIFIED | Four negative/positive fixture scenarios and real eight-CBM SHA readback; 50578333205 real model-file readback PASS; no promotion. | I091 C003 C005 |

| T087 | IN_PROGRESS | Negative fixture preserves month-level performance deterioration as report rather than falsely declaring failed research; new exact-head CI pending. | I092 C003 C005 |

| T088 | VERIFIED | Three shrinkage unit scenarios and 1 full six-family changed-development/sealed-outcome guard passed exact-head CI 50579159396; source workflow 50578842727 PASS with 6/6 denominators and immutable frozen alpha. Added regression for immutable replay, tampered metadata, abstention and protected dates; new exact-head CI pending. No independent future-validity claim. Exact-head 50628197690 PASS for added replay regression. | I093 C003 F010 |

| T089 | VERIFIED | Actual prior source job 50577310250 completed successfully; 38,725 matched Apr–Jun 2026 known-outcome rows, selected blend Brier .088878 vs weather .089204, 91-day Brier interval crosses zero and 10%-budget capture trails combined ranker by six events. Not an independent future test. | I094 C003 C005 |

| T090 | VERIFIED | Failed jobs 50579411525 (6e-17 numeric test), 50579478638 (checkpoint headings) and 50579411676 (preflight test) repaired. 50579561322 exact code-head offline PASS and 50579561292 real BTS source PASS: 31-service-date, 320-resample date-block paired intervals 6/6 heads recorded, report/model SHA verified; no prospective admission. | I095 T088 C003 |

| T091 | VERIFIED | Actual source 50580784474 PASS: 7 Python original-source negative/positive tests and real 2 TAF/2 METAR originals with 2 valid clock candidates each; 50580784466 separate offline PASS. Earlier failed 50580606794 from incorrect fixture UTC expectation repaired without relaxing chronology. No commercial or flight inference. | I096 C003 C012 |

| T092 | IN_PROGRESS | Five source-join fail-closed Node cases passed 50580784466 and 50580784474; real NOAA+fictional T−6 CI shows TAF=1, METAR=1 temporal research candidates and zero ML feature or passenger link. Verified only structural source path; release restrictions intact. Four latest-row regressions verified by 50581953829 and 50581953850. Added bounded segment decoder and original-body integration regressions: 50582163882 and 50582163906 PASS. Six-grid NOAA job 50582396478 PASS; 6 fictional station/horizon probes all had decoded TAF segments. Offline 50582396364 passed 220 Node tests but checkpoint validator rejected noncanonical headings; headings repaired, new exact-head rerun pending. | I097 T091 C003 |

| T115 | VERIFIED | GitHub completed successful 50587772661 on pilot SHA 97f38b0a; independently matched artifact ZIP SHA `bed2d1d56011`, report SHA `9a21c91b8f6d`, six CBM report hashes, 25 source months, per-head known-label constant and fixed 10% review counts. This is exposed Apr–Jun development only; no fresh prospective acceptance. | I120 T114 C003 |
| T114 | VERIFIED | Source-free two-head fixture manually checks observed-label training constant Brier/log loss, winning and losing arms, missing/invalid training denominators and no-customer scorecard. Exact-head fast scorer [50593990839](https://github.com/HKcode22/ReplitTranvr/actions/runs/50593990839) and offline [50593990841](https://github.com/HKcode22/ReplitTranvr/actions/runs/50593990841) PASS at 5a2f54cf; later real five-arm report remains pending. | I119 T105 C003 |
| T113 | VERIFIED | No-network two-month fixture verifies intact retained CSV stays represented, changed or missing unselected CSV halts and leaves manifest unchanged, duplicate requested month fails before fetch. Exact-head offline [50593501593](https://github.com/HKcode22/ReplitTranvr/actions/runs/50593501593) PASS at e890fbc5, including 6 Python downloader tests. | I118 T109 C002 |
| T112 | VERIFIED | Synthetic ZIP with unrelated 2 MiB member proves only selected CSV is extracted, both ZIP/CSV hashes match actual bytes, corrupted selected CRC rejects and preserves prior target. Exact-head offline [50592848747](https://github.com/HKcode22/ReplitTranvr/actions/runs/50592848747) PASS. Official 2024-01 CSV SHA e92febedf6cd51bd87eca0be2fba3f5c1f383b1da41119db7f1cc1a26c4d3286 equals prior inventory. | I117 C002 |
| T111 | VERIFIED | Unit and authenticated loopback HTTP tests ensure private rules output never approves an unverified historical waiver, refund, fare, payer, office route or PNR line; exact-head offline [50592418628](https://github.com/HKcode22/ReplitTranvr/actions/runs/50592418628) PASS. Synthetic CLI remains historical-only. | I116 F019 |
| T110 | VERIFIED | Node test simulates failed GitHub CLI signed URL and proves no credential-bearing URL appears in model/candidate output; exact-head offline [50591873154](https://github.com/HKcode22/ReplitTranvr/actions/runs/50591873154) PASS. Alternate connector model SHA/local selftest verified; owner browser still open. Download-failure fixture now uses an isolated temporary tree so existing artifacts cannot bypass the signed-URL test; local regression passed, exact-head CI pending. | I115 C001 |
| T109 | VERIFIED | Python no-network resume accepts intact official cached month and rejects altered URL, ZIP digest format, CSV name, boolean size, duplicate month/base. Exact-head offline [50591873154](https://github.com/HKcode22/ReplitTranvr/actions/runs/50591873154) PASS; no new real source download. | I114 C002 |
| T108 | VERIFIED | Test neutral partner model comparison on matched hashed historical flight identities and both class labels, missing scores/outcomes, train cutoff, PII, protected future date, duplicate identity and false source-rights claims. Fast Python source-free CI completed as cited. 50590509516 exact-head fast Python partner model handoff evaluation contract PASS, no downloaded teammate weights or source files. | I113 T107 C003 |
| T107 | VERIFIED | Binary paired T−2 vs T−6 synthetic sample, 40-min research cohort and risk metrics, strict future clock/label/PII/duplicate negative cases, missingness not counted as on-time, zero live release; Node source-free CI completed as cited. 50590509888 Node 233+ scoped tests PASS including strict t2-vs-t6 known outcome, missingness and source receipt refusal, no customer-ready claim. Added explicit four-horizon boundary tests and source report coverage gate; exact-head CI pending. Added real original BTS/TAF join source-first privacy/missingness and matched horizon tests; CI pending. | I112 T106 C003 |
| T106 | VERIFIED | Tests 2h exact and ±15-minute window, T24/T6/T2/T90 cross-clock dedup, stale METAR, future-only forecast/receipt provenance, and eight fictional bounded TAF segment probes; all risk-qualified flags remain false. NOAA real-source-structure CI 50590023529 PASS. Initial broad Node 50590023566 FAILED one newly added boundary test (105 min falls in both T2 and T90); corrected dual-label at 105m, but 50590141020 exposed a second mistaken 104.9m expectation (it remains in the T90 band); corrected this test without changing the real dual candidate system; latest exact-head offline source-free CI completed as cited. 50590023529 NOAA and 50590392015 full Node source-proof/candidate tests PASS; T2±15m and T90 touching at 105 correctly dual-listed. Source-authenticated actual airline schedule remains OPEN. | I111 T105 C003 |
| T105 | VERIFIED | Tests genuine same-population 5-arm and both-head data scopes, review denominator conservation, immutable model/prospective veto and strict chronological leakage guard. Exact-head fast CI 50589493014 PASS. 50589493014 verified owner-facing 5-arm/two-head fixed-review count and source/holdout/calibration negative tests; full authentic source report pending. | I110 T104 C003 |
| T104 | VERIFIED | New actual two-CBM synthetic model scoring, inconsistent P(material)<P(cancel) detection without clamping, shared origin/route abstention, altered source/CBM refusal and no customer/alert flags. Fast exact-head CI 50589303644 PASS. 50589303644 verified two-head model/coverage coherence, source mismatch and no booking/release tests. | I109 T103 C003 |
| T103 | VERIFIED | Tested valid immutable frozen bundle SHA, corrupted historical-prior aggregate, bogus hash, duplicate JSON keys, exact CBM SHA and existing unsupported/PII hold. Fast scorer CI 50588635247 PASS, no customer promotion. 50588635247 verified tampered bundle/duplicated JSON key/model hash refusal and source-free CI. | I108 T102 C003 |
| T102 | VERIFIED | Synthetic fitted CatBoost actual CBM probability parity with frozen training aggregates; reject forged hash, customerReady, PNR, protected future date, and unobserved route; Fast source-free CI 50588635247 PASS. 50588635247 and 50589303644 verified actual tiny CBM/score parity and negative forged scope, not original 25-month parity. | I107 T101 C003 |
| T101 | IN_PROGRESS | Aggregate-only JSON provenance, frozen feature reconstruction/score parity for five variants x 2 heads, 31 source-matched rows per head, no outcomes/PNR in bundle; original CBM SHA and no-release tests. Exact source CI pending. | I106 T100 C003 |
| T100 | IN_PROGRESS | Original frozen Jan-Feb/March selector and five-family target-specific calibration checks, strict no-Apr-Jun selection, original prediction parity, paired date-block evaluation and no release, real source CI pending. | I105 I101 C003 |
| T099 | IN_PROGRESS | Static federal calendar tests for Thanksgiving and Sunday return, July 4, Christmas/NewYear, original JS Sunday0 source alignment, outcome mutation invariance and protected months; exact-head CI pending. | I104 T098 C003 |
| T098 | IN_PROGRESS | Eleven train-only network features tests cover distinct airport/route/carrier counts, exact concentration ratios, label mutation, future comparison rows, unseen market, and protected calendars. Full source CI pending. | I103 I102 C003 |
| T097 | IN_PROGRESS | New tests verify fixed train-only banks unaffected by false postflight labels or added future flights, missing source/route/week/date rejects, forbidden protected date; fixed one-column groupby scalar lookup/strengthened unit cases; 50585888269 initial preflight FAILED missing numpy before existing pip step; fixed ordering, 50585983525 failed an incorrect positive test expectation (BOS hour8 one, route four-hour bank two); repaired, new exact-head source CI pending. | I102 I100 C003 |
| T096 | VERIFIED | Pure Python early-calibration selector negative/positive tests and prior 2m original CBM/source identity gate; 50584944554 failed before source download at overbroad family-training file hash guard, now verifies original familyLabel, LEVELS, finiteNumber exact text and unchanged core loader/exporter. 50585039261 completed entire source, original CBM SHA, Jan-Feb fit and March selection; PASS. | I101 I087 C003 |
| T095 | IN_PROGRESS | New 25-month exact old 2m cohort source SHA/labels/CBM readback; 2024 protected April and 2026 Jul–Oct holdout exclusions; matched original-vs-expanded material/cancellation raw/calibrated losses, date-block intervals and fixed review budgets. Exact-head CI pending. | I100 I077 C003 |
| T094 | IN_PROGRESS | Regression tests for unknown selected-review outcomes, immutable all-scheduled event denominator, and worst/best recall/precision/capture accounting; exact-head CI pending. Added decision-curve/coverage/abstention/unknown outcome tests; exact-head source and regression CI pending. | I099 T064 C007 |
| T093 | VERIFIED | Validated original private journal at 50581050115 offline PASS, registered preview 50581050151 PASS. More stringent raw-vs-manifest source clock verification revealed two engineering failures: 50581222768 escaped UTC regex and 50581267844 passed row instead of product-level HTTP start clock. Fixed both without bypassing source checks; exact-head offline run 50581346648 PASS (job 156074990430). Next regression excludes post-decision capture rows before selecting the latest available schedule, so future captures cannot suppress earlier valid observations. Exact-head 50581595379 PASS (job 156075742891). Added canonical UTC schedule-key deduplication and source-envelope validation even with empty journal; 50581771131 PASS (job 156076294905). | I098 T092 C003 |

| T116 | IN_PROGRESS | Offline regression validates 12 April/June colleague DOT score-populations/metrics and admission flags (not material/T90), strict event observed→published→received→durable chronology, other-leg counts, missing-not-negative, reject late/PII/duplicate conflict. Exact head CI pending. CI 50696441528 PASS for prior model-grade and event-pressure regression. Added nine-head actual packaged-v2 input feature-schema provenance category reader, with specific FAA/NWS/TAF/tail/schedule and unknown-source grouping; current exact-head CI pending. | I121 T107 C003 |

| T117 | IN_PROGRESS | New source-free nine compressed peer LightGBM weight SHA/model feature-order/split-node integrity test, nine actual 30+-row saved parity fixtures missingness/feature group evidence; new isolated frozen model parity workflow. Actual official BTS CPU LightGBM trainer adds real per-head monotonic fit seconds, UTC, rows, source SHA, model SHA and CI artifact assertions. Neither offline proof nor 2024 source-fit is original 2026 peer v2 retraining. Exact-head CI pending. New exact-head 02dd5f CI #50698809033 (peer weight proof) FAILED one test that expected numeric horizon order [2,6,24] but real valid fixture order was [24,2,6]; source/parser and nine frozen weights were not at fault. #50698809015 (real public BTS fit) also FAILED at prefit npm test because it runs the same test; no model fit occurred. Corrected only test sorting, strengthened actual source model evidence timing+SHA checks and restarted exact-head CI; new status pending. Corrected CI 50698967012 SUCCESS: independently read all 9 authentic compressed v2 800-tree LightGBM heads, 2h 144/6h 148/24h 118 source features, verified model/metadata SHA and saved Python/Node 40-row parity/sample-missingness; downloadable artifact 17395591314. Original peer fitting duration still UNVERIFIED. Corrected offline 50698966805 FAILED only old checkpoint heading format after all 294 Node tests PASS; older checkpoint titles/required scope metadata repaired without changing facts, new exact-head CI pending. Actual source-fitted LightGBM 50698966940 still running when this checkpoint authored, no seconds fabricated. Dedicated real peer nine-head 800-tree artifact weight/metadata/parity CI 50698967012 PASS, artifact 17395591314; earlier checkpoint format refusal 50698966805 corrected and 50699268453 fast CI PASS; source-fit runtime distinct from peer original training. | I122 T116 C003 |

| T118 | IN_PROGRESS | Synthetic source proof + genuine frozen v2 scorer regression: timely FAA retained, future tail and missing NWS masked, missing schedule abstains, independently untrained T90 refuses, invalid clock/rights/PNR refused. No real source custody; no new numerical model accuracy shown. New exact-head CI pending. | I123 T117 C003 |

| T119 | IN_PROGRESS | Saved genuine LightGBM frozen parity row source-free test verifies 3 horizons x 3 outcome heads, finite probabilities, explicit cancellation subset incoherence/airport previous-tail removal sensitivity counts; model weights unchanged, no real prospectively qualified source or Brier improvement. CI pending. Authentic model weight/coherence/sensitivity source-free CI 50699719934 PASS artifact 17395209880; 0 cancel > material/DOT sample violations, but mean abs T2 material .870 / T6 .925 probability movement upon masking original-tail/prev-leg inputs (not out-of-time skill). | I124 T118 C003 |

| T120 | IN_PROGRESS | Source-free actual peer v2 scoring test covers missing or future-tail source research abstention at T2/T6 while valid research-only aircraft source permits explicit fixed-weight score, 90min remains untrained, original schedule/rights/PII fail closed. Timed real BTS model fit CI 50698966940 PASS; proof 50699719934 PASS; new exact-head guard CI pending. Corrected exact-head 50700082909 fast CI failure: newly added 6h synthetic proof carried 21:00Z original schedule, after 20:00Z T6 cutoff, correctly triggering no-schedule abstention; fixed test-only source clock to 19:00Z, preserving strict original schedule cutoff. 50700083003 evidence CI refused six genuine successful source/model runs missing links in historical CHECKPOINTS.md; reconciled exact GitHub URL+SHA across canonical evidence and history, no verifier bypass. New CI pending. | I125 T119 C003 |

| T121 | IN_PROGRESS | Five Python stdlib tests for FAA original archive source list/date/identity, GDP+operations plan original signature, invalid/absent original refusal and no-as-of-customer claim; separate crosscheck tests of actually committed team FAA events/plans Parquet matching by original claimed issue UTC (not proof of exact original event join). Bounded source CI originals, source SHA, 3 samples, dataset row counts, event matched/missingness and paid/rights failure-closed; no new collector/provider; CI **PENDING**. Source CI 50701601402 failed **before any external network fetch**: one negative test used a 19-byte denied HTML sample while the audited function deliberately refuses any FAA source document <40 bytes; test incorrectly expected the later missing-header failure, not the earlier size refusal. Corrected test to use full-size denied HTML so both security gates remain; new exact-head source CI pending. Prior pilot offline CI 50701601326 PASSED. Second prefetch Python unit CI 50701708775 failed same negative test because asserted literal 'No original FAA' but actual code emits safer 'No FAA original ATCSCC ADVZY header', while short-source size check was correctly fixed. Adjusted exactly one expected error-message string and left both malformed-doc gates active. Exact-head offline 50701708759 PASSED; no FAA external original/network contacted in these failed source CI runs. New source rerun pending. Actual official FAA historical original 3-document signature/derived peer Parquet source proof 50701834066 **PASS**, 50701834149 offline **PASS**. Two first source workflow runs 50701601402 and 50701708775 failed **before** fetching FAA due new negative-test literal, fully repaired; no claim those were genuine source success. | I126 T120 S006 C003 |

| T122 | VERIFIED | Source-readback full 25225 FAA event/59555 FAA plan Parquet aggregate data quality uses original committed binary SHA and strict 11-column/4-column contract. Synthetic tests retain missing FAA program bounds (not silent zero/assumed 3 hours), refuse missing schema and exclude live/source-promotion claims. Existing FAA original readback 50701834066 PASS artifact 17396179524. Expanded quality CI pending. Full authentic source-quality readback and tests [50702159138](https://github.com/HKcode22/ReplitTranvr/actions/runs/50702159138) PASS artifact #17396871560, exact SHA abacf9d4. [Offline 50702159105](https://github.com/HKcode22/ReplitTranvr/actions/runs/50702159105) PASS; [original ML CI evidence 50702159399](https://github.com/HKcode22/ReplitTranvr/actions/runs/50702159399) PASS. 1418/25225 unknown bounds cannot be replaced with 3h original certainty; quality audit completed, no as-of customer source claimed. | I127 T121 S006 C003 |

| T123 | VERIFIED | Source-free schema/eligibility tests for real same-flight BTS×FAA ground stop/GDP/operations plan four-horizon source census, future FAA advisory exclusion, malformed interval and no-source refusals, and original expected NOAA TAF joint-denominator; existing IEM/BTS public CI workflow expanded, new authentic multi-source research CI pending. No model or customer claim. **SOURCE CI 50703876414 SUCCESS**, [artifact 17397701681](https://github.com/HKcode22/ReplitTranvr/actions/runs/50703876414/artifacts/17397701681). Four-horizon outcome-blind 853-real-schedule original BTS+FAA+TAF same-cohort source join SHA/denominators and no-promotion PASS. Offline 50703876517 PASS; original eventual schedule means no true cutoff proof. | I128 T122 S006 C003 |

| T124 | IN_PROGRESS | Source-free Python tests for no-raw-data metadata inventory, secret/result-log redaction, absent root not misreported as deleted, symlink refusal and bounded SHA of original peer source; [CI workflow](../../.github/workflows/pilot-peer-workspace-inventory.yml) pending exact head. No paid provider, GitHub raw CSV upload, DB or original external workspace access. **Verified actual script negative CI 50704248525 PASS**, offline 50704248454 PASS, immutable CI 50704248439 PASS; **NOT** a readback of peer's external workstation; owner manual run pending. | I129 T123 C003 |

| T125 | VERIFIED | Test original research-only FAA/TAF same-flight numeric feature classification, unknown bounds NULL rather than 0/3-hour heuristic, bad source class/nonfinite weather refusal. Same-data public source job physically generates 4×853 private per-flight feature matrices and uploads ONLY aggregate count, missingness, original SHA, original schedule/rights/receiver flags, no source rows. New CI pending. **VERIFIED on exact CI 50704504413** (3412 actual source-derived numeric rows; no flight-level artifact), offline 50704504459 PASS and immutable evidence 50704504421 PASS. All source SHA/denominators/no-outcomes/no-PII/no-model gates passed; caller source receipts and customer qualification remain OPEN. | I130 T124 S006 C003 |

| T126 | VERIFIED | Read all nine genuine compressed v2 target/head features, original train/calibration months and feature group names, preserve unknown original fit/calib/test row counts and real elapsed; assert original historical shuffled training-only KFold and final tail/FAA 3h/NWS start risk. Separate future published/durable time causal target encoding rejects future/same-time labels, validation labels, duplicate source IDs, missing publication, with synthetic tests only. No original combined retraining or rollout. New CI pending. Nine genuine model meta split+feature/unknown-count audit and synthetic future-published label causal encoding [50714002674](https://github.com/HKcode22/ReplitTranvr/actions/runs/50714002674) **PASSED** with original real metadata artifact 17401496540; previous 50714002679 offline FAILED checkpoint formatting only, checkpoint-only metadata repair passed [50714128355](https://github.com/HKcode22/ReplitTranvr/actions/runs/50714128355). Actual original 2026 source-retraining, train counts, as-of receiver rights still open. | I131 T125 C003 |

| T127 | VERIFIED | Safe read-only pyarrow original date-column Parquet census tests cover exact 3-horizon source formats, source SHA, 11-month training+1 calibration+1 blind periods, missed/invalid dates, no labels/PII/duplicate assumptions and missing other machine not deleted. New scoped pilot owner-inventory CI pending, original external raw source not retrieved by GitHub. Verified synthetic three original-horizon source Parquet date-only population/sha scan and privacy/absence guard in [GitHub CI 50714717705](https://github.com/HKcode22/ReplitTranvr/actions/runs/50714717705) SUCCESS; offline [50714717704](https://github.com/HKcode22/ReplitTranvr/actions/runs/50714717704) SUCCESS and original model [50714717779](https://github.com/HKcode22/ReplitTranvr/actions/runs/50714717779) SUCCESS. **Only test contract verified**, external original 2026 cohort still unobserved. | I132 T126 C003 |

| T128 | IN_PROGRESS | New synthetic-only executable CLI regressions: existing API secret without owner PAID flag refuses one-cycle/loop before storage/network; `ALERT_EMAIL_MODE=send` refuses without separate email flag even with mock paid approval; dry-run uses fake sources and needs no key; original trainer/weight scores and live feed source unaffected. Exact-head offline CI pending; no live paid or message sent. | I133 T127 C005 C006 |

| T129 | VERIFIED | Original source-row-order independence regression for contradictory latest same-minute FAA ON/CNX; identical duplicates accepted, after-cutoff advisories excluded; real 4-horizon BTS/FAA/IEM archive source join counts conflict distinct from missing bounds; original numeric source features explicit conflict=1 and active/bounds NULL. Real committed FAA Parquet QA counts ambiguous source-claimed issue-minute groups separately from exact repeats. FAA original and BTS/TAF GitHub source CI triggered; actual source results and all test conclusions pending. Original FAA source [50723155003](https://github.com/HKcode22/ReplitTranvr/actions/runs/50723155003) **PASS** source DQ and negative original parser, 7 conflicting latest source groups. Actual BTS+FAA+IEM 4-horizon [50723155156](https://github.com/HKcode22/ReplitTranvr/actions/runs/50723155156) **PASS** with sample 853 ×4 and no latest conflict in this cohort. Offline [50723154963](https://github.com/HKcode22/ReplitTranvr/actions/runs/50723154963) PASS and unchanged real model weight parity [50723154985](https://github.com/HKcode22/ReplitTranvr/actions/runs/50723154985) PASS; no new model fitted. | I134 T128 S006 C003 |

| T130 | IN_PROGRESS | New synthetic-only end-to-end whole-month streaming official BTS source SHA/privately restricted JSONL test (more than 120k earlier records + 7 dates); corrupt original manifest/data refusal, no outcomes/flight identity leakage; synthetic archive IEM 19-field original TAF test, three-way original teammate FAA event/plans Parquet four-horizon source join denominator and feature-missingness tests, postflight column refusal. One-shot [seven-day source workflow](../../.github/workflows/pilot-weekly-aviation-source.yml) downloads official BTS and established IEM public original, uploads aggregate only; no customer source receiver or accuracy claim. Authentic workflow CI pending. | I135 T129 S006 C003 |

| T131 | VERIFIED | Same-origin/UTC scheduled minute/horizon source lookup memoization regression: 105 actual-schema synthetic source schedule rows × 4 prediction horizons must keep 420 row-denominators despite 84 unique (airport,UTC,horizon) source snapshots and 336 repeated source decisions, with no flight identity/tail/label in keys. Whole-week FAA/TAF source workflow and exact-head Node regression will test; source CI pending. **VERIFIED** actual same-original 14764-row 4-horizon source SHA/status and feature missingness byte-equivalence across original uncached #50723707403 and memoized [#50724212704](https://github.com/HKcode22/ReplitTranvr/actions/runs/50724212704), 28620 distinct source clock snapshots +30436 reuse, all 59056 individual horizon row denominators retained, [artifact 17406030570](https://github.com/HKcode22/ReplitTranvr/actions/runs/50724212704/artifacts/17406030570). Exact offline CI #50724212665 PASS and unchanged original nine-model weights #50724212724 PASS. No labeled model improvement. | I136 T130 S006 C003 |

## Tier C

| ID | Status | Scope and evidence | Related IDs |
|---|---|---|---|
| C001 | VERIFIED | Anonymous research demo and HTTP inference path; visual/customer usability not verified; no live notices. | I001 T001 |
| C002 | VERIFIED | Historical 34-month acquisition + shared sampled cleaning executable; population QA is separate open risk. | I002 F006 |
| C003 | IN_PROGRESS | Real 4-month six-head BTS experiments 50467857323 and 50468181401 PASS; only 2/6 calibrated Brier heads beat Jan constant, material recall 275/2492, cancel AUC .4609. Executable baseline and sealed-holdout no-promotion guard passed CI 50468572749. Fresh prospective acceptance OPEN. | I003 I006 T003 T007 |
| C004 | VERIFIED | 1m HGB separate targets 50272965698 and 2024 real six-head portable logistic 50467857323 + Feb calibrated 50468181401 completed; calibration still fails most Brier baselines, no live target approval. | I004 T004 |
| C005 | IN_PROGRESS | Time-safe weather/aircraft feature feasibility and prospective source receipt integration. | I007 T005 |
| C006 | BLOCKED | Live itinerary/waiver/fare/policy evidence; no provider or customer authorization. | F008 |
| C007 | OPEN | Advisor workflow value and comparative proof, beyond anonymous demo. | F009 T006 |
| C008 | VERIFIED | Source-visible research provenance, guide, registry and reproducible commands; actual long-term storage unresolved. | I005 F007 |

| C009 | IN_PROGRESS | Synthetic two-format itinerary import, privacy and deduplication now also exercised in one Sunday local-model smoke command; real mailbox, partner format and production hosting remain OPEN. | I016 F014 T014 |

| C010 | VERIFIED | Node historical model serving /, /agency-preview, /research and /score over localhost 8800 verified in owner's shell and CI; browser-selected legacy tsx workflow still open F016. | F016 H011 I019 |

| C011 | VERIFIED | Source-linked research scoreboard and coherent three-family output contract, without serving unpromoted models or fake T-minus data. | I022 I023 T018 |

| C012 | IN_PROGRESS | Real-time operator-entered schedule evidence is now durably local/ignored, but not independently authenticated and not a real T−6 model feature. | F017 I024 T019 |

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
| S008 | VERIFIED | Node-only tracked pilot Replit config tested in 50462972857; recovery preserves local legacy config without adding tsx; owner Run selection still open. | F015 I019 |
| S009 | VERIFIED | Use read-only port diagnosis and independently tested 8800 rather than kill an unidentified Replit listener or change hamza-live. | F016 I020 |
| S010 | VERIFIED | Manual prospective research recorder reuses Node and ignored private storage; no new scheduler, paid data provider, GDS, database or live actor role. | I024 C012 |
| S011 | VERIFIED | Pilot reuses Node and small local JSONL; no new Git-agent, scheduler, database, paid provider or process kill to fix sync and audit. | I025 I026 |
