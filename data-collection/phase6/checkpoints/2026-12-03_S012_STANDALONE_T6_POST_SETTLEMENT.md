# December 3 — S012 standalone T6 POST and settlement

## Scope

Non-paid engineering continuation for S012 / F007, F026, and F042. This checkpoint keeps the separate witnessed T24 path unchanged and keeps the P0/P1 paid end-to-end queue excluded. No production release, source request, provider request, migration, paid action, or scientific acceptance was performed here.

## Predecessor and linked CI diagnosis

The starting exact draft PR #997 head was `f6bc45ee3364dfab35c228637d57c94a81970b4f` on `phase5b/20261202-release-verification-followup`, based on `main`. The user-linked run [47011257840 / job 143929410867](https://github.com/HKcode22/ReplitTranvr/actions/runs/47011257840/job/143929410867) belongs to the historical PR branch `hotfix/20261202-f021-active-history-overflow` at `7448da433e5427da4415c1c476ff02b4938e5489`. Its strict V6 source-equivalence test correctly rejected two executable files changed after the `.replit` pin `8c9c705d19e58765c0b238e7bd92c263804b338c`.

The guard remains strict. The subsequent main-line `.replit` pin names `7448da433e5427da4415c1c476ff02b4938e5489`; main V6 source-equivalence passed on `343dd2b5ef0db95db4121056f351ad0c1b049bdf` in run [47013191918, job 143936003764](https://github.com/HKcode22/ReplitTranvr/actions/runs/47013191918/job/143936003764), and again on current main `328d9b84f7afcd377624952d03e6062fe34c0ad2` in [47029889946, job 143991859373](https://github.com/HKcode22/ReplitTranvr/actions/runs/47029889946/job/143991859373). Current-main heartbeat run [47094664877](https://github.com/HKcode22/ReplitTranvr/actions/runs/47094664877) succeeded; current-main primary FIDS retention backstop [47092359765](https://github.com/HKcode22/ReplitTranvr/actions/runs/47092359765) succeeded. Earlier operational incidents remain historical evidence and do not establish scientific acceptance or persistent native-schedule cadence.

## S012 candidate changes

`I227/T224` adds the source-bound standalone T6 POST issuance and distinct V0116 settlement path. PRE, POST, and independent review receipts now bind the original Stage14 task packet digest separately from the one-row T6 fragment digest. The issuer requires the privately verified PRE/review result, checks the reviewed standalone no-T24 permit, reads the already committed POST through the existing restricted source reader, proves the exact Stage14 task/group via V0115, and re-reads the POST source before signing. The before/after source query, response/body hashes, and availability, retrieval, expiry, and plan timestamps are required to remain identical across the scoped read.

Settlement accepts only the private issuer result, re-reads the exact scoped task and committed POST evidence, and writes through the existing V0116 writer/readback actors. An exact prior bundle is reused without another insert. An uncertain COMMIT gets one independent readback and never a replay. No T24 lookup, provider call, source mapping, training authorization, or physical gate-out label was added.

## Verification and remaining boundary

The code candidate is committed as `685bb2319ed69006f5e3fdc8d540fc4e6216503d`, based on #997 predecessor `f6bc45ee3364dfab35c228637d57c94a81970b4f`. The separate V6 .replit pin commit and exact hosted checks remain pending. `npm run check` passed. The focused S012 and scoped group suites passed 57/57, including source-identity drift refusal, private-read branding, exact retry, and ambiguous-COMMIT no-replay. `git diff --check` passed. Exact-hosted verification for the successor head remains pending. The source-pin update is intentionally a separate commit after the candidate code commit so the V6 equality guard can verify the exact committed source without weakening it.

S012 remains `ENG_OPEN` for live source/task custody, prospective authorization, deployed integration, and actual independent settlement. This synthetic candidate does not establish a real POST outcome, a durable production settlement, or scientific usability. F007/F026/F042 remain open for their independent evidence and operational requirements.

## Next action

Finish the local focused verification, commit the scoped candidate and this checkpoint, advance only the exact `.replit` source pin in a follow-up commit, push the existing draft #997 branch, then record exact-head hosted CI. Keep the PR draft and do not merge or publish.

## Exact-head follow-up — December 3

The source-pin follow-up is now pushed. Draft PR #997 remains open and draft, based on main `328d9b84f7afcd377624952d03e6062fe34c0ad2`, at exact head `f2b3bd9431b1c1ad36f9395e3a7661a76523824b`. Its full check set completed with 55 successes, 33 intentional skips and no failures or pending checks. The exact V6 reviewed-source job [47095708753/144215984682](https://github.com/HKcode22/ReplitTranvr/actions/runs/47095708753/job/144215984682), Offline Safety [47095709013/144215985915](https://github.com/HKcode22/ReplitTranvr/actions/runs/47095709013/job/144215985915), fixed-metadata/source diagnostics [47095708740/144215983780](https://github.com/HKcode22/ReplitTranvr/actions/runs/47095708740/job/144215983780), conditional query PG16 [47095708740/144215984263](https://github.com/HKcode22/ReplitTranvr/actions/runs/47095708740/job/144215984263), and V0116 settlement PG16 [47095708868/144215984794](https://github.com/HKcode22/ReplitTranvr/actions/runs/47095708868/job/144215984794) all passed. I227/T224 is ENG_CLOSED for this tested candidate only.

S012 remains ENG_OPEN for live source/task custody, independent prospective authorization, deployed integration, actual independent settlement and actual scientific evidence. F007/F026/F042 remain open for their separate acceptance. No production database write, migration installation, merge, publication, provider request, paid action or scientific acceptance was performed or inferred.

## December 3 actual conditional routing and existing single-T6 SQL evidence

**Dec3 exact-head evidence reconciliation:** #997 `7ca7983e46aac2b095394150113521a95f926dbe` and `cb778327324e96c64c84fb37cac36a8e56da41a9` each completed 59 successful checks, 33 intentional skips and zero failures/pending. S028/I219/T216 full-link traceability and S012/I227/T224 actual conditional source routing/standalone schema are scoped ENG_CLOSED at those tested heads, DEPLOY_PENDING; do not rerun their implementation work. Existing T208 actual PG16 test already creates two independent one-row T6 groups with no T24, exercises V0115 pre-W and V0122 planning/settlement, verifies exact task digest, ACL and expiry; current candidate conditional-query PG16 job [144596731239](https://github.com/HKcode22/ReplitTranvr/actions/runs/47202238710/job/144596731239) passed. No new SQL needed for standalone one-row read. Actual signed scope delivery, protected publication and live scientific settlement remain ENG_OPEN or VALIDATION_PENDING.

## December 3 shared actual standalone PRE planning

**Dec3 S012/F005/F026/F027/F042 I227/T224 shared actual PRE planning (CODE_COMPLETE_TEST_PENDING):** At predecessor `253cb6f9cbf264b6d2e903e25d61aa617f840f92` standalone issuance could read committed POST but lacked the pre-publication actual T6 verification step required by the protected runtime. Factor the existing exact task/permit/source scope validation and scoped T6 group/fragment check into shared functions used by both planning and POST; reuse existing restricted conditional census and scoped V0122 read with explicit pre-W mode, reverify the existing independent signed PRE/review wires at the completed DB clock, preserve original task digest, cutoff and fragment hash. Return nonadmitting private evidence only, no POST read, T24 witness requirement, new SQL, provider, migration, policy, workflow, or authority. Existing T224 covers single T6, task/scope/fragment drift, stale/crossed W and signer mismatch. Protected custody, signed scope delivery and publication dispatch remain ENG_OPEN; no actual production acceptance. Exact successor CI pending.
