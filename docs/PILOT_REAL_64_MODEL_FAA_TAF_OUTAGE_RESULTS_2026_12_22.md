# Pilot — actual original 64 trained models under FAA and TAF outages

**Genuine original FAA/TAF/BTS model source-outage experiment now VERIFIED:** [CI #51058629685 SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/51058629685), job 157648860124, on SHA `126e77fcb04aaece0a9fcf9415d71f43c5d0f187`; [exact-head offline #51058629581 SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/51058629581), job 157648860325, with 495 Node tests and peer/checkpoint preservation. Original full April source population **14,764** (3 airports, 7 days, 59,056 four-horizon source proxies); all **64 real CPU-fitted candidates** successfully compared with three frozen FAA/TAF/BOTH outage scenarios on **4,266** previously-examined Apr 6–7 flights and **428** all-scheduled daily top-decile review slots. Actual aggregate-only [artifact #17548425330](https://github.com/HKcode22/ReplitTranvr/actions/runs/51058629685) downloaded and inspected; `algorithm-ablation-64-candidates.json` SHA256 `dac46d453072354cd7d63c568455469a9088c4072a777283c922f5d5df17c415`. No new real traveler, protected outcome, paid provider or early true original source receipt used.

**Actual original-model outage findings (mixed/negative):** In **80** feature-family no-op conditions the selected immutable source feature vectors/encodings and scores were exactly unchanged, verifying the repair. Across all **32** TAF-using fitted candidates (TAF_ONLY and FAA_TAF ×2 targets ×2 horizons ×4 algorithms), removing TAF original inputs **worsened raw Brier in 29/32** and improved it in 3/32 on the already-examined Apr 6–7 retrospective labels. For **all 64 fitted candidates, FAA_UNAVAILABLE alone changed no reported model scores**, including FAA_ONLY/joint, but **this does not prove FAA is dispensable**: this particular 4,266-flight evaluation segment had only one non-null FAA field per schedule, the advisory plan-name proxy, and weak/absent actionable signed active source variation; the fitted models did not measurably use it. At **T−6 material60**, the Apr5 validation-Brier-selected joint LightGBM raw Brier worsened **0.061106 → 0.065697** with TAF removed and catches fell **21 → 18** at unchanged 428 review slots. At **T−6 cancellation**, Brier **0.012109 → 0.012417** with TAF removed and catches stayed **0/52** (already worse than the ~5.2 uniform-random expected catches). At T−2 cancellation, joint ExtraTrees Brier **0.012180 → 0.012359**, catches **5 → 5**; T−2 material60 joint ExtraTrees Brier actually improved slightly **0.059036 → 0.058940**, but captures fell **41 → 40**. Hence no automatic TAF-missing fallback or customer model is ready. A same-algorithm separately fitted STATIC candidate on both-source absence sometimes improves Brier relative to the masked joint (T−6 material60 **0.059420 vs 0.065697**, catches **21 vs 18**), but can be worse (T−2 material60 STATIC Brier **0.059869 vs 0.058940**, catches **24 vs 40**); do not choose this fallback based on exposed test labels. These are April retrospective proxies, not signed live original T−2/T−6 source observation.

## Same-source exact data and ethics

| Evidence | Genuine readback |
|---|---|
| Official original April BTS source | SHA256 `71b1ac148bb7a344161b5eeb846aa662fae8d986b37025f8d8d92383b8c13ee7`; 597,919 original April source rows streamed before 14,764 selected original April 1–7 three-airport scheduled proxy rows |
| Original teammate FAA | Authentic existing events 25,225 and plans 59,555 in source; 26 joined FAA+TAF numerical features per horizon, not signed actual agency receiver clocks |
| Original archived IEM TAF | Source archive SHA256 `cb1eb159fdf5f05110d54882dd0612bf4498fa7d8c41f86024a222d4df947f1d`; issue/segment proxy only |
| Four temporal feature views | 59,056 local-only source feature rows from the **same** 14,764 flight identities (not independent samples) |
| Train | Original April 1–4, 8,325 known each target/horizon |
| Validation / predeclared chooser | Original April 5, 2,173 known, choose by **validation Brier**, not test |
| Exposed development comparison | Original Apr 6–7, 4,266 scheduled with actual postflight labels, 52 cancellations and 256 material60 |
| Fixed daily advisor capacity | 428 all-scheduled combined daily top-10% slots; missing labels distinguished, no real advisor action |
| Actual original model class | 4 algorithms (Logistic L2, balanced Logistic, regularized LightGBM, ExtraTrees) ×4 source groups (static/FAA/TAF/joint) ×2 outcomes ×T2/T6 = 64 actual trained model variants; prefit original models preserved |
| Original source CI | [#51058629685 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/51058629685) artifact 17548425330, JSON digest `dac46d453072354cd7d63c568455469a9088c4072a777283c922f5d5df17c415` |
| New code and static proof | Source family absence stays NULL + explicit missingness, never false normal/no restriction; no new fit or calibration after blackout; source-excluded model feature dictionaries/matrices exact |
| Customer qualification | **False** — original airline schedule version/received/persisted flight cutoffs, FAA/TAF actual receiver proof, rights, live ticket/waiver/seat/partner consent still missing |

## Raw performance under exact original validation-selected models

| Horizon | Real target | Validation-selected original model | Baseline raw Brier | TAF unavailable raw Brier | Known catches baseline → no TAF at same 428 reviews |
|---|---|---|---:|---:|---|
| T−2 | Cancellation | ExtraTrees joint FAA+TAF | 0.01217998 | 0.01235875 | 5 → 5 |
| T−2 | Material60 | ExtraTrees joint FAA+TAF | 0.05903551 | 0.05894042 | 41 → 40 |
| T−6 | Cancellation | LightGBM regularized joint FAA+TAF | 0.01210868 | 0.01241688 | 0 → 0 |
| T−6 | Material60 | LightGBM regularized joint FAA+TAF | 0.06110625 | 0.06569676 | 21 → 18 |

**FAA_UNAVAILABLE was unchanged for each of these four real selected source models. BOTH_UNAVAILABLE matched TAF_UNAVAILABLE for these four.** That is a descriptive limitation of original feature variation in these particular flight dates; it is not evidence that actual future signed FAA programs cannot matter.

## Same-algorithm/source-specific frozen alternative candidates — NOT a validated policy

A separately trained candidate already exists for each original algorithm using only still-available source families. The following fixed mapping is a potential research follow-up, **not an outcome-selected product rule**: FAA missing → original TAF_ONLY trained candidate; TAF missing → original FAA_ONLY candidate; both missing → original STATIC candidate.

| Already fitted original model and horizon | Both inputs masked, joint model Brier / caught | Separate STATIC original Brier / caught | Interpretation |
|---|---|---|---|
| T−2 cancellation ExtraTrees | 0.01235875 / 5 | 0.012651 / 4 | STATIC fallback worse on both historical metrics |
| T−2 material60 ExtraTrees | 0.05894042 / 40 | 0.059869 / 24 | STATIC fallback loses **16** known events at same review slots |
| T−6 cancellation LightGBM | 0.01241688 / 0 | 0.012213 / 1 | STATIC lowers Brier but still captures only 1 of 52 cancellations |
| T−6 material60 LightGBM | 0.06569676 / 18 | 0.059420 / 21 | STATIC appears more robust on this exposed date, **not independent promotion evidence** |

**Do not adopt any source-specific fallback on the strength of these already-viewed April 6–7 outcomes.** Real source-family availability must be observed at actual cutoffs first, and fallback must be fixed using prior training/validation and independently later flights. A lower Brier can still miss more of the disruptions advisors needed to review.

## Most important underlying data-quality finding

The report's original Apr 6–7 source feature census has **4,266 non-null FAA field cells across 4,266 flights (one per flight)**, but **17,624** non-null TAF cells at T−2 and **18,013** at T−6. Many archived FAA advisory/plan records exist in the 25,225/59,555 historical team data; that does not imply a valid, usable signed-program feature was present on this specific selected flight/time cohort. Models trained on historical masked data that ignore FAA are **not** evidence that an actual verified live FAA input would add no value. The full 14,764-flight 7-day source census also includes genuine FAA active advisory proxies on other dates, but not necessarily flight operational effect or receiver clocks.

## Source confidence and next implementation

The next high-value work is **availability-aware source qualification** and an honestly selected train/validation-only fallback router, not adding more 2026Q2 voting committees or adjusting a fallback using the exposed Apr6–7 responses. The model should abstain or invoke a valid previously trained static/single-source candidate only when the real source, cutoffs, identity, rights and missingness justify it. Test source outage on independently future chronological dates with enough true FAA active-program events; compare genuine advisor false-review burden and independently qualified T−2/T−6 original issuer/receiver clocks. All original peer models, no paid API, no production databases, no travelers touched.

**Scientific result:** engineering and genuine historical robustness experiment VERIFIED; predictive improvement/partner acceptance **not established**.
