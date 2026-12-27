# Pilot ML & CI evidence — find the training, diagnosis, exact source and outcome

- December 26 Pacific. [Corrected FAA fusion #52031408658](https://github.com/HKcode22/ReplitTranvr/actions/runs/52031408658) and [saved Material60 replay #52032756931](https://github.com/HKcode22/ReplitTranvr/actions/runs/52032756931) completed. The [joint team report](../reports/PILOT_SHARED_TEAM_BACKTEST_INTEGRATION_2026_12_26.md) records the actual fitted counts, metric tradeoffs and unverified peer comparison.

## December 26 UTC — current FAA body failure and T24 zero-fit readback

- [Current FAA originals run #51872525110](https://github.com/HKcode22/ReplitTranvr/actions/runs/51872525110) — SUCCESS at `0bf5606b03ddb33e31ac3e87c9010aa696481a58` as a bounded workflow. Actual artifact **17882357841** independently downloaded and SHA-256 checked against GitHub metadata: `055be0b2af9889df0800d77aff2b1bf34e18b23c240c457330581892f78162cb`. Six HTTP 200 responses failed before any body was retained; all six old manifest errors were TypeError. Zero body bytes, detail pages or rows. The feed is incomplete, not an empty zero-event feed. New code records phase and bounded failure category.
- [T24 day-ahead horizon run #51840024204](https://github.com/HKcode22/ReplitTranvr/actions/runs/51840024204) — workflow SUCCESS at `cc202bd50186d9fa804797efd45cb9c70a9c8c71`; downloaded artifact **17870311135** and independently matched ZIP SHA-256 `3bf93f44cb98df97f38c7b2007895227abb9510ad79127a836aac9a73b3df650` to GitHub. Actual report: `SOURCE_COVERAGE_OR_VARIATION_HOLD_NO_FIT`, zero full fits. T1440 positive source rows train/calibration/development = **355/14/132**, below the fixed 100-row calibration minimum; T120 = **9120/327/3111**. Q2 labels were not used and no extra SPC requests were made.
- [Detailed current source and model hold report](../docs/PILOT_CURRENT_FAA_SOURCE_AND_T24_HOLD_2026_12_26.md). These are source and experiment-readback results; no current flight-linked feature, prediction, external rights or customer acceptance was established.

## December 25 Pacific — exact itinerary acceptance and T90 measured results

[51772420419](https://github.com/HKcode22/ReplitTranvr/actions/runs/51772420419) — `4f018d560dd351def46d8e52950479a6b18bb44c` SUCCESS 832 native tests, new ordered itinerary binding regression, 515 reports.

[51772420437](https://github.com/HKcode22/ReplitTranvr/actions/runs/51772420437) — `4f018d560dd351def46d8e52950479a6b18bb44c` SUCCESS Internal synthetic booking import regression success.

[51772420602](https://github.com/HKcode22/ReplitTranvr/actions/runs/51772420602) — `4f018d560dd351def46d8e52950479a6b18bb44c` SUCCESS Combined-team internal integration success.

[51772420457](https://github.com/HKcode22/ReplitTranvr/actions/runs/51772420457) — `4f018d560dd351def46d8e52950479a6b18bb44c` SUCCESS Registered historical product preview success.

[51772420426](https://github.com/HKcode22/ReplitTranvr/actions/runs/51772420426) — `4f018d560dd351def46d8e52950479a6b18bb44c` SUCCESS Immutable evidence trace success.

[51771433741](https://github.com/HKcode22/ReplitTranvr/actions/runs/51771433741) — `bb04c1723385e8caa74bda105ea9e912c81eae83` SUCCESS Eight actual full fits with exact T120 comparator reproduction; independently verified artifact 17843845906; mixed result, no promotion.

## December 25 Pacific — NWS SPC exact native acceptance

[51771854466](https://github.com/HKcode22/ReplitTranvr/actions/runs/51771854466) — `e38b8b76dc42816916c30fce2c3d257c50e5cec2` SUCCESS 831 native tests, three new NWS cases, 514 reports, no failures/skips.

[51771854424](https://github.com/HKcode22/ReplitTranvr/actions/runs/51771854424) — `e38b8b76dc42816916c30fce2c3d257c50e5cec2` SUCCESS Combined-team internal integration success.

[51771854396](https://github.com/HKcode22/ReplitTranvr/actions/runs/51771854396) — `e38b8b76dc42816916c30fce2c3d257c50e5cec2` SUCCESS Registered historical product preview success.

[51771854441](https://github.com/HKcode22/ReplitTranvr/actions/runs/51771854441) — `e38b8b76dc42816916c30fce2c3d257c50e5cec2` SUCCESS Immutable evidence trace success.

## December 25 Pacific — T90 source implementation native acceptance

[51771433631](https://github.com/HKcode22/ReplitTranvr/actions/runs/51771433631) — `bb04c1723385e8caa74bda105ea9e912c81eae83` SUCCESS 828 native tests, 513 canonical reports, no failures or skips.

[51771433579](https://github.com/HKcode22/ReplitTranvr/actions/runs/51771433579) — `bb04c1723385e8caa74bda105ea9e912c81eae83` SUCCESS Immutable evidence trace success.

## December 25 Pacific — verified FAA identity and NOAA trace

[51764246131](https://github.com/HKcode22/ReplitTranvr/actions/runs/51764246131) — `b7bc0a4e0b1f78f62e02981403837ef9001bb5f4` SUCCESS 828 native tests and 512 canonical reports, both FAA integrity groups passed.

[51764246145](https://github.com/HKcode22/ReplitTranvr/actions/runs/51764246145) — `b7bc0a4e0b1f78f62e02981403837ef9001bb5f4` SUCCESS Immutable evidence and documentation trace success.

[51764246157](https://github.com/HKcode22/ReplitTranvr/actions/runs/51764246157) — `b7bc0a4e0b1f78f62e02981403837ef9001bb5f4` SUCCESS Registered historical preview success, internal only.

[51764246123](https://github.com/HKcode22/ReplitTranvr/actions/runs/51764246123) — `b7bc0a4e0b1f78f62e02981403837ef9001bb5f4` SUCCESS Combined-team integration internal regression success.

[51763678327](https://github.com/HKcode22/ReplitTranvr/actions/runs/51763678327) — `8404667c8978827949279d5b4ffee3229316327b` SUCCESS Exact immutable trace success.

## December 25 Pacific — actual ordered NOAA capture and native acceptance

[51763678325](https://github.com/HKcode22/ReplitTranvr/actions/runs/51763678325) — `8404667c8978827949279d5b4ffee3229316327b` SUCCESS 826 native tests passed zero failures/skips and 511 reports, two new cutoff tests.

[51763678489](https://github.com/HKcode22/ReplitTranvr/actions/runs/51763678489) — `8404667c8978827949279d5b4ffee3229316327b` SUCCESS Real public NOAA two original bodies 14 rows, 15660 bytes, new attempt clock policy; no flight qualification.

[51763678315](https://github.com/HKcode22/ReplitTranvr/actions/runs/51763678315) — `8404667c8978827949279d5b4ffee3229316327b` SUCCESS Registered historical preview smoke succeeded internal only.

## December 25 Pacific — source-delay result and owner evidence native acceptance

[51762098865](https://github.com/HKcode22/ReplitTranvr/actions/runs/51762098865) — `18f0b87341db928157ed3fd8120d160853de8ee5` SUCCESS 824 native tests passed zero failures/skips and 510 reports, both owner-report cases passed.

[51762099003](https://github.com/HKcode22/ReplitTranvr/actions/runs/51762099003) — `18f0b87341db928157ed3fd8120d160853de8ee5` SUCCESS Immutable evidence and documentation trace passed.

[51760803320](https://github.com/HKcode22/ReplitTranvr/actions/runs/51760803320) — `2a1e0c5179313b1a0b39fefae4d04b77c2b4d270` SUCCESS Eight full matched fits, strict issue buffer mixed/negative, exact comparator reproduced.

## December 25 Pacific — multi-capture source replay native acceptance

[51761616245](https://github.com/HKcode22/ReplitTranvr/actions/runs/51761616245) — `03168aa35b61df6e6ab0d367fcc040fcbbaefd05` SUCCESS 822 native tests passed zero failures/skips and 509 canonical checkpoints, four new integration cases.

[51761616246](https://github.com/HKcode22/ReplitTranvr/actions/runs/51761616246) — `03168aa35b61df6e6ab0d367fcc040fcbbaefd05` SUCCESS Immutable CI evidence and documentation trace passed.

## December 25 Pacific — original-response integrity and issue-delay native readback

[51760803272](https://github.com/HKcode22/ReplitTranvr/actions/runs/51760803272) — `2a1e0c5179313b1a0b39fefae4d04b77c2b4d270` SUCCESS 818 native tests passed zero failures/skips and 508 canonical checkpoints.

[51760359964](https://github.com/HKcode22/ReplitTranvr/actions/runs/51760359964) — `b8565652f85da00a493a71e436e5b27b09b6523f` SUCCESS 818 native tests and both original receipt binding regressions passed.

[51760359905](https://github.com/HKcode22/ReplitTranvr/actions/runs/51760359905) — `b8565652f85da00a493a71e436e5b27b09b6523f` SUCCESS Exact immutable evidence trace completed successfully.

[51760359915](https://github.com/HKcode22/ReplitTranvr/actions/runs/51760359915) — `b8565652f85da00a493a71e436e5b27b09b6523f` SUCCESS Registered preview smoke succeeded internal only.

[51760360018](https://github.com/HKcode22/ReplitTranvr/actions/runs/51760360018) — `b8565652f85da00a493a71e436e5b27b09b6523f` SUCCESS Combined-team same booking internal regression succeeded.

## December 25 Pacific — calibration closure and journal acceptance

[51756207334](https://github.com/HKcode22/ReplitTranvr/actions/runs/51756207334) — `cb49e8836b4bcb5562137d5ab0ff226b42eca197` SUCCESS Four full baseline fits and four calibrators independently verified; stack rejected, slope inconclusive, no promotion.

[51756207371](https://github.com/HKcode22/ReplitTranvr/actions/runs/51756207371) — `cb49e8836b4bcb5562137d5ab0ff226b42eca197` SUCCESS 816/816 native tests and 506 canonical reports.

[51755662419](https://github.com/HKcode22/ReplitTranvr/actions/runs/51755662419) — `340fbb3ce878e16b34c3356e99a8bee2d8de5839` SUCCESS 816/816 native, both append custody tests passed and 505 checkpoint reports.

[51755662442](https://github.com/HKcode22/ReplitTranvr/actions/runs/51755662442) — `340fbb3ce878e16b34c3356e99a8bee2d8de5839` SUCCESS Exact online trace succeeded.

[51755662475](https://github.com/HKcode22/ReplitTranvr/actions/runs/51755662475) — `340fbb3ce878e16b34c3356e99a8bee2d8de5839` SUCCESS Registered preview smoke success internal only.

## December 25 Pacific — SPC context and latest NOAA readback

[51753433579](https://github.com/HKcode22/ReplitTranvr/actions/runs/51753433579) — `ae7861919a3f9339bac7176c9a10347bbd608bca` SUCCESS Eight full fits, peer ensemble deteriorated both targets, destination coverage HOLD, ZIP and original archive hashes independently verified.

[51754676996](https://github.com/HKcode22/ReplitTranvr/actions/runs/51754676996) — `c47cac03fb7559c79b0e154f6de908311ecebecc` SUCCESS 814/814 native regressions zero failures/skips, 504 canonical reports verified.

[51754676964](https://github.com/HKcode22/ReplitTranvr/actions/runs/51754676964) — `c47cac03fb7559c79b0e154f6de908311ecebecc` SUCCESS 14 original rows, 15944 bytes, ZIP and two original hashes independently verified, zero flight links.

[51754676936](https://github.com/HKcode22/ReplitTranvr/actions/runs/51754676936) — `c47cac03fb7559c79b0e154f6de908311ecebecc` SUCCESS Exact-head immutable evidence trace passed.

[51754677098](https://github.com/HKcode22/ReplitTranvr/actions/runs/51754677098) — `c47cac03fb7559c79b0e154f6de908311ecebecc` SUCCESS Registered historical operator preview smoke passed, internal only.

## December 25 Pacific — verified frozen recovery integration

[51754102488](https://github.com/HKcode22/ReplitTranvr/actions/runs/51754102488) — `ddeb000aecdf061699a478b4a6c37de3065ccdcb` SUCCESS 811/811 native tests zero failures/skips and 503 canonical checkpoints verified.

[51754102445](https://github.com/HKcode22/ReplitTranvr/actions/runs/51754102445) — `ddeb000aecdf061699a478b4a6c37de3065ccdcb` SUCCESS Exact-head online evidence trace completed successfully.

[51754102442](https://github.com/HKcode22/ReplitTranvr/actions/runs/51754102442) — `ddeb000aecdf061699a478b4a6c37de3065ccdcb` SUCCESS Registered historical model and operator preview smoke passed, internal only.

[51754102436](https://github.com/HKcode22/ReplitTranvr/actions/runs/51754102436) — `ddeb000aecdf061699a478b4a6c37de3065ccdcb` SUCCESS Combined Raya and Mahid internal advisor regression passed.

## December 25 Pacific — SPC context study code verification

[51753433434](https://github.com/HKcode22/ReplitTranvr/actions/runs/51753433434) — `ae7861919a3f9339bac7176c9a10347bbd608bca` SUCCESS Exact-head offline regression and canonical checkpoint step success.

[51753433465](https://github.com/HKcode22/ReplitTranvr/actions/runs/51753433465) — `ae7861919a3f9339bac7176c9a10347bbd608bca` SUCCESS Exact-head online immutable CI metadata recheck success.

## December 25 Pacific — confirmed publication recovery

[51749195763](https://github.com/HKcode22/ReplitTranvr/actions/runs/51749195763) — `a5e20feb83b88296f1c120cf74f96aeb22996086` SUCCESS 807/807 native tests and 501 checkpoint canonical index/parent verification success.

[51749195759](https://github.com/HKcode22/ReplitTranvr/actions/runs/51749195759) — `a5e20feb83b88296f1c120cf74f96aeb22996086` SUCCESS Exact-head immutable evidence trace including online GitHub metadata verification success.

## December 24 Pacific — publication recovery

[51748831617](https://github.com/HKcode22/ReplitTranvr/actions/runs/51748831617) — `49935ca4c68f36d2f5c246fdec191c90d101775e` FAILURE 804/807 tests pass; three preservation tests fail because original sampler mode changed 100644 to 100755; overflow test passed.

[51748831618](https://github.com/HKcode22/ReplitTranvr/actions/runs/51748831618) — `49935ca4c68f36d2f5c246fdec191c90d101775e` SUCCESS Immutable evidence trace successfully completed at exact SPC reconciliation commit.

[51748958734](https://github.com/HKcode22/ReplitTranvr/actions/runs/51748958734) — `91edeff00d2368acb3fe364989b98ce4ef4a5e54` FAILURE 807/807 native tests passed; canonical checkpoint step failed due to root index missing or unsorted.

## December 24 Pacific — SPC and prospective verification

[51742030337](https://github.com/HKcode22/ReplitTranvr/actions/runs/51742030337) — `7a759b3f62433b7eeb0af4adda04b68e80951722` SUCCESS Eight full matched SPC fits; independent ZIP and six original source hashes verified; cancellation mixed and Material60 improved retrospectively.

[51742428860](https://github.com/HKcode22/ReplitTranvr/actions/runs/51742428860) — `27853d9ce19526c3e7f1b68262967d09bdf1f2b3` SUCCESS 806/806 native tests zero failures/skips.

[51742428823](https://github.com/HKcode22/ReplitTranvr/actions/runs/51742428823) — `27853d9ce19526c3e7f1b68262967d09bdf1f2b3` SUCCESS Exact-head immutable CI evidence and documentation trace success.

## December 24 Pacific — latest verified software

[51742030325](https://github.com/HKcode22/ReplitTranvr/actions/runs/51742030325) — `7a759b3f62433b7eeb0af4adda04b68e80951722` SUCCESS 804/804 native regressions zero failures/skips.

## December 24 Pacific — verified seven-station NOAA originals

[51741400659](https://github.com/HKcode22/ReplitTranvr/actions/runs/51741400659) — `3eb1c21c2ccc26999378edb874d1f35d60ba7c18` SUCCESS 14 actual original weather rows, 16313 bytes, artifact independently SHA verified, zero flight qualification.

[51741400587](https://github.com/HKcode22/ReplitTranvr/actions/runs/51741400587) — `3eb1c21c2ccc26999378edb874d1f35d60ba7c18` SUCCESS 804/804 native regressions zero failures/skips.

## December 24 Pacific — verified FAA source quality fits

[51704334639](https://github.com/HKcode22/ReplitTranvr/actions/runs/51704334639) — `e6fc78d908109331e9ee3b6bd164e81813287002` SUCCESS Eight actual corrected vector fits, cancellation deteriorated and Material60 mixed, artifact SHA verified.

[51705233244](https://github.com/HKcode22/ReplitTranvr/actions/runs/51705233244) — `68a1c36e18ef1c023c20045c7b97dc6c3de3b7a4` SUCCESS 803/803 native regression tests zero failures/skips.

[51705233174](https://github.com/HKcode22/ReplitTranvr/actions/runs/51705233174) — `68a1c36e18ef1c023c20045c7b97dc6c3de3b7a4` SUCCESS 184 exact historical entries checked against GitHub.

## December 24 Pacific — verified corrected joint full fits

[51702664042](https://github.com/HKcode22/ReplitTranvr/actions/runs/51702664042) — `050b15fdb95e68165089683db95f778e86719e2f` SUCCESS Six full corrected-source fits, nested coherence zero violations, improved cancellation ranking and degraded fitted calibration.

[51704334662](https://github.com/HKcode22/ReplitTranvr/actions/runs/51704334662) — `e6fc78d908109331e9ee3b6bd164e81813287002` SUCCESS 802/802 native regressions, zero failures/skips.

[51704334665](https://github.com/HKcode22/ReplitTranvr/actions/runs/51704334665) — `e6fc78d908109331e9ee3b6bd164e81813287002` SUCCESS 181 exact historical CI conclusions and SHA readbacks verified.

## December 24 Pacific — verified aircraft original audit

[51704090447](https://github.com/HKcode22/ReplitTranvr/actions/runs/51704090447) — `9768540c4e10403ebb3a1a3abe6b4291a20b67cd` SUCCESS 802/802 native tests zero failures/skips, original aircraft rotation audit tests passed.

## December 24 Pacific — verified booking locator protection

[51702970488](https://github.com/HKcode22/ReplitTranvr/actions/runs/51702970488) — `edfaa1996b0ee5cb7c718e7dd45babfc8efb5991` SUCCESS 800/800 native regressions zero failures/skips.

[51702970457](https://github.com/HKcode22/ReplitTranvr/actions/runs/51702970457) — `edfaa1996b0ee5cb7c718e7dd45babfc8efb5991` SUCCESS 178 historical exact SHA and conclusion readbacks verified.

## December 24 Pacific — verified route ambiguity regression

[51702663902](https://github.com/HKcode22/ReplitTranvr/actions/runs/51702663902) — `050b15fdb95e68165089683db95f778e86719e2f` SUCCESS 799/799 native regressions, no failures/skips, route ambiguity/ticket protection.

## December 24 — verified corrected challenger results

| Stage | CI run | Exact SHA | Verified result |
|---|---|---|---|
| corrected_combined_57_69_eight_full_fits | [51586621069](https://github.com/HKcode22/ReplitTranvr/actions/runs/51586621069) | `e2ac2cfd84b89e2ff5ceeeacb5b1fccb8625ea90` | SUCCESS: Eight actual full corrected-source fits, original archive and corrected vector fingerprints matched, mixed performance |
| corrected_combined_source_head_native | [51586620786](https://github.com/HKcode22/ReplitTranvr/actions/runs/51586620786) | `e2ac2cfd84b89e2ff5ceeeacb5b1fccb8625ea90` | SUCCESS: 798/798 native regressions zero failures/skips and checkpoint verification |
| corrected_combined_source_head_online_trace | [51586620959](https://github.com/HKcode22/ReplitTranvr/actions/runs/51586620959) | `e2ac2cfd84b89e2ff5ceeeacb5b1fccb8625ea90` | SUCCESS: 174 pinned historical conclusions and SHA readbacks verified via GitHub API |

## December 24 — verified planning-conflict and joint-state fits

| Stage | CI run | Exact SHA | Verified result |
|---|---|---|---|
| faa_plan_conflict_eight_full_fits | [51582294408](https://github.com/HKcode22/ReplitTranvr/actions/runs/51582294408) | `12585251152d3da9b42005791c43172caf0b8123` | SUCCESS: Eight actual matched fits, 1603 conflicting signatures, measured changed rows and mixed/degraded performance |
| joint_state_six_full_fits | [51582869554](https://github.com/HKcode22/ReplitTranvr/actions/runs/51582869554) | `28969dd6c265088b9405b38070eeefbfe230fb4b` | SUCCESS: Six actual matched fits, zero joint nesting violations, stronger cancellation ranking but mixed calibration and M60 deterioration |
| unified_private_watchlist_native_offline | [51585449978](https://github.com/HKcode22/ReplitTranvr/actions/runs/51585449978) | `f6c159c0f63d2dcd68ecd2673b1116ac120e5da3` | SUCCESS: 798/798 native regressions, zero failures/skips including private watchlist boundary |

## December 24 — verified mailbox version ordering

| Stage | CI run | Exact SHA | Verified result |
|---|---|---|---|
| mailbox_version_clock_native_offline | [51584963800](https://github.com/HKcode22/ReplitTranvr/actions/runs/51584963800) | `57c0ca80ab4ecb9f8e894e9aee44e13bf95f5187` | SUCCESS: 796/796 native regressions and immutable checkpoints passed, zero failures/skips |

## December 24 — verified resolved-flight source protection

| Stage | CI run | Exact SHA | Verified result |
|---|---|---|---|
| resolved_flight_source_native_offline | [51582869348](https://github.com/HKcode22/ReplitTranvr/actions/runs/51582869348) | `28969dd6c265088b9405b38070eeefbfe230fb4b` | SUCCESS: 794/794 native regressions, zero failures/skips, resolved-flight source HOLD regression passed |
| joint_state_source_head_online_trace | [51582869419](https://github.com/HKcode22/ReplitTranvr/actions/runs/51582869419) | `28969dd6c265088b9405b38070eeefbfe230fb4b` | SUCCESS: 168 immutable entries verified against exact live GitHub metadata |

## December 24 — verified coherent Material60 and version audit

| Stage | CI run | Exact SHA | Verified result |
|---|---|---|---|
| coherent_material_six_full_fits | [51579794923](https://github.com/HKcode22/ReplitTranvr/actions/runs/51579794923) | `0ae80eeaad0fb942b67fd74e7ad45f8cf7ecf7b6` | SUCCESS: Six real full fits, conditional composition eliminated incoherence but degraded ensemble Brier and captures; artifact digest verified |
| fixed_reference_schedule_versions_native_offline | [51582294360](https://github.com/HKcode22/ReplitTranvr/actions/runs/51582294360) | `12585251152d3da9b42005791c43172caf0b8123` | SUCCESS: 793/793 native tests, zero failures/skips, two version cutoff regressions passed |

## December 24 — verified TAF and mailbox evidence

| Stage | CI run | Exact SHA | Verified result |
|---|---|---|---|
| origin_taf_corrected_eight_actual_fits | [51578246954](https://github.com/HKcode22/ReplitTranvr/actions/runs/51578246954) | `22770c2e7e3e856871c52fb839261be887fe1929` | SUCCESS: Eight real matched FAA/BTS/TAF fits, 21 archive sources and independent artifact digest verified; mixed results |
| mailbox_poll_lease_native_offline | [51580195235](https://github.com/HKcode22/ReplitTranvr/actions/runs/51580195235) | `af52e06a2cb5e32682973f5a4a5c91481d382593` | SUCCESS: 791/791 native regressions and checkpoint/TIERS passed without skips |
| coherent_material_source_head_online_trace | [51579795053](https://github.com/HKcode22/ReplitTranvr/actions/runs/51579795053) | `0ae80eeaad0fb942b67fd74e7ad45f8cf7ecf7b6` | SUCCESS: 163 historical entries verified via GitHub API exact metadata |

## December 24 — verified catalog recovery and preserved intermediate failure

| Stage | CI run | Exact SHA | Verified result |
|---|---|---|---|
| catalog_order_repair_native_offline | [51578810652](https://github.com/HKcode22/ReplitTranvr/actions/runs/51578810652) | `b73d151686eadf9d0581e7a95a899044af7773e7` | SUCCESS: 788/788 native regressions, checkpoint and TIERS passed, no skips |
| catalog_order_repair_online_trace | [51578810679](https://github.com/HKcode22/ReplitTranvr/actions/runs/51578810679) | `b73d151686eadf9d0581e7a95a899044af7773e7` | SUCCESS: 160 original catalog entries rechecked online with exact GitHub SHA and conclusions |
| mailbox_intermediate_inherited_catalog_failure | [51578588916](https://github.com/HKcode22/ReplitTranvr/actions/runs/51578588916) | `3e224ff3dc7f8470fc3925aef0cd4c5c6c335216` | FAILURE: 787/788 regressions passed including both new mailbox tests; inherited catalog test alone failed |

## December 24 — preserve trace catalog order-test failures

| Stage | CI run | Exact SHA | Verified result |
|---|---|---|---|
| taf_quarantine_offline_catalog_order_test_failure | [51578247123](https://github.com/HKcode22/ReplitTranvr/actions/runs/51578247123) | `22770c2e7e3e856871c52fb839261be887fe1929` | FAILURE: One native regression failed due to positional success assumption in metadata tamper test |
| taf_quarantine_trace_catalog_order_test_failure | [51578246955](https://github.com/HKcode22/ReplitTranvr/actions/runs/51578246955) | `22770c2e7e3e856871c52fb839261be887fe1929` | FAILURE: Local evidence trace failed same metadata tamper test; online stage skipped |

## December 24 — origin TAF failure and destination FAA completed evidence

| Stage | CI run | Exact SHA | Verified result |
|---|---|---|---|
| origin_taf_first_archive_invalid_rows | [51577713869](https://github.com/HKcode22/ReplitTranvr/actions/runs/51577713869) | `dd4863631b11c99b2d64076fc02e9ffebde28829` | FAILURE: Native preflight including miniature fits passed; first archive response refused before BTS downloads, zero full fits |
| origin_taf_first_source_head_offline | [51577713670](https://github.com/HKcode22/ReplitTranvr/actions/runs/51577713670) | `dd4863631b11c99b2d64076fc02e9ffebde28829` | SUCCESS: Exact head offline and checkpoint/TIERS workflow passed |
| route_specific_destination_faa_eight_fits | [51573399133](https://github.com/HKcode22/ReplitTranvr/actions/runs/51573399133) | `52899cdd304b71d0695d2a536b672fbbd118c218` | SUCCESS: Eight full real matched fits; mixed capture/calibration results; independent ZIP digest matched |

## December 24 — recent exact CI links and preserved publication failures

| Stage | CI run | Exact SHA | Verified result |
|---|---|---|---|
| offline_readback_repair | [51564853749](https://github.com/HKcode22/ReplitTranvr/actions/runs/51564853749) | `f449069db27435b001a1711370b40512ba4fbd52` | SUCCESS: 761/761 native Node regressions plus canonical checkpoint/TIERS passed |
| bounded_current_noaa_originals | [51564853681](https://github.com/HKcode22/ReplitTranvr/actions/runs/51564853681) | `f449069db27435b001a1711370b40512ba4fbd52` | SUCCESS: Two original public NOAA bodies, four rows, independently downloaded ZIP digest matches; no flight qualification |
| combined_calibration_source_head_offline | [51564059874](https://github.com/HKcode22/ReplitTranvr/actions/runs/51564059874) | `1b1a8c337cf0861e7f17340b7c018e3c30600e56` | SUCCESS: Exact source head offline regression passed |
| faa_network_source_head_offline | [51559295613](https://github.com/HKcode22/ReplitTranvr/actions/runs/51559295613) | `a8c5c03d1e2eae1858de9b12df7a2419718214d4` | SUCCESS: Exact network feature source head offline regression passed |
| faa_network_eight_actual_fits | [51559295738](https://github.com/HKcode22/ReplitTranvr/actions/runs/51559295738) | `a8c5c03d1e2eae1858de9b12df7a2419718214d4` | SUCCESS: Eight real historical matched FAA network context fits passed |
| expanded_destination_eight_actual_fits | [51556743640](https://github.com/HKcode22/ReplitTranvr/actions/runs/51556743640) | `632690f6977f522ff74bf5083a31f98666f164ba` | SUCCESS: Eight real matched destination weather coverage fits passed |
| expanded_destination_source_head_offline | [51556743401](https://github.com/HKcode22/ReplitTranvr/actions/runs/51556743401) | `632690f6977f522ff74bf5083a31f98666f164ba` | SUCCESS: Exact destination feature source head offline passed |
| destination_earlier_twelve_actual_fits | [51551000883](https://github.com/HKcode22/ReplitTranvr/actions/runs/51551000883) | `8dfce2d81c53084fd68922328cb101e5fe40dbad` | SUCCESS: Twelve actual matched destination and earlier-context fits passed |
| exporter_brace_failure | [50476883156](https://github.com/HKcode22/ReplitTranvr/actions/runs/50476883156) | `e3afe3c7f867af705e61c4ad7a730fe7152ebf64` | FAILURE: Initial six-head CatBoost exporter syntax failure |
| int8_calibration_failure | [50476983417](https://github.com/HKcode22/ReplitTranvr/actions/runs/50476983417) | `f0dd3ee560b951b7dcd9e6c32f0572e3ee0752a8` | FAILURE: Initial Python CatBoost calibration overflow |
| catboost_attribute_failure | [50478933655](https://github.com/HKcode22/ReplitTranvr/actions/runs/50478933655) | `10efc927a9adafc918b6b9c84f69db907482c764` | FAILURE: Real model readback unsupported CatBoost property |
| transfer_python_syntax_failure | [50479128176](https://github.com/HKcode22/ReplitTranvr/actions/runs/50479128176) | `2c288aed79b649fecf5c48c7017e482e99178c9e` | FAILURE: Initial May–Jun transfer Python syntax preflight |
| transfer_basename_failure | [50479251398](https://github.com/HKcode22/ReplitTranvr/actions/runs/50479251398) | `8b8f02f2e96d5a748a27b8fdfb102f908887e9f0` | FAILURE: May–Jun transfer file-name callback failure |
| checkpoint_initial_title_mismatch | [50485724222](https://github.com/HKcode22/ReplitTranvr/actions/runs/50485724222) | `2c9c697c7517c411eaca631ff075585973573307` | FAILURE: First new pilot chronological checkpoint CI failed Markdown title contract |
| checkpoint_newline_test_overescaped | [50485839193](https://github.com/HKcode22/ReplitTranvr/actions/runs/50485839193) | `41a4e6e28e976d52170a6a4e73b68ce83fa17f8a` | FAILURE: Checkpoint generated Markdown test failed because regex matched literal escaped delimiters |
| checkpoint_stale_newline_test_before_fix | [50485955738](https://github.com/HKcode22/ReplitTranvr/actions/runs/50485955738) | `56a72b32e3f3b639a83bb4bee04669e1c51333d1` | FAILURE: Separate new source-model commit's offline job inherited still failing Markdown test |
| checkpoint_shallow_checkout_parent_missing | [50486056121](https://github.com/HKcode22/ReplitTranvr/actions/runs/50486056121) | `3e0a92764a03343c36075ecf31f967530a41d09f` | FAILURE: New pilot checkpoint gate failed only at first-parent Git SHA lookup in GitHub runner |
| checkpoint_title_metadata_ci_failure | [50698966805](https://github.com/HKcode22/ReplitTranvr/actions/runs/50698966805) | `ace6e2da17a420f7db716c7daabd2868feb5ddeb` | FAILURE: Fast offline 294 Node tests passed but two older progress reports lacked required canonical headings; metadata repaired in next commit. |
| pilot_faa_source_archive_mock_body_failure | [50701601402](https://github.com/HKcode22/ReplitTranvr/actions/runs/50701601402) | `10b9009c3ef853e0555442fa3d859687b15fd70c` | FAILURE: New FAA original source runner stopped before HTTP on deliberately malformed short fake HTML source test; no source readback performed |
| pilot_faa_source_archive_header_literal_prefetch_failure | [50701708775](https://github.com/HKcode22/ReplitTranvr/actions/runs/50701708775) | `1c54959e0c21efa4d96c82733b2ccf281bd6c19e` | FAILURE: FAA original-source CI stopped before fetch because denied original header error message test expected reversed word order; actual strict refusal was correct |
| receipt_readback_offline_link_index_failure | [51566191318](https://github.com/HKcode22/ReplitTranvr/actions/runs/51566191318) | `c8ced2d1e3a7ea14f3237b1aec299e96575f5897` | FAILURE: Native 765 tests: 763 passed, 2 evidence catalog cross-link assertions failed; new receipt tests passed |
| receipt_readback_trace_link_index_failure | [51566191334](https://github.com/HKcode22/ReplitTranvr/actions/runs/51566191334) | `c8ced2d1e3a7ea14f3237b1aec299e96575f5897` | FAILURE: Two local trace assertions failed before online verification because catalog entries were missing Markdown direct links |
| receipt_readback_combined_team_regression | [51566191311](https://github.com/HKcode22/ReplitTranvr/actions/runs/51566191311) | `c8ced2d1e3a7ea14f3237b1aec299e96575f5897` | SUCCESS: Existing Raya and Mahid advisor integration regression passed; internal fixture scope only |
| receipt_readback_registered_preview | [51566191326](https://github.com/HKcode22/ReplitTranvr/actions/runs/51566191326) | `c8ced2d1e3a7ea14f3237b1aec299e96575f5897` | SUCCESS: Registered historical-model preview passed; internal software scope only |



**Scope:** `HKcode22/ReplitTranvr` **pilot only**. **Owner reading order:** start with the first table, open the linked GitHub Actions run for the job + logs, compare the **exact commit SHA**, then read its companion report for source rows, code, model metrics and refusal decisions. `governance/CHECKPOINTS.md` begins with the same direct links and is the live engineering chronology. Machine-checkable run metadata are in [ML_CI_RUNS.json](ML_CI_RUNS.json).

**Interpretation:** An actual GitHub training CI means the pipeline ran. A scientifically poor model can have a **green engineering CI**. Original files were Jan–Apr 2024 (April outcome protected); May–Jun 2024 is a later-date transfer for these frozen weights but **not** a pristine project-wide holdout because earlier 34-month experiments used these months. No valid customer T−6 forecast, signed as-of source receipts or airline policy/waiver authorization exists.

## Completed ML and research CI — click a run to see EXACTLY what happened

| Area / model stage | Clickable CI run | Source commit | What, how, why, next interpretation |
|---|---|---|---|
| Final evidence-publication offline regression | [51511965395](https://github.com/HKcode22/ReplitTranvr/actions/runs/51511965395) | 1a99d74f2524 | Success: final documentation/checkpoint publication passed offline syntax, model/demo regression and checkpoint/TIERS gates. No application code or model weights changed. [Current owner report](../reports/TRAVNR_PILOT_PROGRESS_2026-12-24_CURRENT.md) |
| Final evidence-publication immutable ML trace | [51511965498](https://github.com/HKcode22/ReplitTranvr/actions/runs/51511965498) | 1a99d74f2524 | Success: all pinned historical ML conclusions and exact SHAs were rechecked after publication. No model promotion or customer-readiness claim is implied. [Current owner report](../reports/TRAVNR_PILOT_PROGRESS_2026-12-24_CURRENT.md) |
| Pushed current-head offline regression | [51511477086](https://github.com/HKcode22/ReplitTranvr/actions/runs/51511477086) | eb133cdd4c03 | Success: pushed owner-progress/checkpoint batch passed syntax, isolated model/demo regression and checkpoint/TIERS gates. No model weights changed; this is engineering evidence, not customer readiness. [Current owner report](../reports/TRAVNR_PILOT_PROGRESS_2026-12-24_CURRENT.md) |
| Pushed current-head immutable ML evidence trace | [51511477064](https://github.com/HKcode22/ReplitTranvr/actions/runs/51511477064) | eb133cdd4c03 | Success: pinned historical run conclusions and exact SHAs were rechecked at the pushed head. This does not prove source rights, prospective value or partner acceptance. [Current owner report](../reports/TRAVNR_PILOT_PROGRESS_2026-12-24_CURRENT.md) |
| Pushed current-head registered synthetic preview | [51511477082](https://github.com/HKcode22/ReplitTranvr/actions/runs/51511477082) | eb133cdd4c03 | Success: registered historical model HTTP/scoring and fictional advisor workflow passed. The packet remains `VERIFIED_SYNTHETIC_DEMO_ONLY`; no live provider, traveler or customer-ready signal. [Current owner report](../reports/TRAVNR_PILOT_PROGRESS_2026-12-24_CURRENT.md) |
| Current exact-head offline regression | [51509005815](https://github.com/HKcode22/ReplitTranvr/actions/runs/51509005815) | cc02d08b7f62 | Success: syntax, isolated model/demo regression and checkpoint/TIERS gates passed at the current pilot HEAD. No model weights changed; this is engineering evidence, not customer readiness. [Current owner report](../reports/TRAVNR_PILOT_PROGRESS_2026-12-24_CURRENT.md) |
| Current exact-head immutable ML evidence trace | [51509005797](https://github.com/HKcode22/ReplitTranvr/actions/runs/51509005797) | cc02d08b7f62 | Success: pinned historical ML run conclusions and exact SHAs were rechecked at the current head. This does not prove source rights, prospective value or partner acceptance. [Current owner report](../reports/TRAVNR_PILOT_PROGRESS_2026-12-24_CURRENT.md) |
| Prior report/governance commit offline regression | [51505552009](https://github.com/HKcode22/ReplitTranvr/actions/runs/51505552009) | `b902b3fa9916` | **721/721** tests passed at the exact reporting commit, including checkpoint and governance gates. No application code or model weights changed. [Owner report](../reports/TRAVNR_PILOT_PROGRESS_2026-12-24.md) |
| Prior report/governance commit evidence trace | [51505552051](https://github.com/HKcode22/ReplitTranvr/actions/runs/51505552051) | `b902b3fa9916` | Rechecked pinned historical run conclusions and exact SHAs at the reporting commit. Does not promote a model. [Owner report](../reports/TRAVNR_PILOT_PROGRESS_2026-12-24.md) |
| Current report-base offline regression | [51506029488](https://github.com/HKcode22/ReplitTranvr/actions/runs/51506029488) | `4933f696ae8e` | Exact-head offline workflow completed successfully; report-only changes did not modify model weights or application scoring. [Owner report](../reports/TRAVNR_PILOT_PROGRESS_2026-12-24.md) |
| Current report-base ML evidence trace | [51506029543](https://github.com/HKcode22/ReplitTranvr/actions/runs/51506029543) | `4933f696ae8e` | Exact-head run verified the pinned ML evidence index; no source qualification or model promotion is implied. [Owner report](../reports/TRAVNR_PILOT_PROGRESS_2026-12-24.md) |
| Real-source T2 evolution — eight actual fits | [51343849462](https://github.com/HKcode22/ReplitTranvr/actions/runs/51343849462) | `3c2257555e1b` | LightGBM/CatBoost compare 39 vs 53 features for cancellation and Material60; 104,438 training rows/model and 124.1655 measured fit seconds. At 10% review, the 39-feature mean caught 314 vs 302 cancellations and 1,335 vs 1,331 Material60 events. Historical sources; no promotion. [Full aggregate readback](../docs/PILOT_T2_SOURCE_EVOLUTION_8FIT_RESULTS_2026_12_24.md) |
| Target-correct full-roster evaluator | [51350385989](https://github.com/HKcode22/ReplitTranvr/actions/runs/51350385989) | `0e9f2a79e367` | Target-specific frozen evaluation and full-scheduled-roster capacity accounting succeeded; separates matched scored rows from roster review burden. No new model fit. [Owner report](../reports/TRAVNR_PILOT_PROGRESS_2026-12-24.md) |
| Full-roster evaluator offline CI | [51350386009](https://github.com/HKcode22/ReplitTranvr/actions/runs/51350386009) | `0e9f2a79e367` | Offline regression, checkpoint and TIERS gates completed successfully at the exact evaluator source SHA. No new model fit or promotion. [Owner report](../reports/TRAVNR_PILOT_PROGRESS_2026-12-24.md) |
| Latest exact-head offline regression | [51501830935](https://github.com/HKcode22/ReplitTranvr/actions/runs/51501830935) | `5b0397d58c00` | Complete offline suite and governance checks; **721/721 tests passed**. This is software/repository validation, not predictive lift or customer acceptance. [Owner progress report](../reports/TRAVNR_PILOT_PROGRESS_2026-12-24.md) |
| Latest exact-head ML evidence trace | [51501830898](https://github.com/HKcode22/ReplitTranvr/actions/runs/51501830898) | `5b0397d58c00` | Pinned evidence catalog trace succeeded at the exact head. This validates references and provenance, not source availability or model quality. [Owner progress report](../reports/TRAVNR_PILOT_PROGRESS_2026-12-24.md) |
| Latest exact-head registered synthetic preview | [51501862125](https://github.com/HKcode22/ReplitTranvr/actions/runs/51501862125) | `5b0397d58c00` | Registered historical-model and five fictional advisor-case preview passed; two fictional itineraries/three legs. `VERIFIED_SYNTHETIC_DEMO_ONLY`. [Owner progress report](../reports/TRAVNR_PILOT_PROGRESS_2026-12-24.md) |
| 21-month fixed-recency weights | [51495414834](https://github.com/HKcode22/ReplitTranvr/actions/runs/51495414834) | `158b69d617dd` | Eight actual LightGBM fits, UNIFORM vs 45D/90D/180D on the same public BTS schedule cohort. Exposed Q2-2026; 45D worsened Brier/AUC/AP on both targets and all weighted variants caught fewer events at 10% review. **Interpretation:** Close this exposed-cohort weight search; aggregate-only audit, no promotion. [Full metrics, artifact hashes and limits](../docs/PILOT_21MONTH_FIXED_RECENCY_45D_RESULTS.md) |
| 34 month challengers | [50433523105](https://github.com/HKcode22/ReplitTranvr/actions/runs/50433523105) | `11e4734298b8` | 34-month / 1m-source historical contender experiment. Official BTS historical files, quality checks, CatBoost/LightGBM compared. **Interpretation:** Large sample is historical research; no qualified as-of source clock. [Details](../reports/BTS_2024_2026_RICH_FEATURES.md) |
| family source first | [50475016369](https://github.com/HKcode22/ReplitTranvr/actions/runs/50475016369) | `e7df6321e988` | Real 2024 Jan–Apr six-target source-eligibility study. 2,240,444 records parsed; 120k sampled before outcome filtering; April SEALED. **Interpretation:** Corrects per-head population/denominator evidence, not a model lift. [Details](../reports/BTS_2024_SCHEDULE_FIRST_FAMILY.md) |
| clean feature ablation | [50476070226](https://github.com/HKcode22/ReplitTranvr/actions/runs/50476070226) | `b9f2c8c721fd` | Clean BTS source → matched 9 vs 14 schedule-feature experiment. Six-head Brier/AUC/AP/ECE/log loss and 5/10/20 review, 6 extreme delay values. **Interpretation:** Added interactions worse 6/6 Brier; do not adopt. [Details](../reports/BTS_2024_CLEANED_FEATURE_ABLATION.md) |
| six head catboost training | [50477543604](https://github.com/HKcode22/ReplitTranvr/actions/runs/50477543604) | `1cb518d8343f` | Six genuine trained CatBoost .cbm model files and Node comparator. Jan fit; Feb intercept calibration; March comparison; April sealed; six SHA256s. **Interpretation:** 5/6 Brier gains vs Node on development; material ranking still weak. [Details](../reports/BTS_2024_CATBOOST_SAME_COHORT.md) |
| trained weights readback | [50479029497](https://github.com/HKcode22/ReplitTranvr/actions/runs/50479029497) | `8564a26f1ec8` | Reload six genuine archived CatBoost trees and apply February shifts. Verify each model hash, synthetic schedule score, reject tampering. **Interpretation:** Model bytes alone omit Feb intercept; readback required for parity. [Details](../governance/CHECKPOINTS.md) |
| may june temporal transfer | [50479474224](https://github.com/HKcode22/ReplitTranvr/actions/runs/50479474224) | `1a3c49ddb57c` | Unchanged Jan-fit/Feb-calibrated CatBoost applied to May–Jun 2024. 1,220,875 source rows; 120k sample; six targets; 61 service-day uncertainty. **Interpretation:** Material Brier .099199 > Jan constant .096651; project-wide pristine test not claimed. [Details](../reports/BTS_2024_CATBOOST_MAY_JUNE_TRANSFER.md) |
| science admission | [50480252042](https://github.com/HKcode22/ReplitTranvr/actions/runs/50480252042) | `5f7e06fa7d80` | Cross-artifact frozen-model science and integrity audit. All six CBM SHA, source/label/metric totals, drift, 5/10/20 review check. **Interpretation:** Technical evidence valid; scientific customer release refused. [Details](../reports/BTS_2024_FROZEN_SCIENCE_ADMISSION.md) |
| registered preview ci | [50480117487](https://github.com/HKcode22/ReplitTranvr/actions/runs/50480117487) | `b6ac11e9bd61` | Registered historical reference model HTTP smoke. Exact historical artifact; anonymous Node port 8800; synthetic agency only. **Interpretation:** Does NOT verify owner's Replit Run-button browser/publishing. [Details](../docs/SUNDAY_PARTNER_DEMO.md) |
| previous checkpoint ci | [50480356881](https://github.com/HKcode22/ReplitTranvr/actions/runs/50480356881) | `adf0a93d6768` | Prior exact-head offline regression and governance check. Node tests and npm tiers; historical model not retrained. **Interpretation:** Code regression only; no customer model improvement evidence. [Details](../governance/CHECKPOINTS.md) |

## Failed experiments — diagnoses and fixes (NOT hidden)

| Failed CI run | Code version | What failed | Actual technical root cause | What repaired it |
|---|---|---|---|---|
| [50476883156](https://github.com/HKcode22/ReplitTranvr/actions/runs/50476883156) | `e3afe3c7f867` | Initial six-head CatBoost exporter syntax failure | Unexpected closing brace prevented preflight Node test | Fixed before actual source-backed training completed |
| [50476983417](https://github.com/HKcode22/ReplitTranvr/actions/runs/50476983417) | `f0dd3ee560b9` | Initial Python CatBoost calibration overflow | int8 sum overflow incorrectly claimed both classes not present | Fixed with np.sum(...,dtype=np.int64); regression added |
| [50478933655](https://github.com/HKcode22/ReplitTranvr/actions/runs/50478933655) | `10efc927a9ad` | Real model readback unsupported CatBoost property | feature_count_ absent in actual CatBoost .cbm reader | Fixed using exact positional feature_names_ |
| [50479128176](https://github.com/HKcode22/ReplitTranvr/actions/runs/50479128176) | `2c288aed79b6` | Initial May–Jun transfer Python syntax preflight | Invalid multiple assignment count=0,caught=0,expected=0. | Corrected initializers; not a failed ML metric |
| [50479251398](https://github.com/HKcode22/ReplitTranvr/actions/runs/50479251398) | `8b8f02f2e96d` | May–Jun transfer file-name callback failure | Array.map passed index to path.basename optional suffix | Fixed via files.map(p=>basename(p)); real transfer later passed |

These failures are **engineering exceptions**, not independent evidence that CatBoost did poorly. Later successful model training [50477543604](https://github.com/HKcode22/ReplitTranvr/actions/runs/50477543604), readback [50479029497](https://github.com/HKcode22/ReplitTranvr/actions/runs/50479029497), and temporal transfer [50479474224](https://github.com/HKcode22/ReplitTranvr/actions/runs/50479474224) provide actual source-backed scientific metrics. They do not retroactively change failed CI statuses.

## Step-by-step: how to inspect original real ML training

1. Open [six-head actual model-fitting run 50477543604](https://github.com/HKcode22/ReplitTranvr/actions/runs/50477543604), inspect the job `matched-catboost` → its `Train six genuine CatBoost classifiers...` step; the exported run artifact contains `catboost-report.json`, the six SHA256-identified `.cbm` files and original Node baseline report. These weights were trained with January 2024 labels only and separately intercept-calibrated with February labels; March is development, April remains SEALED.
2. Read [the original real-model scorecard](../reports/BTS_2024_CATBOOST_SAME_COHORT.md) for per-head Brier, log loss, AUC, AP, ECE and same-date daily 5/10/20% review. Five of six heads beat the Node model's **March Brier**, not the customer baseline on new dates.
3. Open [training-weights reload 50479029497](https://github.com/HKcode22/ReplitTranvr/actions/runs/50479029497), where exact six file hashes and the February intercept offsets are actually read back. Without offsets, the `.cbm` file's raw probability alone is *not* the reported calibrated forecast.
4. Open [post-March real-source transfer 50479474224](https://github.com/HKcode22/ReplitTranvr/actions/runs/50479474224): unchanged models, no recalibration, May/Jun BTS source; material Brier **.099199 vs Jan-only constant .096651 (worse)**. Read [exact month, subgroup, and review errors](../reports/BTS_2024_CATBOOST_MAY_JUNE_TRANSFER.md).
5. Open [frozen science admission CI 50480252042](https://github.com/HKcode22/ReplitTranvr/actions/runs/50480252042): cross-checks all six original hashes and both metric sources. It correctly passes **data/science reproducibility** while refusing **customer-model promotion**. Read [error drift and admission decision](../reports/BTS_2024_FROZEN_SCIENCE_ADMISSION.md): direct material underpredicts later event frequency by ~5.41 percentage points and has negative Brier skill.
6. For source cleaning first, open [real 2024 source eligibility 50475016369](https://github.com/HKcode22/ReplitTranvr/actions/runs/50475016369) and [same-sample feature experiment 50476070226](https://github.com/HKcode22/ReplitTranvr/actions/runs/50476070226). Interactions worsened **all six** March Brier scores while occupying most hash buckets. These are not frozen customer features.
7. To see why a model release is still blocked, consult [SCIENTIFIC_RISKS](SCIENTIFIC_RISKS.md), [PILOT_CONTRACT](PILOT_CONTRACT.md), [TIERS](TIERS/REGISTER.md) and the [Sunday acceptance checklist](../docs/SUNDAY_ACCEPTANCE.md). **Evidence of GitHub CI is not evidence of airline rights, a live API, real T−6 timing, permitted customer bookings or partner impact.**

## Location and retention of actual data and weights

The public-source BTS CSVs were fetched into **temporary GitHub Actions runners**, not committed and not written to production PostgreSQL. The six CatBoost CBM files exist in the **run-scoped Actions artifact** of [50477543604](https://github.com/HKcode22/ReplitTranvr/actions/runs/50477543604), whose documented retention is 30 days; that is not a persistent signed model registry. The bounded research CI scripts are [pilot-family-catboost.yml](../.github/workflows/pilot-family-catboost.yml), [pilot-catboost-bundle.yml](../.github/workflows/pilot-catboost-bundle.yml), [pilot-catboost-transfer.yml](../.github/workflows/pilot-catboost-transfer.yml) and [pilot-frozen-admission.yml](../.github/workflows/pilot-frozen-admission.yml). Actual research code is in [compare_family_catboost.py](../scripts/compare_family_catboost.py), [score_catboost_bundle.py](../scripts/score_catboost_bundle.py), [evaluate_catboost_transfer.py](../scripts/evaluate_catboost_transfer.py) and [frozen-admission.mjs](../server/ml/frozen-admission.mjs).

To verify this index locally run `npm run evidence:check`. In CI, `node scripts/verify-ml-ci-links.mjs --online` also looks up **real GitHub run ID, completed conclusion, branch and exact SHA** against the GitHub API; no run is invented and no CI can silently change into a production authorization.

## Next model-quality experiment: May-only recalibration → June error, not new customer release
The clean source and CatBoost provenance is fixed. A separate bounded [six-head May→June intercept diagnostic workflow](../.github/workflows/pilot-calibration-drift.yml) tests whether a **single base-rate calibration shift learned only on May** can improve June error relative to the original February-frozen forecast, a January-only constant, and a May-only constant. It reports all six head metrics and unchanged 5/10/20 ranking. **This is not a pristine holdout** because both months appeared in earlier 34-month project research. Until its actual GitHub run finishes, the results are not considered measured; no model is served or promoted.

## Completed Dec 19 actual model-drift experiment and exact CI (read this after six-head training)
- **[Source-backed six-head CatBoost May-fit / June-evaluate CI 50480901816 — PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50480901816)**, original code `d90c438104cee05807113263b355d0c10e58e76e`. **What:** reread the genuine six original SHA-bound CatBoost trees, original Feb calibration and the identical official 120k May/June 2024 cohort. **How:** fit one additional May intercept using May outcomes only, apply it unchanged to June without unsealing April; check six June Brier/logloss/AUC/AP/ECE, daily 5/10/20 review ranking, date-cluster intervals and Jan/May constant benchmarks. **Why:** determine whether later material underprediction is predominantly global calibration drift. **Result:** June direct material Brier .095461→.094661, but Jan constant .093324 remains better; June 10% daily review catches 791/6217. No new customer model. [Complete measured report](../reports/BTS_2024_MAY_ONLY_JUNE_CALIBRATION.md), [original CI artifact](https://github.com/HKcode22/ReplitTranvr/actions/runs/50480901816/artifacts/17307037898).
- [Exact offline model/protection tests 50480901697 — PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50480901697). Confirms small May-only calibration operator rejects invalid inputs and preserves June outcome isolation; no independent real source performance claim from tests alone.
- [Online 14-run evidence link, exact SHA and conclusion verifier 50480783483 — PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50480783483) and [second online trace 50480901740 — PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50480901740). These check **actual GitHub API metadata** for the earlier historical research runs including failed jobs. Do not treat a CI failure as a scientific result or a green CI as a customer release.

## New chronology-controlled seasonal CatBoost challenger (source CI not yet complete)
The previous real May-only calibration experiment [50480901816](https://github.com/HKcode22/ReplitTranvr/actions/runs/50480901816) could not make the direct material model better than a constant risk. The next engineering candidate is a **four-season historical training ablation** that may learn service-month variation: add 2023 Feb/May/Aug/Nov to the existing Jan 2024 fitting rows, then calibrate Feb2024 and compare on EXACT same March2024 records against original CatBoost six SHA256-verified weights. Original 2024 source sampler, target denominators and April holdout remain unchanged. [Executable source-backed workflow](../.github/workflows/pilot-seasonal-catboost.yml) and [seasonal training script](../scripts/compare_seasonal_catboost.py) specify how. Real results must be linked after successful execution, without calling historical development an independently held-out prospective source.

## Actual Dec 19 six new CatBoost models across four 2023 seasons — exact GitHub science
- **[Official BTS seasonal-training CI 50482298739 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50482298739)** at exact code SHA `d4b5c369d90b7c3d01cab5c1101fcd3603b7a9e4`. **What:** adds 2023 Feb/May/Aug/Nov 100,000 outcome-independent schedules (2,249,471 raw identities) before original January 2024, then trains six genuinely saved CatBoost classifiers. **How:** original 2024 Node weights reproduced exactly against SHA, 2024 Jan/Feb/Mar source/target identities untouched, original six CBM files SHA-checked, Feb-only intercept adjustment, March same exact evaluation cohort. **Why:** one-month January fitting failed to represent broader training history. **Observed:** six/6 March Brier losses lower than original; material Brier .073180→.072046 and fixed 10% review capture 271→413, but material .072046 is still slightly worse than expanded-training-prevalence constant .071983; no customer model promotion. [Full per-head source report](../reports/BTS_2023_FOUR_SEASON_CATBOOST_MATCHED_MARCH.md), [actual six fitted CBM artifact](https://github.com/HKcode22/ReplitTranvr/actions/runs/50482298739/artifacts/17307916905).
- [Earlier seasonal CI 50482218194 — FAILED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50482218194) because archived original research did not include Node `family-models.json`. **Correct repair:** reconstruct it deterministically from exact 2024 source and fail if its model SHA differs; successful 50482298739 is separate and cannot change historical failure status.
- [Independent T24/T6/T90 prospective manual-coverage regression 50482864424 — PASSED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50482864424) and [online CI run metadata 50482864451 — PASSED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50482864451). Neither claims real source receipts or operational flight model accuracy.
- [Real source-matched frozen seasonal model May/June benchmark workflow](../.github/workflows/pilot-seasonal-transfer.yml) will determine later-date robustness; it must be separately linked only when GitHub CI completes. Both months were exposed project-wide in past research, so still no pristine future generalization even after a PASS.

## Real after-training May/June 2024 evaluation — six *frozen* seasonally extended models, actual conclusions
**[Real source-backed same-row six-head seasonal transfer 50483712377 — PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50483712377)**, exact code `b0b08bdf0086679ed4dad8e4a71ab2ba0e1b9765`. **What:** test the real six newly fitted older-season CatBoost models from [50482298739](https://github.com/HKcode22/ReplitTranvr/actions/runs/50482298739) against the six original January-only CatBoost models on identical *official* May/June BTS 2024 observations. **How:** source SHA/dedup/sample parity with old transfer [50479474224](https://github.com/HKcode22/ReplitTranvr/actions/runs/50479474224), verify 12 real CBM file hashes and separate Feb intercept offsets, evaluate all six heads, all months, Brier/AUC/AP/ECE, service-day 95% intervals and fixed 5/10/20 review. **Why:** a March gain could disappear over later calendar dates. **Measured:** six/6 May/June Brier gains against original; material **.099199→.098238**, AUC .5794→.6000, 10% review 1,663→2,220. **Critical:** original Jan-only constant .096651 Brier still beats new model .098238 and May/June were project-wide previously exposed; **NOT customer-ready**. [Actual six-head model error report](../reports/BTS_2023_SEASONAL_MAY_JUNE_TRANSFER.md) and [machine-readable true source artifact](https://github.com/HKcode22/ReplitTranvr/actions/runs/50483712377/artifacts/17308460469).

**Failed source experiments are not erased:** [50483382060](https://github.com/HKcode22/ReplitTranvr/actions/runs/50483382060) (genuine 27.7 MB expanded CBM rejected by old 24 MiB input bound), [50483415404](https://github.com/HKcode22/ReplitTranvr/actions/runs/50483415404) (Python function declaration literal escaped newline/indentation) and [50483562233](https://github.com/HKcode22/ReplitTranvr/actions/runs/50483562233) (Python test declaration literal escaped newline). Their fixes are respectively bounded SHA-checked 40 MiB readback and actual Python newlines with **all new source/test files py_compile'd in the short universal offline workflow**. [Fast syntax CI 50483654720](https://github.com/HKcode22/ReplitTranvr/actions/runs/50483654720) and [latest original-head offline 50483712381](https://github.com/HKcode22/ReplitTranvr/actions/runs/50483712381) and [CI metadata trace 50483712359](https://github.com/HKcode22/ReplitTranvr/actions/runs/50483712359) passed; none is passed off as real source performance.

## Verified true 12-model SHA-scientific admission — Dec 19, now with exact CI and original model limitations
**[Real archived 12-model science CI 50484447159 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50484447159)**. What: audit six original January-only and six new 2023-season fitted CatBoost models against actual fixed 120k May/June source sample. How: SHA256 file hashing 12 CBMs, compare source SHA manifests, Feb-only offsets and every six-head known-label/paired service-day Brier/calendar-month error, and the fixed 5/10/20 daily reviewer captures. Why: distinguish a genuine research gain from *false model admission* after changing the training months. Measured: six/6 later-date seasonal Brier improved vs original, but **material risk Brier .098238 is still worse than simple constant .096651**, 10% daily review misses **10,775** actual material disruptions. Technical science evidence **VALID**, customer model **RELEASE REFUSED**, protected April SEALED and no actual T-minus issue time. [Full source result, exact source training SHA and safeguards](../reports/BTS_2023_SEASONAL_TWELVE_MODEL_ADMISSION.md), [actual JSON source artifact](https://github.com/HKcode22/ReplitTranvr/actions/runs/50484447159/artifacts/17308227754). [Offline 50484447130](https://github.com/HKcode22/ReplitTranvr/actions/runs/50484447130) and [source-run metadata verifier 50484447145](https://github.com/HKcode22/ReplitTranvr/actions/runs/50484447145) passed on same SHA `6b0b84add22d2d5c79589151bed166f17d2f15d5`.

The [initial offline 50484372419 — FAILED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50484372419) and [initial archive 50484372448 — FAILED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50484372448) refused an otherwise valid 2k-row **synthetic fixture** because a generic audit function improperly expected real 120k rows. Corrected to require bounded positive test population (≥1000) in the *pure* function while retaining the **real exact 120k count** in actual GitHub science CI. These failures are documented, never relabeled success.

## Actual conditional risk coherence / deterministic material composition of SIX genuine trained CatBoost models (Dec 19)
[Source-backed official BTS and frozen six-model CI **50485955787 — PASSED**](https://github.com/HKcode22/ReplitTranvr/actions/runs/50485955787), scientific commit `56a72b32e3f3b639a83bb4bee04669e1c51333d1`. **What:** measure raw risk nesting of six genuinely fitted model heads and compare direct material vs deterministic P(cancel)+(1−P(cancel))×conditional P(operated≥60) using cumulative-min severity projection. **How:** reproduce same SHA-bound 120k MayJune 2024 flight identities and frozen six binary CBM files + February offsets; audit cancellation+operated target labels; 61 day confidence, Brier/log loss/AUC/AP/ECE and 5/10/20 queues. **Actual:** 2,366 raw severity violations (1.97%), direct Brier .098238, composed **.096462**, Jan constant .096651 (composed barely better Brier, but **worse log loss and calibration** than constant). AUC .600→.631, AP .156→.172, 10% review captures 2,220→2,672 but still misses 10,323/12,995 material events. Direct/composed Brier delta 95% day-block interval [−.002134,−.001459] on **research-exposed**, not truly independent MayJune. April sealed; no model promotion. [Complete human source-backed model card](../reports/BTS_2024_SEASONAL_PROBABILITY_COHERENCE.md), [machine JSON](https://github.com/HKcode22/ReplitTranvr/actions/runs/50485955787/artifacts/17309500001).

**CI failure history for new chronological checkpoint folder:** [50485724222 FAILED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50485724222) initial manually authored heading mismatch; [50485839193 FAILED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50485839193) overly escaped Markdown newline regression; [50485955738 FAILED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50485955738) same stale test; [50486056121 FAILED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50486056121) GitHub checkout default depth=1 prevented parent SHA read. Each failure preserved and fixed in subsequent commits; **[exact-head 50486140391 PASSED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50486140391)** once `fetch-depth: 2` enabled. These failures are **not** six-head research-quality failures. Progress now goes in [individual time-stamped Markdown files](../checkpoints/README.md), not appended into the legacy long ledger.

## Six actual multi-season CatBoost fitted research CBMs can now be inspected end-to-end (Dec 19)
**[50486512593 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50486512593)** at actual code SHA `6f4b2f02a6a790119ce25c5d9a4ff727f3d60469`: **What:** add genuine operational research-only **offline** scoring of all six actual 2023-season+Jan2024 CatBoost model binaries. **How:** retrieve authentic archived weights from 50482298739, strict all-six SHA, pinned original February intercepts and nine only schedule features, reject Apr protected/current dates/PNR/post-outcome fields, return six frozen fitted probabilities and monotone operated delay + composed material. **Why:** previously training benchmarks existed but a reusable model-weight research scoring path for newer weights was not available. Real fictional March2024 example direct material .068191, coherent composition .066163, cancellation .014698; **not real current flight predictions**. [Research source and six actual score table](../reports/BTS_2024_SEASONAL_RESEARCH_SCORING.md), [archived JSON](https://github.com/HKcode22/ReplitTranvr/actions/runs/50486512593/artifacts/17309121961). **[50486512561 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50486512561)** companion offline refusal, exact-head checkpoint/gov tests. No production model was altered.


## Dec 19 — new official schedule-first six-head + operated quantile research (honest negative result)

**[Real official BTS 50489924170 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50489924170)** trained at `55d72c550a4b8899f5ce5795ebafd08cbeb3113b`, model SHA `a5dccab1336799d64dbdf26413835a8b93dc69c428fca33ce59171fa56ed215e`, report SHA `f926012bc358a5bb687f6045d6f9d16990db1613e42ebc6f99f57d1add44e672`; [actual scientific model+report archive 17309928804](https://github.com/HKcode22/ReplitTranvr/actions/runs/50489924170/artifacts/17309928804). 2,240,444 source rows, 120,000 schedule-first sampled, January fit, February intercept calibration, March dev, April 31,001 cohort rows **SEALED**. Exactly **2/6 binary heads beat simple train-only constant Brier**; material learned Brier **.074250 versus .073544 constant (worse)** and fixed 10% day-review captured only **258/2,492 (10.35%)**, **2,949 false reviews**. Training-only empirical q10/median/q90 reference improved tiny in-sample-era March pinball versus frozen global but is NOT a T-minus quantile regressor. **No customer model promotion.** [Full source-backed numeric report](../reports/BTS_2024_FAMILY_DEC19_SCHEDULE_QUANTILES.md). Companion [offline 50489924139 — SUCCESS 141/141](https://github.com/HKcode22/ReplitTranvr/actions/runs/50489924139).

**CI repair evidence:** [offline 50490344610 — FAILED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50490344610) after the new four-file bundle-scorer protocol changed, because existing `tests/family-scoring.test.mjs` still supplied the obsolete three-input mock. This new commit updates those legacy tests to a legitimate four-artifact mock, retains fail-closed original source/report SHA and six-head checks, and updates the real source workflow to provide the report. Do not mark this repair verified until exact-head CI succeeds.


## Exact prospective limitations quantified by actual historical train-support abstention — Dec 19

**[Official source-backed CI 50490781278 PASSED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50490781278)** at `6aec2fa3b5c91bef0b28d5a3e1969be22a14e913`, with 2,240,444 official 2024 BTS source rows / 120k schedule-first sample, model SHA unchanged at `a5dccab1336799d64dbdf26413835a8b93dc69c428fca33ce59171fa56ed215e`. Its [actual model and new report artifact 17311056743](https://github.com/HKcode22/ReplitTranvr/actions/runs/50490781278/artifacts/17311056743) has report SHA `842588146cceabacb34355a06e01f27b9ad563710aaa6201744176d0095127e8`. Only **14,877/31,917 (46.61%)** March scheduled flights meet all six heads' training-support thresholds, and **17,040 (53.39%) abstain**, before evaluating any authentic live-as-of receipts. On the **15,338** material-label-supported development flights, material learned Brier **.080197 remains worse than same-row January prevalence Brier .078702**. This establishes **research model support selection and poor conditional quality**, not deployment or an accurate passenger warning; April outcome SEALED. [Read full first and second source-backed matched model cards](../reports/BTS_2024_FAMILY_DEC19_SCHEDULE_QUANTILES.md). Paired same-head offline [50490781323 PASSED 148/148](https://github.com/HKcode22/ReplitTranvr/actions/runs/50490781323).

**Related customer-workflow privacy CI:** [50491094440 PASSED 150/150](https://github.com/HKcode22/ReplitTranvr/actions/runs/50491094440) and [50491094438 synthetic booking PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50491094438), with file mode/symlink, private-field injection and two-leg synthetic import checks. No real TravelPlex integration or authorization implied.


## Real fitted conditional operated-delay quantile regression — exact historical pinball (Dec 19)

**[Real BTS 50491964171 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50491964171)** at SHA `03b9a17edabbdb67815341d664b550c908aaa8a6`, model SHA256 `c8046a41e74165ceb5c3d0337907a9a56827f836af815399f4621b98e16e8730`, report SHA256 `da53d4497de46fc2f9c1b171071738cf9615ba0400f3baad0eaac21153f18c63`, [genuine fitted model/research report archive 17311133883](https://github.com/HKcode22/ReplitTranvr/actions/runs/50491964171/artifacts/17311133883). Unlike an empirical reference, this fits three genuine train-only pinball-SGD quantile regressions q10/q50/q90 on 28,332 Jan operated flights, scores 31,647 March operated observations, April SEALED. March paired pinball: model **2.245780 / 9.108765 / 10.042552**, frozen train-only empirical baseline **2.249771 / 9.084210 / 10.361481**. **Median is worse**, q10 improvement tiny, q90 better; 42 raw crossing cases sorted, realized cumulative coverage **7.71% / 45.60% / 88.51%**, not ideal 10/50/90. **NO T-minus source, no prospective calibration or customer release.** [Full actual source-backed numeric card](../reports/BTS_2024_OPERATED_QUANTILE_REGRESSION.md). [Corrected offline 50491964185 — PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50491964185). Preserve earlier failed source preflights [50491775562](https://github.com/HKcode22/ReplitTranvr/actions/runs/50491775562), [50491873395](https://github.com/HKcode22/ReplitTranvr/actions/runs/50491873395) and offline [50491775675](https://github.com/HKcode22/ReplitTranvr/actions/runs/50491775675), [50491873421](https://github.com/HKcode22/ReplitTranvr/actions/runs/50491873421) as corrected test/evaluation-contract bugs, not source performance measurements. Deterministic identity-order research score [offline 50492146626 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50492146626); re-source [50492146658](https://github.com/HKcode22/ReplitTranvr/actions/runs/50492146658) still running at this report author time.


## Latest fitted quantile artifact, order-invariant source scoring exact-head CI closed

**[Official-source rerun 50492146658 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50492146658)** at exact code `ea95b8c213c52dd470ddd818d019ff2e1efcaa85` closed the prior quantile training input-order invariant and **four-file SHA-verified, research-only** fitted scorer. **Latest** source-model SHA `ed2a7061976a7aa15ae3f4dd659eb25a76813de676fd0b742c2ac6e09879cbbf`; report SHA `3fbbc65defd4b5bcc6f45720594356fbb46803314090881847590873942443e0`; [actual 30-day model/report artifact 17310974827](https://github.com/HKcode22/ReplitTranvr/actions/runs/50492146658/artifacts/17310974827). Jan operated train **28,332**, Mar operated dev **31,647**, q10/median/q90 pinball **2.2457800404 / 9.1087653764 / 10.0425519544** vs unchanged Jan empirical **2.2497709104 / 9.0842101937 / 10.3614813410**; 42 raw crossed quantiles. New SHA reflects stable schedule+flight-identity sorting for deterministic SGD, **not a newly improved model**; paired descriptive losses differ from previous run by less than 0.000000003. [156/156 offline research scorer CI 50492146626 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50492146626). Latest evidence/doc exact-head [50492476323 offline PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50492476323) and [50492476291 metadata PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50492476291). **Automatic model promotion refused.** [Durable quantile source card](../reports/BTS_2024_OPERATED_QUANTILE_REGRESSION.md).


## Support-constrained advisor capacity and independent registered Sunday smoke (2026-12-20 UTC)

**[REAL official BTS 50562874674 PASSED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50562874674)** on source commit `34bff745da823910f88188cbabd9a356ddf75e8a`, 2,240,444 raw official Jan–Apr 2024 rows / 120,000 schedule-first / 31,917 March and April SEALED. Model SHA **unchanged** `ed2a7061976a7aa15ae3f4dd659eb25a76813de676fd0b742c2ac6e09879cbbf`; newly audited report SHA `374c5169f548987ee70cf10ebc4dfc4d85ae1d32271bba236d7feda01b64ff64`; both independently verified from [actual four-file artifact 17339514754](https://github.com/HKcode22/ReplitTranvr/actions/runs/50562874674/artifacts/17339514754), temporary 30-day retention. Training-support policy can score only **14,877/31,917 (46.61%)** original March schedules and abstains on **1,215/2,492 known material events (48.76%)**. Matching 10%-of-ALL-schedules/day review selects 3,207 supported flights, captures **343/2,492** material events vs January-only smoothed carrier-route rate **245/2,492**, produces **2,864 false reviews** and misses 2,149; original learned material Brier still worse than naive constant, so NO GO. [Full measured support-constrained reviewer decision card](../reports/BTS_2024_SUPPORT_CONSTRAINED_REVIEW.md). Paired [offline CI 50562874617 SUCCESS 159/159](https://github.com/HKcode22/ReplitTranvr/actions/runs/50562874617).

Separate Sunday **[real registered historical model + synthetic booking HTTP preview 50563132660 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50563132660)** on exact code `53882f805107cee199424acd2c465743aca09a4e`, with `PILOT_SUNDAY_SELFTEST_PASS`, `SUNDAY_PROOF_PASS_IN_LOCAL_NODE_SERVER`, `REGISTERED_MODEL_PUBLIC_PREVIEW_PASS`, `REGISTERED_MODEL_ALTERNATE_8800_PASS`, true SIGTERM and free-port verification. [Offline 50563132641 SUCCESS 162/162](https://github.com/HKcode22/ReplitTranvr/actions/runs/50563132641) includes signal refusal test. These are **GitHub test runner outcomes**, not owner Replit Run-button selection, customer PII/inbox integration, licensed live status or future predictive scientific acceptance.


## Previously completed frozen weather+historical-risk blend readback — December 20 UTC

[Source-backed 50577310250 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50577310250), exact SHA `ac2bef098770330c2bfe5318208b78c6d6771a00`, job `156062472616`, [report artifact 17346287533](https://github.com/HKcode22/ReplitTranvr/actions/runs/50577310250/artifacts/17346287533). Verified official-source historical research, 24,265 earlier Jan–Feb 2026 calibration rows selected 0.5 blend weight on a fixed grid. Same 38,725 Apr–Jun known-outcome development rows / 4,005 material events: Brier weather .089204, combined .089017, selected blend .088878; blended-minus-weather paired-date interval [−.000884,+.000131] crosses zero. 10% daily review captures weather 796, combined 826, blend 820; point calibration advantage does not dominate ranking. Scientific and source-clock NO PROMOTION. [Detailed source-bound frozen-blend report](../reports/BTS_2026_FROZEN_WEATHER_HISTORY_BLEND.md).


## Actual six-head Feb-frozen shrinkage original BTS execution — 2026-12-20 UTC

[Real Jan–Apr 2024 bounded BTS 50578842727 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50578842727), job 156067223539, triggering code `48748332edaab9b9ab2030a83ab022649543ec11`; [artifact 17346847525](https://github.com/HKcode22/ReplitTranvr/actions/runs/50578842727/artifacts/17346847525), 2,240,444 source rows/120,000 schedule-first, April 31,001 SEALED. Downloaded original report/model JSON and recomputed SHA256 **report 91d31ae137dbafcbbaae8d8dc782daa59048973f3bbf8750e7fb20ab43d5bf40 / model ed2a7061976a7aa15ae3f4dd659eb25a76813de676fd0b742c2ac6e09879cbbf**, matching the original CI manifest. Five of six same-head development frozen-alpha Briers beat their Jan constants; material 0.072876752 vs constant 0.073544476, old 0.074249902. Operated >=60 Brier 0.065459367 is **worse** than constant 0.065459129: candidate all-six gate FAIL (5/6), while unchanged original model admission remains 2/6; no customer promotion. [Full source card, all target metrics and limitations](../reports/BTS_2024_FROZEN_CALIBRATION_SHRINKAGE.md). The later changed-March/April integration regression passed [offline 50579159396](https://github.com/HKcode22/ReplitTranvr/actions/runs/50579159396), separate code head `1bf7b0516887ee9d41f3ea320eea27bc99df6a71`.


## Exact source-backed 31-day paired uncertainty — December 20, 2026 UTC

[CI 50579561292 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50579561292), job 156069454589, source SHA `2b4b16a7d22648b3f993d6bab53c0c2132f99dce`, [artifact 17346548398](https://github.com/HKcode22/ReplitTranvr/actions/runs/50579561292/artifacts/17346548398). Downloaded original 4-file ZIP and verified model SHA `ed2a7061976a7aa15ae3f4dd659eb25a76813de676fd0b742c2ac6e09879cbbf` **same** as prior 50578842727; report SHA `57fce6b2e96c2d7174a90dbb2b4335f44140c9a61d0a192b1293e530249f2dd6` matches new summary. Six head paired 31-service-date, 320-replicate intervals calculated on identical original+candidate March labels. **Direct material** shrinkage minus original Brier -0.001373 [−0.001769,−0.000968] excludes zero, but **shrinkage minus Jan-only constant -0.000668 [−0.001762,+0.000442] includes zero**; customer-ready and independent prospective status remain false. [Full 6-head actual intervals](../reports/BTS_2024_FROZEN_CALIBRATION_SHRINKAGE.md). Failure/repair lineage: [50579411525 test 6e-17 fail](https://github.com/HKcode22/ReplitTranvr/actions/runs/50579411525), [50579478638 checkpoint contract fail](https://github.com/HKcode22/ReplitTranvr/actions/runs/50579478638), [50579411676 preflight source fail](https://github.com/HKcode22/ReplitTranvr/actions/runs/50579411676), repaired by [50579561322 exact code-head offline PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50579561322) and successful source 50579561292. Neither failure warrants lowering acceptance thresholds.


## Real future-source dependency advanced without BTS clock fabrication — 2026-12-20 UTC

- [50580784474 source/prospective research PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50580784474), job 156073255867, triggering code `2be64abb5c488c7297d9d41de0aa68ee2dd903d8`; [actual original artifact 17347766141](https://github.com/HKcode22/ReplitTranvr/actions/runs/50580784474/artifacts/17347766141), two TAF originals + two METAR originals, all four individual clock candidates, body SHA256 checks from the downloaded zip plus original Python fsynced readback. Source endpoints were HTTP bounded two airports, no paid provider.
- [50580784466 offline Node/governance PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50580784466), same source SHA. Source CI's separate simulated ZZ9999 flight six hours forward at KSTL produced one whole-TAF and one recent-METAR time candidate, but `qualifiedModelFeatureCount=0`, `customerReady=false`, no actual schedule/flight identity, source-rights certificate or future outcomes. Never cite it as T−6 model accuracy.
- [Detailed primary evidence including source UTC times](../reports/NOAA_2026_12_20_REAL_PROSPECTIVE_SOURCE.md). Earlier 50580474439 first METAR-only attempt, 50580474457 checkpoint-index failure, 50580606794 incorrect epoch fixture failure and 50580675865 abbreviated checkpoint footer failure were repaired; final 50580784474 and 50580784466 succeeded.


## New target-specific earlier-calendar calibration research
The existing immutable two-million-model early calibration program [50585039261](https://github.com/HKcode22/ReplitTranvr/actions/runs/50585039261) **passed** on source-backed original CatBoost. Its Jan–February-fit/March-selected slope gave material Brier `.07876950` versus raw `.07891737` but worsened cancellation `.01139947` raw → `.01157631`, on exposed Apr–Jun 2026. To avoid recycling one harmful policy, `compare_expanded_priority.py` now applies the same fixed original `choose_early_calibration` rule (RAW vs JANFEB_INTERCEPT vs JANFEB_SLOPE, March margin `.00005`) **separately** for cancellation and material for every original/expanded/bank/network/holiday model. All ten selections are frozen using January–March data *before the April–June labels are passed to metrics*. The workflow records later raw-vs-selected Brier, date-block intervals, ranking-invariant model identity and all adverse outcomes, without picking a live model from exposed evaluation. New exact-source results are pending and do not establish a new pristine holdout or approved production probabilities.


## 2026-12-19 Pacific — fast research scoring and five-arm scorecard CI verification
All of the following GitHub Actions jobs are source-free synthetic/contract checks, not proof of source-trained 38-feature accuracy: [50588635247](https://github.com/HKcode22/ReplitTranvr/actions/runs/50588635247) PASS for independent CatBoost scoring and two SHA-256 immutable research artifact checks; [50589303644](https://github.com/HKcode22/ReplitTranvr/actions/runs/50589303644) PASS for the new cancellation+direct material pair score, including abstention when P(material)<P(cancel) or route unsupported; [50589493014](https://github.com/HKcode22/ReplitTranvr/actions/runs/50589493014) PASS for the five-arm, both-target owner-readable retrospective diagnostic and mismatch/leakage refusal tests. [50589493032](https://github.com/HKcode22/ReplitTranvr/actions/runs/50589493032) full offline regression PASS. **Do not mark authentic 25-month bundle parity, early issued-at T−6 features, true prospective calibration or customer-readiness accepted** until corresponding real original source and shadow evaluation exist. The daily review comparison on Apr–Jun is development-exposed, not fresh proof.


## Dec 19 Pacific — new independent 2-hour horizon and partner model handoff evidence
[50590023529](https://github.com/HKcode22/ReplitTranvr/actions/runs/50590023529) verified the existing genuine NOAA original-body receipt workflow after adding a **fourth T−2h/120-minute horizon** to the fictional station grid (8 synthetic probes, zero real flight predictions); [50590392015](https://github.com/HKcode22/ReplitTranvr/actions/runs/50590392015) passed the corrected full pilot Node/governance suite for strict T24/T6/T2/T90 ±15m candidate clocks, deduplicated manual schedule overlap, per-horizon NOAA time validity and two separate prediction research scores. [50590509888](https://github.com/HKcode22/ReplitTranvr/actions/runs/50590509888) passed the exact-head full Node regression with T6-vs-T2 source-time/label-leakage refusal and provider-unverified descriptive Brier/AUC/AP/review-budget metrics. [50590509516](https://github.com/HKcode22/ReplitTranvr/actions/runs/50590509516) passed the new independent Python partner model prediction handoff contract. [50590509540](https://github.com/HKcode22/ReplitTranvr/actions/runs/50590509540) passed the older registered demo preview smoke; it does **not** prove the new T2 CatBoost model was integrated. All are **software-scoped evidence**, not trained on source-issued airline T2 status snapshots or prospective flight outcomes. Murtada's previously unpublished Replit model was not accessible in the connected account; cannot claim it was evaluated or merged. Historical BTS final reported schedules remain monthly and lack independent original issue clocks. New prospective 2-hour metric, paid/provider/data-rights and customer trial acceptance all remain OPEN despite code tests passing.

## Base offline CI before sampled identity guard
[50594708579](https://github.com/HKcode22/ReplitTranvr/actions/runs/50594708579) completed successfully on pilot at `88c51a94b5b12a4fc27a035bc9cc7ebb11d90ca9`; the offline job and checkpoint/TIERS step passed. This is prior base evidence, not verification of subsequent code or a model-performance result.

## 2026-12-20 — sampled identity guard exact-head CI

On pilot commit d5349a047d1ab6dfcfd75cb7a6792f24f10002e3, [offline tests 50596339778](https://github.com/HKcode22/ReplitTranvr/actions/runs/50596339778) and [ML evidence trace 50596339729](https://github.com/HKcode22/ReplitTranvr/actions/runs/50596339729) completed successfully. These verify test and evidence jobs, not customer performance. [Bounded three-family training 50596339736](https://github.com/HKcode22/ReplitTranvr/actions/runs/50596339736) was in progress when recorded; do not infer its outcome. Neither verifies the later duplicate-source guard.

## 2026-12-20 portable artifact publication exact-head CI

At `5c5ed2e407f160b2e456fcb4ccef239b5eee9ec4`, these workflows completed successfully: [registered preview smoke](https://github.com/HKcode22/ReplitTranvr/actions/runs/50596766286), [immutable evidence trace](https://github.com/HKcode22/ReplitTranvr/actions/runs/50596766326), [offline tests](https://github.com/HKcode22/ReplitTranvr/actions/runs/50596766295), [bounded BTS three-family workflow](https://github.com/HKcode22/ReplitTranvr/actions/runs/50596766291). Workflow success is not prospective validation, model promotion, or verification of later UI changes. Protected holdout remains sealed; no new metrics are claimed here.

At `dcc655c5812ee9d716aebb7b231c67c79a4049e3`, these workflows completed successfully: [Pilot offline tests passed](https://github.com/HKcode22/ReplitTranvr/actions/runs/50597130910), [Registered model public preview smoke passed](https://github.com/HKcode22/ReplitTranvr/actions/runs/50597130907), [Immutable evidence trace passed](https://github.com/HKcode22/ReplitTranvr/actions/runs/50597130904). These do not validate later code or prospective performance.

At `2426acc06d885727d6fb5c498e5859cae2f3145b`, [offline tests passed](https://github.com/HKcode22/ReplitTranvr/actions/runs/50597623339); [evidence trace failed](https://github.com/HKcode22/ReplitTranvr/actions/runs/50597623345) on a prior SHA transcription mismatch. This change corrects the pinned values against Git and the GitHub API; exact-head corrected CI remains pending.


## December 20 Pacific — exact-head bounded BTS verification and calibration replay
At `a0c0f7a505d4973eede78af72ee5e0e15e72f13a`, [Offline software regression passed](https://github.com/HKcode22/ReplitTranvr/actions/runs/50597911459); [Corrected immutable evidence trace passed](https://github.com/HKcode22/ReplitTranvr/actions/runs/50597911493); [Official bounded six-head BTS and quantile training passed](https://github.com/HKcode22/ReplitTranvr/actions/runs/50597911499). The source run evaluated 31,917 March schedules: material shrinkage Brier .0728767522 versus .0735444762 constant; paired date interval versus constant crosses zero. The support-constrained model captured 343/2,492 material events at 10% daily reviews; 17,040 schedules abstained. No new ranking advantage from positive affine shrinkage. The subsequent offline scorer replay is separate, preserves the original scores, and has not yet passed exact-head CI. No protected labels or live promotion.


## Frozen calibration replay exact-head verification
At `118ee5bad35237ceaf55bbc1a339f8066eabddbe`, [Frozen calibration replay offline tests passed](https://github.com/HKcode22/ReplitTranvr/actions/runs/50628197690); [Immutable ML evidence trace passed](https://github.com/HKcode22/ReplitTranvr/actions/runs/50628197683). No real supported schedule inference readback or customer model promotion is claimed.


## December 20 evidence — multi-horizon and material policy implementation
At `310d6637b00a5215e8dfb7742173c66628bfbec4`: [real bounded model training 50630594286](https://github.com/HKcode22/ReplitTranvr/actions/runs/50630594286) SUCCESS; [offline 50630594237](https://github.com/HKcode22/ReplitTranvr/actions/runs/50630594237) SUCCESS; [governance evidence 50630594336](https://github.com/HKcode22/ReplitTranvr/actions/runs/50630594336) SUCCESS. Multi-horizon archived weather training 50630594260 was still in progress at evidence capture. No independent future validation or customer promotion.


## December 20 historical TAF source preflight failure and repair
At `cb6d88e72a154c9d8e66d583bc655e42813c9108`: [source run 50632162805](https://github.com/HKcode22/ReplitTranvr/actions/runs/50632162805) FAILURE and [offline regression 50632162689](https://github.com/HKcode22/ReplitTranvr/actions/runs/50632162689) FAILURE, both caused by a newly introduced UTC regex omitting the day component in YYYY-MM-DD; no source acquisition was run. [Evidence 50632162701](https://github.com/HKcode22/ReplitTranvr/actions/runs/50632162701) SUCCESS. Fixed the input validation in the next commit; corrected exact-head CI pending. This was an engineering test failure, not a failed model accuracy experiment.


## Historical forecast/4-horizon original-source readback
[Actual IEM original TAF 50632309965](https://github.com/HKcode22/ReplitTranvr/actions/runs/50632309965) SUCCESS, SHA d904df4c165a383a1a7820c62179222f62dc80780641a884fefd4de5d08f2b44, 373 raw processed segments, 63 product IDs, 3 stations, no original receipt. [Repaired offline 50632310037](https://github.com/HKcode22/ReplitTranvr/actions/runs/50632310037) SUCCESS, [evidence 50632309963](https://github.com/HKcode22/ReplitTranvr/actions/runs/50632309963) SUCCESS. [Four-horizon original-source weather model 50630594260](https://github.com/HKcode22/ReplitTranvr/actions/runs/50630594260) SUCCESS, actual 38,725 Apr–Jun 2026 development flights / 4,005 material: Brier T24 0.089442749, T6 0.090153765, T2 0.086393722, T90 0.086186177. T2/T90 improvement descriptive, weather observations are archived buffered proxies, no actual as-of flight receipts or commercial readiness.


## IEM TAF candidate compiler refusal and corrected preflight
[Source run 50632604602](https://github.com/HKcode22/ReplitTranvr/actions/runs/50632604602) FAILED at Python import with an incomplete multiline `if` before any data fetch; [offline 50632604563](https://github.com/HKcode22/ReplitTranvr/actions/runs/50632604563) SUCCESS; [evidence 50632604564](https://github.com/HKcode22/ReplitTranvr/actions/runs/50632604564) SUCCESS on `70eb369d7dade93e99f74bcd49569f7647deef98`. Corrected Python syntax and prioritized active temporary/probability overlays over unnamed-end prevailing segments; source rerun pending.


## December 20 actual-source horizon and modern training evidence
[Archived IEM TAF 50632752198](https://github.com/HKcode22/ReplitTranvr/actions/runs/50632752198) SUCCESS at `9cf0df77e26d127981428e1bc753470e3c7c2743`: nine fictitious departure scenarios per horizon, conservative valid issuance coverage T24 1/9, T6 6/9, T2 8/9, T90 8/9. Other statuses explicitly abstain; archived issue time not actual receipt. [Offline 50632752221](https://github.com/HKcode22/ReplitTranvr/actions/runs/50632752221) SUCCESS and [evidence 50632752187](https://github.com/HKcode22/ReplitTranvr/actions/runs/50632752187) SUCCESS. [Matched CatBoost/LightGBM/XGBoost workflow 50632420056](https://github.com/HKcode22/ReplitTranvr/actions/runs/50632420056) FAILED on `8d13a75b3d5bd4dde1f21f047fcb305e7489660b` before fit due too-strict hashed identity assumption versus original valid six-part public flight schedule key; exact source schema repair added, rerun pending. No source-backed new algorithm winner or customer readiness.


## Actual public BTS 853-schedule original TAF source join — provenance and left-truncation repair
[Actual original BTS×IEM source CI 50633277019](https://github.com/HKcode22/ReplitTranvr/actions/runs/50633277019) **SUCCESS**, code `75a49d0b8ed7af375ea8da9581ba0d27b844c5be`, [aggregate source artifact 17369330851](https://github.com/HKcode22/ReplitTranvr/actions/runs/50633277019/artifacts/17369330851). Public original April 2026 BTS SHA `71b1ac148bb7a344161b5eeb846aa662fae8d986b37025f8d8d92383b8c13ee7`, **853** sampled Apr 1–2 published schedules, STL **76**, ORD **427**, ATL **350**. Same scheduled cohort in all horizon denominators. Initial strict archived TAF issue/validity candidate (NOT airline receipt) T24 **74/853**, T6 **614/853**, T2 **667/853**, T90 **663/853**; unresolved temporary/probability overlay, ambiguous terminal interval and no pre-cutoff product were not imputed as available forecasts. **Important discovered bias:** first archive query began April 1 00Z; this lacks the preceding issued products necessary for full T24 availability, so the observed T24 low fraction cannot be construed as true historical T24 forecast coverage. Expanded preceding-day archival window to start March 30; corrected real source CI pending. No labels, customer model fit, flight-number artifact or original commercial rights. [Exact-head offline 50633276861](https://github.com/HKcode22/ReplitTranvr/actions/runs/50633276861) PASS; [evidence 50633276948](https://github.com/HKcode22/ReplitTranvr/actions/runs/50633276948) PASS. The modern three-algorithm CPU matched training 50633276911 was still running at this evidence point.


## Actual source-backed LightGBM fit-time and saved weight verification — COMPLETE

**A real GitHub training run has now finished**, not merely a test script. [CI #50698966940](https://github.com/HKcode22/ReplitTranvr/actions/runs/50698966940), exact code `ace6e2da17a420f7db716c7daabd2868feb5ddeb`, [job 156443180661](https://github.com/HKcode22/ReplitTranvr/actions/runs/50698966940/job/156443180661), **SUCCESS**. It downloaded the authentic official Jan–Apr **2024 BTS**, normalized and source-hashed it, fitted Jan training/Feb calibration/Mar exposed development, left the protected April outcomes sealed, and actually fitted 240-estimator LightGBM alongside CatBoost/XGBoost for **29,428 cancellation-eligible** and **29,427 material-60-eligible** January rows. Source-development `development.jsonl` SHA-256: `8e4e55613c105a62bf0c839daa9776f957f663ce10799a7da201a7331148b137`; all cleaned fit/calibration/development rows **88,999**.

| Actual LightGBM fitting head | Actual `clf.fit` monotonic seconds | Jan fit rows | Saved real model SHA-256 | March Feb-calibrated Brier |
| --- | ---: | ---: | --- | ---: |
| Cancellation | **0.194719928 s** | **29,428** | `5a1cf25dbdbf982bda911609e960a80a492c9ca3b98137a6be0ffef5298d0e43` | **0.0085487857814** |
| Material = cancelled OR departed ≥60m | **0.197912512 s** | **29,427** | `bbca19f3b534d69a49ebc9de48759999d6f1f650d980aa9a6479f65114325f7a` | **0.0730512497144** |

[Actual source-fitted LightGBM training logs](https://github.com/HKcode22/ReplitTranvr/actions/runs/50698966940) contain `REAL_ORIGINAL_BTS_LIGHTGBM_TRAINING_PROOF`, `ACTUAL_LIGHTGBM_FIT_SECONDS_AND_SHA`, the verified full report `report.json` with the exact code and source SHAs, and `REAL_ORIGINAL_BTS_MODEL_TRAINING_TIMING_VERIFIED 14.48953919` seconds for the post-source-cleaning comparison/validation/fitting study. **0.19 seconds measures each small 29k-row LightGBM fit only**, not reading four BTS archives, installing packages or training 7m flights. The 14.49-second figure is the Python study wall-clock including validation+all algorithm fits, not total Actions CI duration. [Timing + real LightGBM weights artifact 17395113471](https://github.com/HKcode22/ReplitTranvr/actions/runs/50698966940/artifacts/17395113471), [full all-three-model artifacts 17395796731](https://github.com/HKcode22/ReplitTranvr/actions/runs/50698966940/artifacts/17395796731), retained 30 days. This is **real source-model training** but **NOT a reproduction** of the external combined **2026** nine-head FAA/NWS/tail LightGBM v2; that original fitting runtime is still unavailable in this repository.


## Critical actual model-input sensitivity and target coherence: source-free archived v2 replay

[Real nine-head LightGBM proof CI 50699719934](https://github.com/HKcode22/ReplitTranvr/actions/runs/50699719934) **SUCCESS**, exact SHA `4d03c304a82d3970d6f379d374f0c39cc1202d52`, [job 156445542659](https://github.com/HKcode22/ReplitTranvr/actions/runs/50699719934/job/156445542659), [artifact 17395209880](https://github.com/HKcode22/ReplitTranvr/actions/runs/50699719934/artifacts/17395209880). It checked nine genuine frozen 800-tree compressed LightGBM heads and scored each horizon's **40 actual saved historical parity inputs** across cancellation, material-60 and DOT heads. **Cancellation probability exceeded material or DOT in 0 of 40 saved rows per horizon**—good arithmetic on this small historical sample, NOT population calibration proof.

**More important:** masking retrospectively known **aircraft, assigned tail and previous-leg facts** in the frozen **T−2** material and cancellation models moved probabilities by mean absolute **0.8697** and **0.9981** respectively on the 40 saved rows; at **T−6**, mean absolute **0.9249** and **0.9968**; at **T−24**, exactly **0** by design, because no exact-tail inputs were included in that head. These differences are extremely large and potentially reflect unsupported missing-input distribution or the frozen JS model missing-value path, not a measured causal effect or loss of ROC/Brier accuracy. **No new model was fitted and no outcome labels were examined in this sensitivity replay.** A genuine as-of score cannot safely substitute postflight BTS tail for an independently issued pre-cutoff aircraft assignment. Accordingly, the separate research-only original source-clock LightGBM scoring helper now **abstains at T−2/T−6** when its supplied aircraft facts are unproven/late or it has no qualified aircraft facts; it does **not** silently emit an extreme score or declare missing status as on-time. [Actual gate](../scripts/research-score-combined-asof.mjs) and [negative tests](../tests/research-score-combined-asof.test.mjs) remain offline research-only; authentic original issuance, receipt and operating-tail rights still need independent evidence. **These findings prioritize true aircraft assignment availability and a correctly fitted missing-aircraft fallback as a P0 improvement**, beyond tuning static features or installing a GPU. 


## Actual original team LightGBM and combined source model CI link reconciliation

These are immutable exact SHA/run refs; see the detailed [model code and genuine fit evidence guide](../docs/LIGHTGBM_TRAINING_PROOF_AND_TEAM_DIRECTIONS.md) and [timestamped progress](../checkpoints/README.md). Failure runs retain failure, and source-free model parity/sensitivity are NOT claimed as source re-training or commercial proof.

- [Run 50698967012](https://github.com/HKcode22/ReplitTranvr/actions/runs/50698967012) — **SUCCESS**, exact SHA `ace6e2da17a420f7db716c7daabd2868feb5ddeb`, stage `peer_nine_lightgbm_saved_weights_sha_parity`: Nine genuine combined v2 800-tree compressed LightGBM heads verified with model SHA/feature count/40-row Python-Node saved parity, artifact 17395591314; NOT original 2026 source fitting duration..
- [Run 50698966805](https://github.com/HKcode22/ReplitTranvr/actions/runs/50698966805) — **FAILURE**, exact SHA `ace6e2da17a420f7db716c7daabd2868feb5ddeb`, stage `checkpoint_title_metadata_ci_failure`: Fast offline 294 Node tests passed but two older progress reports lacked required canonical headings; metadata repaired in next commit..
- [Run 50699268453](https://github.com/HKcode22/ReplitTranvr/actions/runs/50699268453) — **SUCCESS**, exact SHA `cd85356f28df2507c4e1d7d16eea03351ccd571b`, stage `checkpoint_metadata_repaired_offline`: Strict original immutable checkpoint heading and source SHA guard passed after document-only format repair..
- [Run 50699520711](https://github.com/HKcode22/ReplitTranvr/actions/runs/50699520711) — **SUCCESS**, exact SHA `c108141b7c8339adad7abe670e1fe3148182712c`, stage `combined_v2_asof_source_research_gate_offline`: Existing real combined v2 weights used in source-clock-gated synthetic proof, no live source/rights or paid collection..
- [Run 50699719277](https://github.com/HKcode22/ReplitTranvr/actions/runs/50699719277) — **SUCCESS**, exact SHA `4d03c304a82d3970d6f379d374f0c39cc1202d52`, stage `peer_combined_v2_coherence_offline`: Exact pilot offline regression passed with real archived LightGBM coherence/sensitivity on source-free original parity fixtures..


## Authentic FAA public original-source proof and actual teammate derived dataset — December 20 (PST)

**Now verified by a genuine public-source GitHub Actions execution, not a mock**: [source CI #50701834066](https://github.com/HKcode22/ReplitTranvr/actions/runs/50701834066) **SUCCESS** on the authorized `pilot` branch exact SHA `7da6b6d35440b0d18e001146e71fca8d2627d86e`, job `156452265689`, [downloadable original SHA/derived Parquet cross-check artifact #17396179524](https://github.com/HKcode22/ReplitTranvr/actions/runs/50701834066/artifacts/17396179524). Read-only anonymous one-day official FAA ATCSCC archive **2026-07-23**, three actual original advisories:

| FAA original advisory | Operational type | FAA original claimed UTC issue | SHA-256 of original HTML | Matching actual teammate derived rows on time+airport |
| --- | --- | --- | --- | ---: |
| 113 | Ground-delay program (SAN) | **22:02Z** | `069fcbab6ee377db7f2eeed1c8deba19c32d6dc5dc03a9421a10ee90bfdd1f89` | **1** |
| 114 | Ground-delay program (AUS) | **22:16Z** | `7447c24824e644541804522c71afb1d68c33cdd8d7b0665596a1a9e11f59e117` | **1** |
| 118 | FAA operations plan (DCC) | **23:31Z** | `1a8c4af2d8a003f15535ce544f05e5d1c482ef476d8201147ec6ab9807be7716` | **8** plan rows with that issue time (plan is network-wide; airport filter not applied) |

**We have now independently confirmed real informative aviation operational data in the codebase.** The teammate's two actually committed original-derived datasets were read from their **binary Parquet** files, not from documentation: **25,225 FAA events across 216 airports** and **59,555 plan-airport rows across 147 airports**, with source-claimed signature coverage **2024-12-28 through 2026-12-19**. Committed binary SHA-256: FAA events `d7ff05dd2db5ea8fdf52dcfd7fea53f0e585afe57d1027ce26f00644a0026d65`; FAA plans `3e942bcfc79a81d3d299e3be065dc977bd2affafdef9337d83ba992d9b9291f9`. All signature timestamp fields in these Parquets parsed, but **exact advisory-ID-to-derived-feature pairing was not cryptographically established**; time+airport matching supports provenance, not an independent replay of every feature matrix.

**Source-safety qualifications:** The original FAA messages were fetched now, **not historically received in July**. FAA original signature time is not a clocked original pilot receiver, and full archive day/provider rights/flight-leg matching for live use are NOT proven. No paid collection, new producer, model fitting or automatic customer scoring occurred in this audit. Real information is available for historical research, but this is not evidence of an operational qualified T−2/T−6/T−24 prediction. The original FAA **program start/end** sometimes can be missing; previous peer builder replaces missing periods with **assumed 3 hours**. A separate newly implemented [full 25k/59k-row derived Parquet data-quality audit](../scripts/audit_faa_dataset_quality.py) with [source workflow](../.github/workflows/pilot-faa-originals-audit.yml) will quantify missing program bounds, family and kind, duplicate signatures and unknown-source risk; **its next exact-head CI remains pending at authoring** and no numerical missingness is claimed until it runs.


## FAA non-BTS original-source readback — exact prior failed and successful CI links

This exact-SHA history preserves failed tests and independently observed historical FAA archive/peer derived Parquet records; no original passenger, live receiver or paid authorization is inferred.

- [Actual CI 50701601326](https://github.com/HKcode22/ReplitTranvr/actions/runs/50701601326) — **SUCCESS**, SHA `10b9009c3ef853e0555442fa3d859687b15fd70c`, `pilot_faa_source_archive_scope_first_offline_success`: Original one-day FAA HTML and peer source archive reproducibility test engineering passed offline, before FAA HTTP source was attempted
- [Actual CI 50701601402](https://github.com/HKcode22/ReplitTranvr/actions/runs/50701601402) — **FAILURE**, SHA `10b9009c3ef853e0555442fa3d859687b15fd70c`, `pilot_faa_source_archive_mock_body_failure`: New FAA original source runner stopped before HTTP on deliberately malformed short fake HTML source test; no source readback performed
- [Actual CI 50701708759](https://github.com/HKcode22/ReplitTranvr/actions/runs/50701708759) — **SUCCESS**, SHA `1c54959e0c21efa4d96c82733b2ccf281bd6c19e`, `pilot_faa_source_archive_denied_fixture_offline_success`: Pilot offline test/checkpoint passed after size guard expected refusal correction; this was not real FAA HTTP readback
- [Actual CI 50701708775](https://github.com/HKcode22/ReplitTranvr/actions/runs/50701708775) — **FAILURE**, SHA `1c54959e0c21efa4d96c82733b2ccf281bd6c19e`, `pilot_faa_source_archive_header_literal_prefetch_failure`: FAA original-source CI stopped before fetch because denied original header error message test expected reversed word order; actual strict refusal was correct
- [Actual CI 50701834149](https://github.com/HKcode22/ReplitTranvr/actions/runs/50701834149) — **SUCCESS**, SHA `7da6b6d35440b0d18e001146e71fca8d2627d86e`, `pilot_faa_real_original_source_full_offline_success`: Full pilot offline regression and canonical signed-free pilot governance passed at exact source audit head; no customer model promotion


## Full 25,225-event actual FAA operational-source quality measured — CI success, December 20 PST

[Source-backed archival QA CI #50702159138](https://github.com/HKcode22/ReplitTranvr/actions/runs/50702159138) **SUCCESS** at exact `abacf9d4fa16ba30fac69f9cec5a30277a4e78b4`, job 156453298616, [30-day full original SHA/quality artifact #17396871560](https://github.com/HKcode22/ReplitTranvr/actions/runs/50702159138/artifacts/17396871560). It downloaded **real archived FAA source originals again**, joined their UTC-claimed send signatures to actual teammate Parquets and read **all** 25,225 FAA event records and 59,555 plans, not a synthetic fixture.

| Full genuine teammate FAA Parquet result | Measured count |
| --- | ---: |
| Ground delay programs (GDP) | **9,205** |
| Ground stops (GS) | **9,089** |
| Airport arrival delay advisories (ARR) | **4,610** |
| Scheduling delay advisories (SCH) | **1,369** |
| Diversion advisories (DIV) | **948** |
| Airspace flow advisories (AFP) | **4** |
| Total FAA event rows | **25,225** |
| FAA operations plan-airport rows | **59,555** |
| Events missing original start or end program bound | **1,418 / 25,225 = 5.62%** |
| Repeated airport+advisory-family+kind+signature keys | **12** (investigate updates; not automatically erroneous duplicates) |

The 1,418 missing original program bounds are **not proof of a zero-delay/no-constraint condition**. The existing teammate `build_extra_live.py` historically substitutes missing FAA program start with signed issue time and missing end with a **three-hour heuristic**. A derived program status based on those invented intervals must be flagged `UNKNOWN_BOUNDS` (or excluded in a matched ablation) before treating it as an original FAA-verified operational signal; this is an identified engineering decision, not a new live implementation or measured model uplift. Original FAA issue time is still not our real-time provider receiver/durable time.

**New provenance subtlety:** Raw HTML SHA-256 for the **same three FAA advisory IDs and identical claimed send times** differed between original fetches [50701834066](https://github.com/HKcode22/ReplitTranvr/actions/runs/50701834066) and [50702159138](https://github.com/HKcode22/ReplitTranvr/actions/runs/50702159138). This could be webpage layout/form metadata or actual content revision. The body was not independently semantically diffed, so do **not** assume raw HTML byte hash proves unchanged/changed aviation message contents. The authentic derived Parquet binary SHA-256 remained unchanged between runs; original semantic advisory body canonicalization and version drift must be checked in future. Never reclassify a historical FAA archive retrieval as contemporaneous pilot receipt based solely on a signature or changing webpage hash. The two other exact-head jobs [offline #50702159105](https://github.com/HKcode22/ReplitTranvr/actions/runs/50702159105) and [immutable ML evidence #50702159399](https://github.com/HKcode22/ReplitTranvr/actions/runs/50702159399) **also passed**. This is verified source-data quality work, **not** a new LightGBM fit, prospective flight-grade or permission to sell airline operational predictions.


## Genuine public BTS × existing Mahid FAA operational × IEM original TAF multi-source research, December 20

- [GitHub Actions #50703876414](https://github.com/HKcode22/ReplitTranvr/actions/runs/50703876414) — **SUCCESS**, SHA `3bed3efec920e2a669da6b0d9109b3269398984b`: 853 actual official April 1–2 2026 BTS outcome-blind scheduled proxies (STL76, ORD427, ATL350), original teammate 25,225 FAA event /59,555 plan Parquets and authentic IEM-issued historical TAF archive matched on same flight clock at T24/T6/T2/T90. TAF strict candidates 88/614/667/663; FAA explicit source positive 0/38/73/75; original FAA program bounds unknown 0/85/85/97; 32/26/35 FAA positive source cases without strict TAF at 6h/2h/90min. [30-day aggregate artifact 17397701681](https://github.com/HKcode22/ReplitTranvr/actions/runs/50703876414/artifacts/17397701681). **Not model training, independent source receiver custody or live rights.**
- [GitHub Actions #50703876517](https://github.com/HKcode22/ReplitTranvr/actions/runs/50703876517) — **SUCCESS**, SHA `3bed3efec920e2a669da6b0d9109b3269398984b`: offline pilot tests incl. original FAA unknown-bound/future advisory rejection, privacy/proxy source SHA and canonical TIERS/checkpoint; not a flight-label model score.


## Safe original teammate source-workspace retention inventory (not original data access)

- [CI 50704248525](https://github.com/HKcode22/ReplitTranvr/actions/runs/50704248525) **SUCCESS**, exact SHA `28d9c3f49ec7f6d406c8b2126b9c78e0675eedf2`: Python source-free test of read-only original Mahid/Claude external `/home/user/work` training-workspace metadata listing, missing root != deleted, original `result.json.seconds` parsed only when present, bounded source SHA/size and no secret/PII/raw data. GitHub CI runner did **not** have the external 2026 training machine; owner must run on original workstation to determine actual retention. [Owner guide](../docs/OWNER_PEER_WORKSPACE_RECOVERY.md).
- [CI 50704248454](https://github.com/HKcode22/ReplitTranvr/actions/runs/50704248454) **SUCCESS**, exact SHA `28d9c3f49ec7f6d406c8b2126b9c78e0675eedf2`: pilot engineering offline Node regression, source/provenance docs, checkpoint/TIERS.
- [CI 50704248439](https://github.com/HKcode22/ReplitTranvr/actions/runs/50704248439) **SUCCESS**, exact SHA `28d9c3f49ec7f6d406c8b2126b9c78e0675eedf2`: immutable historical GitHub ML/source run evidence, SHA/conclusions checked online.

**New outcome-blind multi-source numeric FAA/TAF feature matrix CI** is *pending* at authoring; do not claim per-flight vectors created in an actual job until successful source run, and never upload private vector rows. Existing actual joint 853-flight source coverage [CI 50703876414](https://github.com/HKcode22/ReplitTranvr/actions/runs/50703876414) already passed but did **not** fit a new LightGBM.


## Actual four independent source-generated numeric feature matrices — CI success

[GitHub genuine source/feature-construction CI #50704504413](https://github.com/HKcode22/ReplitTranvr/actions/runs/50704504413) **SUCCESS**, exact `268460d4f2b025b14f8251cfeb9c255446a492b0`, job `156460825128`, [aggregate-only artifact #17398175430](https://github.com/HKcode22/ReplitTranvr/actions/runs/50704504413/artifacts/17398175430). The job **actually built 3,412 local ephemeral numerical source-feature rows** = **853 official BTS final-published scheduled flight proxies × 4 horizon issue-time proxies** (T−24/T−6/T−2/T−90). Each row contains genuinely derived *research proxy* inputs from the **original existing teammate FAA event/plan Parquets** and **historically issued original IEM TAF segments**. Source selection was cut off conservatively before forecast horizon using FAA original claimed signature and IEM original forecast issuance. The local matrices contain per-record nullable numeric FAA GS/GDP/ARR/SCH signed active, unknown original interval, cancelled/proposed status, FAA plan, and TAF wind/gust/visibility/ceiling; no source-absent advisory is treated as proof of normal aviation or a substituted 3h original FAA program. All four files existed **only locally on the GitHub runner**; **no per-flight vectors, flight identities, airline tail, label/outcome, PNR or traveler data were uploaded**. Artifact #17398175430 contains only total row counts, source original SHA, local vector SHA and feature present/absent aggregates; no newly trained model or calculated accuracy gain was claimed. The original research input was a BTS **final-published schedule**, not an independently authenticated airline issue-time version, and FAA/TAF archive original issue clock ≠ original receipt/durable timing or paid customer rights.

[Exact-head offline CI #50704504459](https://github.com/HKcode22/ReplitTranvr/actions/runs/50704504459) **SUCCESS** and [immutable pinned prior ML GitHub run/SHA proof CI #50704504421](https://github.com/HKcode22/ReplitTranvr/actions/runs/50704504421) **SUCCESS** on the same commit. This confirms the data-first actual feature-engineering stage completed for an explicitly labeled three-airport two-day source sample; it **does not** demonstrate commercial T-minus model readiness or match real flight outcome labels, and does **not** reproduce the original multi-million-row peer LightGBM fitting. Correct next stage is independent original issuer/receiver/durable source qualification and a separately fitted **missingness-aware** source ablation on valid future labels, preserving the existing original team weights and baseline.


## Nine actual compressed combined LightGBM feature counts and chronological encoding evidence — Dec 20 PST

- [GitHub model research CI 50714002674](https://github.com/HKcode22/ReplitTranvr/actions/runs/50714002674) **SUCCESS**, source SHA `0d10375ff7db93270e0bc072d335745ff66bd81b`, [model metadata source/feature artifact 17401496540](https://github.com/HKcode22/ReplitTranvr/actions/runs/50714002674/artifacts/17401496540). Nine **real** frozen LightGBM `*.meta.json.gz`: **144 input columns per T−2 target**, **148 per T−6 target**, **118 per T−24 target**, 11 Oct25–Aug26 original fitting calendar months + Sep26 isotonic calibration month, test October prediction source recipe. **Exact original fit/calibration/October row counts and original 2026 fit seconds UNKNOWN**, original external source files/rights and receiver clock unverified. Scientific risk scan explicitly identifies historical shuffled within-training KFold, BTS final tail, missing original FAA program bounds and NWS event-start; doesn't claim original research was a prospective forecast. Separate [strict publication-time causal encoding tests](https://github.com/HKcode22/ReplitTranvr/blob/pilot/scripts/test_pilot_causal_target_encoding.py) PASSED using fictional clocks; no fitted new customer model.
- [Fast CI 50714002679](https://github.com/HKcode22/ReplitTranvr/actions/runs/50714002679) **FAILED** source SHA `0d10375ff7db93270e0bc072d335745ff66bd81b` on one **checkpoint required heading/metadata formatting** after scientific Node/model regressions passed; no original model/science failure hidden. Only checkpoint formatting was corrected in a checkpoint-only follow-up, without code/model/source changes.
- [Fast CI 50714128355](https://github.com/HKcode22/ReplitTranvr/actions/runs/50714128355) **SUCCESS**, corrected exact SHA `ec9c485d1da6a1c71ae3b3bf82d63a8b62ca6362`, verified scientific standard, 9-head model audit sources, tests, strict checkpoint and TIERS. [Accessible row-count and data-source guide](../docs/PILOT_ML_DATA_TRAINING_HANDBOOK.md) makes evidence and true unknowns explicit for the owner's learning.


## Original external peer 2026 training population/date-column audit — exact-success CI evidence

- [GitHub CI 50714717705](https://github.com/HKcode22/ReplitTranvr/actions/runs/50714717705) **SUCCESS**, source SHA `8c2da3116cf0cd07cfdcf91c23323c90169615b3`. Actual Python/PyArrow three small synthetic Parquet files mimicked original peer `feat/wx2_{2,6}h.parquet`, `feat/wx_24h.parquet` to test **only flight_date** original Oct25–Aug26 11-mo train, Sep26 cal, Oct26 blind candidate counting and source SHA, without reading actual label/tail/PNR. GitHub Actions does **not** have original external teammate `/home/user/work`, so no original 2026 actual row count nor elapsed time was measured, and unknown retained source is **not proof Claude deleted it**. [Owner-only guide](../docs/OWNER_PEER_WORKSPACE_RECOVERY.md).
- [GitHub CI 50714717704](https://github.com/HKcode22/ReplitTranvr/actions/runs/50714717704) **SUCCESS**, exact `8c2da3116cf0cd07cfdcf91c23323c90169615b3` pilot offline software/science/checkpoint/TIERS; not original data/ML training.
- [GitHub CI 50714717779](https://github.com/HKcode22/ReplitTranvr/actions/runs/50714717779) **SUCCESS**, exact `8c2da3116cf0cd07cfdcf91c23323c90169615b3` real saved original nine LightGBM v2 metadata/source feature parity with strict synthetic future-published-label rejection; no original full 2026 fit.


## Same-minute FAA original action ambiguity and complete-week new source research — December 20 PST

- [Actual original FAA source quality run #50723155003](https://github.com/HKcode22/ReplitTranvr/actions/runs/50723155003) **SUCCESS**, SHA `e12380e08b1901f8bff3f56644db0af936fa38e7`, job 156519846100, [aggregate original QA artifact 17404294958](https://github.com/HKcode22/ReplitTranvr/actions/runs/50723155003/artifacts/17404294958): genuine original FAA official historical advisory messages and teammate 25,225 real derived FAA event /59,555 plan records. Identified **7 distinct conflicting airport/program/latest claimed minute action groups** and **6 exact repeated derived program action rows**, separate from previously reported 12 duplicate airport/family/kind/signature keys. No flight labels/model skill or independently received original source proven.
- [Actual 853 flight-schedule four-horizon BTS × FAA × IEM original source feature run #50723155156](https://github.com/HKcode22/ReplitTranvr/actions/runs/50723155156) **SUCCESS**, SHA `e12380e08b1901f8bff3f56644db0af936fa38e7`, job 156519846853, [source/nullable feature aggregate artifact 17405536833](https://github.com/HKcode22/ReplitTranvr/actions/runs/50723155156/artifacts/17405536833). The narrow April 1–2 2026 sample had zero **latest-source** conflicting actions, despite archive-wide 7 groups. The explicit conflict state is still mandatory for expansion; no model fit or original receiver/rights claim.
- [Pilot offline tests #50723154963](https://github.com/HKcode22/ReplitTranvr/actions/runs/50723154963) **SUCCESS**, SHA `e12380e08b1901f8bff3f56644db0af936fa38e7`, source feature tests/late-message exclusion and checkpoint/TIERS.
- [Original nine trained LightGBM weights parity #50723154985](https://github.com/HKcode22/ReplitTranvr/actions/runs/50723154985) **SUCCESS**, SHA `e12380e08b1901f8bff3f56644db0af936fa38e7`, original team models unchanged.

**New seven-day original population/source study**: [one-shot full-month BTS streaming and bounded historical IEM TAF source workflow](../.github/workflows/pilot-weekly-aviation-source.yml), [beginner protocol](../docs/PILOT_AVIATION_SEVEN_DAY_SOURCE_EXPANSION.md). At authoring **real seven-day source CI is not yet verified**, so no larger flight population count or improvement in any model metric is claimed. The prior 853 sample was capped to the first 120,000 parsed April monthly BTS rows; it was not a complete Apr 1–2 airport census.


## Cached full-week real source equivalence, before indexed archived TAF lookup

- [Actual complete-source memoized BTS/FAA/IEM CI #50724212704](https://github.com/HKcode22/ReplitTranvr/actions/runs/50724212704) **SUCCESS**, exact SHA `0b5dcf3b857c49fdab35f73f27e942335fd44bc8`, job 156523182840, [aggregate source artifact 17406030570](https://github.com/HKcode22/ReplitTranvr/actions/runs/50724212704/artifacts/17406030570). Original complete 597,919-row April BTS month, selected 14,764 schedule report rows from Apr1–7 ATL6082/ORD7475/STL1207, genuine teammate FAA 25,225 events/59,555 plans, 316 genuine public IEM historical issued original product groups. **28,620 unique airport/scheduled UTC minute/horizon source decisions + 30,436 reuses** over 59,056 row/horizon accountings, not new independent flights. Independently downloaded first un-cached real source #50723707403 artifact #17406175085 and cached #50724212704 artifact #17406030570: **source SHA, all horizon/date/airport source categories and every feature missingness aggregation are exactly equal**; only memoization audit fields differ. No training/labels/rights/original airline schedule and no model lift.
- [Exact pilot source-cache fast regression #50724212665](https://github.com/HKcode22/ReplitTranvr/actions/runs/50724212665) **SUCCESS**, and [original nine-head saved LightGBM unchanged parity #50724212724](https://github.com/HKcode22/ReplitTranvr/actions/runs/50724212724) **SUCCESS**, both exact `0b5dcf3b857c49fdab35f73f27e942335fd44bc8`.
- Next change adds indexed historical original IEM TAF issued-product bisect with strict old slow-selector parity tests (no weather overlay or same-issue product silently collapsed). **New indexed source CI still pending**; do not infer improved forecast accuracy from a source-computation optimization.


## Original IEM TAF issued-product indexed-vs-reference complete-source proof, December 20

- [Actual GitHub Actions #50724869177](https://github.com/HKcode22/ReplitTranvr/actions/runs/50724869177) — **SUCCESS**, SHA 25f27643: actual original official 597919-row April BTS month, 14764 seven-day 3-airport original report rows, genuine teammate FAA events/plans + 316 issued IEM TAF products; 4 cutoff 26-feature source quality indexes; real source SHA/horizon/airport/day numeric source counts EXACT equal prior unindexed artifact 17406030570; [new 30-day aggregate-only artifact 17405838556](https://github.com/HKcode22/ReplitTranvr/actions/runs/50724869177/artifacts/17405838556), no labels/model training/source receiver/rights proof.
- [Actual GitHub Actions #50724869180](https://github.com/HKcode22/ReplitTranvr/actions/runs/50724869180) — **SUCCESS**, SHA 25f27643: original previously established 853 BTS flight schedule proxy × original teammate FAA × historical issued IEM TAF 4-horizon source feature compatibility, no model release.
- [Actual GitHub Actions #50724869198](https://github.com/HKcode22/ReplitTranvr/actions/runs/50724869198) — **SUCCESS**, SHA 25f27643: bounded real IEM historical original issued TAF source and new indexed/reference product conflict/overlay source tests.
- [Actual GitHub Actions #50724869181](https://github.com/HKcode22/ReplitTranvr/actions/runs/50724869181) — **SUCCESS**, SHA 25f27643: exact pilot offline Node/Python source validation and strict checkpoint/TIERS.
- [Actual GitHub Actions #50724869184](https://github.com/HKcode22/ReplitTranvr/actions/runs/50724869184) — **SUCCESS**, SHA 25f27643: original unchanged nine real v2 LightGBM weights and feature/inference parity, no original 2026 source retraining performed.
- [Actual GitHub Actions #50724869185](https://github.com/HKcode22/ReplitTranvr/actions/runs/50724869185) — **SUCCESS**, SHA 25f27643: immutable previous actual scientific source/model GitHub Actions pin/status/SHA online verification, no model skill promotion.

New beginner-friendly original source feature coverage card aggregates all **26 numeric FAA/IEM source feature columns** and present/missing proportions per 14,764 BTS schedule source rows at T24/T6/T2/T90 into Markdown+JSON in the existing public-source CI artifact. It is **not** per-flight model training, actually scored flight labels, originally received provider data or permission for live customer use; new card exact CI remains pending.


## Original one-team v3 inbound plane saved model scientific verification — December 20, 2026 (PST)

- [New exact-head original saved nine-head v3 LightGBM and original source-clock gate CI #50751760546](https://github.com/HKcode22/ReplitTranvr/actions/runs/50751760546) **SUCCESS**, SHA `32b9c857a4e32d40f1ad5bdb1c9981b7e5a1d6d9`, job **156610082473**, **29/29 tests passed**. [Real aggregate-only original archived model/source sensitivity artifact #17416986839](https://github.com/HKcode22/ReplitTranvr/actions/runs/50751760546/artifacts/17416986839) independently downloaded/read: true packed original teammate v3 T2/T6/T24 nine-head source SHA/parity, T24 packed v3 head+meta/prediction **exactly v2**, T2/T6 **15 new inbound source fields per head** (5 aircraft status/previous-leg, 6 predecessor-origin FAA, 4 NWS/SPC); in 40 original saved parity input rows/horizon, 39/40 have ≥1 finite inbound, T2 511/600 and T6 508/600 finite source predictor fields (not production source coverage). Masking the 15 predecessor inputs in original 40 saved score rows changed calibrated DOT mean absolute probability 0.07533 T2 and 0.09265 T6, **material** 0.06804 T2 /0.07164 T6; T6 *max* material difference **0.60722** in one stored input. **These are input sensitivity, not observed model error or grade**, original afterflight BTS operating aircraft assignment still unqualified. No incoherence cancellation > DOT or material in these forty rows; not a population guarantee.
- Archived teammate April/June DOT v3 versus v2 top-decile precision report pairs are SHA-pinned and schema/interval validated from actual [April original grade](../research/model-showdown/round2/results/sealed-v3-apr-jun-2026/grade_apr.json) and [June original grade](../research/model-showdown/round2/results/sealed-v3-apr-jun-2026/grade_jun_2m.json): April T2 80.4→82.9%, T6 58.9→65.5%; June T2 91.6→93.2%, T6 72.8→78.8%. The auditor **does not independently rerun original external grade outcomes or training**, no cancellation or material≥60 independent grade, April/June not pristine pilot-wide holdout; June fit 2M **cap**, not measured rows/elapsed seconds. Independently genuine pre-cutoff tail assignment and rights/source received/durable evidence absent; no customer release.
- [Pilot exact-head offline v3 source safety/checkpoint/TIERS #50751760507](https://github.com/HKcode22/ReplitTranvr/actions/runs/50751760507) **SUCCESS** at SHA `32b9c857a4e32d40f1ad5bdb1c9981b7e5a1d6d9`. [Initial v3 new-science CI #50751541438](https://github.com/HKcode22/ReplitTranvr/actions/runs/50751541438) **FAILED** (26 pass/3 fail) only from new auditor wrongly counting eight original DOT paired groups *per month* instead of four (2 horizons × all/no-blank-tail; eight across both months); fully repaired, not suppressed.
- [Real original public-source seven-day BTS×team FAA×IEM TAF readable 26-field data quality CI #50725983981](https://github.com/HKcode22/ReplitTranvr/actions/runs/50725983981) **SUCCESS**, SHA `71d86a7a35650102aece7c458180ce04570a9d21`, [artifact #17406403163](https://github.com/HKcode22/ReplitTranvr/actions/runs/50725983981/artifacts/17406403163) actually includes 3,209-byte readable Markdown and JSON with 26 feature support rates; original 14764 source report rows at four horizon issue-time proxies, not as-of received source or true ML fit.
- [Permanent v3 real source/fitting/grade boundaries](../docs/PILOT_COMBINED_V3_INBOUND_AUDIT.md), [actual source clocks research score gate](../scripts/research-score-combined-asof.mjs) and [one-team engineering checkpoint index](../checkpoints/README.md). No original teammate weights rewritten, no paid AeroDataBox or production Replit changes.
