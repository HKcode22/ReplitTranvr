# Pilot — actual GitHub Actions reliability and long-training audit

**Verified pilot branch history at December 21, 2026 Pacific:** 713 separate GitHub workflow runs across 56 workflow families, with **594 success**, **109 failure**, **9 cancelled** and **1 in progress**. That does not mean 109 currently broken models. Read-only GitHub API enumeration and original job logs were inspected. A reproducible [12-page GitHub audit](../scripts/pilot-ci-audit.mjs) and [source-only CI workflow](../.github/workflows/pilot-ci-history-audit.yml) accompany this snapshot.

## Most expensive original CI run families

| Run | Approx GitHub lifecycle | Result | Audit finding |
|---|---:|---|---|
| [50588635163](https://github.com/HKcode22/ReplitTranvr/actions/runs/50588635163) | 104.2 min | FAILED | Interrupted expanded-season research; not sufficient evidence that model accuracy failed. |
| [50589493019](https://github.com/HKcode22/ReplitTranvr/actions/runs/50589493019) | 102.4 min | FAILED | Original log showed GitHub runner shutdown/cancel signal after initial target fitting. |
| [50587904499](https://github.com/HKcode22/ReplitTranvr/actions/runs/50587904499) | 90.0 min | PASS | Full 2024-expanded CatBoost research executed. |
| [50588007074](https://github.com/HKcode22/ReplitTranvr/actions/runs/50588007074) | 80.4 min | PASS | Expanded-year model: cancellation AUC old .732096, expanded .728427; material AUC old .679582, expanded .680436. More historical data alone produced mixed results. |
| [50433523105](https://github.com/HKcode22/ReplitTranvr/actions/runs/50433523105) | 76.8 min | PASS | Earlier clean-data comparison. |
| [50588268658](https://github.com/HKcode22/ReplitTranvr/actions/runs/50588268658) | 70.6 min | FAILED | Same expanded-season family. |
| [50782161757](https://github.com/HKcode22/ReplitTranvr/actions/runs/50782161757) | 68.5 min | PASS | Genuine 34-month, 20m-row source scan plus bounded training. |
| [50588157575](https://github.com/HKcode22/ReplitTranvr/actions/runs/50588157575) | 59.4 min | FAILED | Expanded season family. |
| [50588187483](https://github.com/HKcode22/ReplitTranvr/actions/runs/50588187483) | 51.8 min | FAILED | Expanded season family. |
| [50795522373](https://github.com/HKcode22/ReplitTranvr/actions/runs/50795522373) | 50.3 min | FAILED | Extra category dictionary test hit duplicate-column DataFrame .unique() exception after training; later [50797705417](https://github.com/HKcode22/ReplitTranvr/actions/runs/50797705417) passed. |
| [50587772661](https://github.com/HKcode22/ReplitTranvr/actions/runs/50587772661) | 48.4 min | PASS | Expanded season research. |

**Important:** these are approximate workflow lifecycle minutes, including source download, cleaning and verification. They do not measure Mahid's original LightGBM fitting time or billed CI compute.

## Failure versus recovery

- [50782081274](https://github.com/HKcode22/ReplitTranvr/actions/runs/50782081274): failure was an offline test fixture with duplicate BTS CSV columns, before full model training. Later separate [50976432516](https://github.com/HKcode22/ReplitTranvr/actions/runs/50976432516) passed 398/398 regression tests; the exact older three-family training workflow still has no newer successful same-named run. Never infer that distinct workflow passed.
- [50946366586](https://github.com/HKcode22/ReplitTranvr/actions/runs/50946366586) and [50946366487](https://github.com/HKcode22/ReplitTranvr/actions/runs/50946366487): genuine original FAA-source census errors; corrected real FAA [50956250763](https://github.com/HKcode22/ReplitTranvr/actions/runs/50956250763) and joint-source [50967881391](https://github.com/HKcode22/ReplitTranvr/actions/runs/50967881391) passed.
- [50802719061](https://github.com/HKcode22/ReplitTranvr/actions/runs/50802719061): all 14 original models fit but CI postfit JSON verifier used the wrong field name. Later [50956250645](https://github.com/HKcode22/ReplitTranvr/actions/runs/50956250645) passed and uploaded actual aggregate training results.
- [50976252632](https://github.com/HKcode22/ReplitTranvr/actions/runs/50976252632) and [50976370198](https://github.com/HKcode22/ReplitTranvr/actions/runs/50976370198): checkpoint headings failed while model/Node regressions passed; [50976432516](https://github.com/HKcode22/ReplitTranvr/actions/runs/50976432516) fixed and passed.
- [50589493019](https://github.com/HKcode22/ReplitTranvr/actions/runs/50589493019): last same-named expanded-season workflow remains FAILED due runner shutdown; earlier successful 80/90-minute runs are scientifically inspectable.

## Decisions and additional tooling

Do **not** reflexively repeat every expensive 80–104-minute source-training job. Reuse completed aggregates, distinguish model quality from infrastructure interruption and formulate a genuinely new feature hypothesis before retraining. Continue current original source-availability CatBoost [#50976047103](https://github.com/HKcode22/ReplitTranvr/actions/runs/50976047103) as a new research candidate while other changes proceed; do not assume it passed.

The [read-only Actions auditor](../scripts/pilot-ci-audit.mjs) validates branch, SHA, statuses and chronology; computes latest state per workflow, later same-name repairs and long-run durations, and flags incomplete pagination. The [automatic research report](../.github/workflows/pilot-ci-history-audit.yml) stores aggregate JSON and Markdown only. No paid aviation API, production DB, customer email or other branch was touched.


## Engineering follow-up: expensive identical retraining is now manually controlled

The **latest red fast CI #50977939901** was 405/406 Node tests passing with one outdated expectation that an unobserved future-captured board could be classified as known late. It contradicted the new original-receipt visibility policy. The fixture now requires UNKNOWN when the entire source row arrived after the prediction cutoff, while retaining a positive late state for a genuinely observed row. Scientific leakage protection was not rolled back.

The already successful 80–90-minute **2024 expanded-season workflow** now requires explicit workflow dispatch and has noncanceling per-study concurrency. Its automatic source-code push path has been replaced by [new bounded source-free expanded-year preflight](../.github/workflows/pilot-expanded-season-preflight.yml), which validates actual existing Python feature tests and JS source/schema without downloading 25 BTS months or refitting CatBoost. This prevents expensive incidental repeated runs, but real new historical-model claims must still be made from an explicitly initiated genuine source training CI. Existing successful 50587904499/50588007074 evidence and original weights/metadata are unmodified. New exact-head CI evidence pending.
