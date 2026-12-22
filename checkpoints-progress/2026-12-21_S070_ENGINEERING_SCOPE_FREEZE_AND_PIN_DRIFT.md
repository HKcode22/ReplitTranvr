# UV022 — Engineering freeze, canonical failure closure and deployment acceptance
**Prepared December 21, 2026 Pacific.** Single source for this release continuation: [LATEST_UV022_HANDOFF](../../checkpoints/LATEST_UV022_HANDOFF.md). This is an **evidence crosswalk**, not a new signed scientific protocol, status reset, or additional approval.

## Reconciliation discipline
- **Do not reopen a closed F family just because CI is rerun or a downstream live receipt cannot yet exist.** Reopen only with a specific new failure and reproduction linked to an exact commit/run. A new integrator/relay release task is not evidence that 24 historical repairs reopened.
- **Stage A — software/CI** is complete only for named implementations with source code and same-HEAD hosted tests; **Stage B — protected production startup** proves current actor/signer/rights/budget/STOP/scope and actual dispatch on selected live lane; **Stage C — prospective observations** requires real future source/flight/expiry. *Stage C is never a prerequisite to closing Stage A engineering scope*. Stage C may keep the original all-evidence F binary `NOT_CLOSED` until genuinely observed.
- The original `CLOSURE_MATRIX.json` is a **dated 2026-12-16T16:19:14.028Z snapshot**. This report preserves **exactly 62 distinct F IDs**, **24 historically binary CLOSED** and **38 NOT_CLOSED**. It does **not** silently flip any F binary, invent C proof or copy old `asOfUtc` as today's deployment status. I/T/S append-only evidence and current exact-head CI are newer.
- A prior `ENG_CLOSED` is a **scoped repair/code-test disposition**, not a claim that a complete paid running study meets scientific acceptance; the exact F binary can still remain open. Do not create a fresh I/T for historical already fixed code merely because B or C is pending.

## Exact historical F family disposition — all 62, no renumbering

- **F CLOSED — preserve: 24** — F001, F002, F004, F006, F009, F013, F014, F022, F025, F028, F032, F035, F040, F043, F046, F047, F049, F050, F052, F055, F056, F057, F058, F059
- **Scoped ENG_CLOSED — freeze repair: 26** — F003, F005, F007, F008, F011, F012, F016, F018, F019, F020, F021, F023, F024, F030, F031, F036, F037, F038, F039, F044, F045, F048, F051, F053, F054, F060
- **MIXED/partial — verify specific work, not automatic reopen: 7** — F010, F015, F017, F027, F042, F061, F062
- **Prior ENG_OPEN — inspect only unfinished scope: 4** — F026, F033, F034, F041
- **DECISION_CLOSED — physical limitation, no invented adapter: 1** — F029

| F | Original risk | Canonical binary (unchanged) | Engineering repair disposition (nonbinary) | Original workstream |
| --- | --- | --- | --- | --- |
| F001 | OPERATIONAL | CLOSED | F CLOSED — preserve | release_reliability |
| F002 | OPERATIONAL | CLOSED | F CLOSED — preserve | release_reliability |
| F003 | P1_SCIENTIFIC | NOT_CLOSED | Scoped ENG_CLOSED — freeze repair | source_effectiveness |
| F004 | OPERATIONAL | CLOSED | F CLOSED — preserve | release_reliability |
| F005 | P0_SCIENTIFIC | NOT_CLOSED | Scoped ENG_CLOSED — freeze repair | preservation_admission |
| F006 | OPERATIONAL | CLOSED | F CLOSED — preserve | release_reliability |
| F007 | OPERATIONAL | NOT_CLOSED | Scoped ENG_CLOSED — freeze repair | release_reliability |
| F008 | OPERATIONAL | NOT_CLOSED | Scoped ENG_CLOSED — freeze repair | release_reliability |
| F009 | OPERATIONAL | CLOSED | F CLOSED — preserve | release_reliability |
| F010 | P0_SCIENTIFIC | NOT_CLOSED | MIXED/partial — verify specific work, not automatic reopen | release_reliability |
| F011 | OPERATIONAL | NOT_CLOSED | Scoped ENG_CLOSED — freeze repair | source_effectiveness |
| F012 | P1_SCIENTIFIC | NOT_CLOSED | Scoped ENG_CLOSED — freeze repair | source_effectiveness |
| F013 | OPERATIONAL | CLOSED | F CLOSED — preserve | release_reliability |
| F014 | OPERATIONAL | CLOSED | F CLOSED — preserve | release_reliability |
| F015 | OPERATIONAL | NOT_CLOSED | MIXED/partial — verify specific work, not automatic reopen | release_reliability |
| F016 | OPERATIONAL | NOT_CLOSED | Scoped ENG_CLOSED — freeze repair | source_effectiveness |
| F017 | P1_SCIENTIFIC | NOT_CLOSED | MIXED/partial — verify specific work, not automatic reopen | source_effectiveness |
| F018 | P1_SCIENTIFIC | NOT_CLOSED | Scoped ENG_CLOSED — freeze repair | preservation_admission |
| F019 | P1_SCIENTIFIC | NOT_CLOSED | Scoped ENG_CLOSED — freeze repair | preservation_admission |
| F020 | P1_SCIENTIFIC | NOT_CLOSED | Scoped ENG_CLOSED — freeze repair | preservation_admission |
| F021 | OPERATIONAL | NOT_CLOSED | Scoped ENG_CLOSED — freeze repair | release_reliability |
| F022 | OPERATIONAL | CLOSED | F CLOSED — preserve | evidence_integrity |
| F023 | OPERATIONAL | NOT_CLOSED | Scoped ENG_CLOSED — freeze repair | preservation_admission |
| F024 | P1_SCIENTIFIC | NOT_CLOSED | Scoped ENG_CLOSED — freeze repair | preservation_admission |
| F025 | OPERATIONAL | CLOSED | F CLOSED — preserve | release_reliability |
| F026 | P0_SCIENTIFIC | NOT_CLOSED | Prior ENG_OPEN — inspect only unfinished scope | preservation_admission |
| F027 | P0_SCIENTIFIC | NOT_CLOSED | MIXED/partial — verify specific work, not automatic reopen | preservation_admission |
| F028 | OPERATIONAL | CLOSED | F CLOSED — preserve | release_reliability |
| F029 | P0_SCIENTIFIC | NOT_CLOSED | DECISION_CLOSED — physical limitation, no invented adapter | outcome_truth |
| F030 | P1_SCIENTIFIC | NOT_CLOSED | Scoped ENG_CLOSED — freeze repair | preservation_admission |
| F031 | P1_SCIENTIFIC | NOT_CLOSED | Scoped ENG_CLOSED — freeze repair | preservation_admission |
| F032 | OPERATIONAL | CLOSED | F CLOSED — preserve | evidence_integrity |
| F033 | P1_SCIENTIFIC | NOT_CLOSED | Prior ENG_OPEN — inspect only unfinished scope | preservation_admission |
| F034 | OPERATIONAL | NOT_CLOSED | Prior ENG_OPEN — inspect only unfinished scope | release_reliability |
| F035 | OPERATIONAL | CLOSED | F CLOSED — preserve | release_reliability |
| F036 | OPERATIONAL | NOT_CLOSED | Scoped ENG_CLOSED — freeze repair | release_reliability |
| F037 | OPERATIONAL | NOT_CLOSED | Scoped ENG_CLOSED — freeze repair | release_reliability |
| F038 | P1_SCIENTIFIC | NOT_CLOSED | Scoped ENG_CLOSED — freeze repair | preservation_admission |
| F039 | P1_SCIENTIFIC | NOT_CLOSED | Scoped ENG_CLOSED — freeze repair | preservation_admission |
| F040 | OPERATIONAL | CLOSED | F CLOSED — preserve | release_reliability |
| F041 | OPERATIONAL | NOT_CLOSED | Prior ENG_OPEN — inspect only unfinished scope | release_reliability |
| F042 | P0_SCIENTIFIC | NOT_CLOSED | MIXED/partial — verify specific work, not automatic reopen | outcome_truth |
| F043 | OPERATIONAL | CLOSED | F CLOSED — preserve | evidence_integrity |
| F044 | P1_SCIENTIFIC | NOT_CLOSED | Scoped ENG_CLOSED — freeze repair | preservation_admission |
| F045 | P1_SCIENTIFIC | NOT_CLOSED | Scoped ENG_CLOSED — freeze repair | preservation_admission |
| F046 | OPERATIONAL | CLOSED | F CLOSED — preserve | release_reliability |
| F047 | OPERATIONAL | CLOSED | F CLOSED — preserve | source_effectiveness |
| F048 | OPERATIONAL | NOT_CLOSED | Scoped ENG_CLOSED — freeze repair | preservation_admission |
| F049 | P1_SCIENTIFIC | CLOSED | F CLOSED — preserve | preservation_admission |
| F050 | P1_SCIENTIFIC | CLOSED | F CLOSED — preserve | preservation_admission |
| F051 | P1_SCIENTIFIC | NOT_CLOSED | Scoped ENG_CLOSED — freeze repair | preservation_admission |
| F052 | OPERATIONAL | CLOSED | F CLOSED — preserve | release_reliability |
| F053 | P1_SCIENTIFIC | NOT_CLOSED | Scoped ENG_CLOSED — freeze repair | preservation_admission |
| F054 | OPERATIONAL | NOT_CLOSED | Scoped ENG_CLOSED — freeze repair | release_reliability |
| F055 | P1_SCIENTIFIC | CLOSED | F CLOSED — preserve | source_effectiveness |
| F056 | OPERATIONAL | CLOSED | F CLOSED — preserve | source_effectiveness |
| F057 | P1_SCIENTIFIC | CLOSED | F CLOSED — preserve | source_effectiveness |
| F058 | P1_SCIENTIFIC | CLOSED | F CLOSED — preserve | evidence_integrity |
| F059 | OPERATIONAL | CLOSED | F CLOSED — preserve | release_reliability |
| F060 | P0_SCIENTIFIC | NOT_CLOSED | Scoped ENG_CLOSED — freeze repair | preservation_admission |
| F061 | P1_SCIENTIFIC | NOT_CLOSED | MIXED/partial — verify specific work, not automatic reopen | source_effectiveness |
| F062 | OPERATIONAL | NOT_CLOSED | MIXED/partial — verify specific work, not automatic reopen | release_reliability |

**Important:** the `MIXED/partial` and `Prior ENG_OPEN` labels point to the original **pre-S069** evidence recorded in the dated matrix; they are **not proof that S051–S069 did no work**. Inspect the newer immutable S/I/T checkpoints and code before assigning fresh development. In particular F026/F033/F034/F041 are not automatic demands to produce future yield or time-to-cutoff *before deployment*. The limitation F029 remains decision-closed for schedule/physical separation; do not invent receiver truth to satisfy its binary evidence.

## Actual subsystem inventory — built vs genuine unfinished work
| Subsystem | Real checked-in executable/contract | Stage A completed/implemented | Stage A/B remaining, no invented ceremony | Stage C only after lawful operation |
| --- | --- | --- | --- | --- |
| **Governing signed calendar / roster** | `CURRENT_GOVERNANCE/`, `server/collection/signed-day.mjs` | Signed source readers, 31-day scope/clock guards and offline PG16 tested | Live selected signed-scope admission at legitimate Stage B | Actual eligible signed days and coverage after first run |
| **Seven-category budget, STOP, cost and rights** | `server/collection/production.mjs`, `runtime.mjs` | Existing native admission/prearm/reservation and negative STOP tests | Real current budget/scope/STOP in each paid lane, no blanket optional peer | Actual credits/receipts after paid originals |
| **SOURCE acquisition** | `scripts/uv022-branch-source-runtime.mjs`, `source-batch.mjs`, `production.mjs` | Signed due selection, one-use original, provider custody/HTTP sinks, authenticated route implemented/tested | Restricted actor/code pin and current paid selection startup | Original real provider rows/204, denominator and scientifically qualified yield |
| **PREPARE / immutable rosters** | `scripts/uv022-branch-prepare-runtime.mjs`, `pre-queue.mjs` | Native signed one-wake PREPARE, bounded V0092 queue tested | Real protected PREPARE actor and prepared eligible calendar | Actual future rosters at signed review windows |
| **Independent T−24 witness** | `signed-day.mjs`, `pre-queue.mjs` | Existing separately scoped witness preservation, optional to T−6 | Actual independently reviewed witness may be absent without blocking T−6 | Real on-time witnessed member count |
| **Independent T−6 principal PRE** | `scripts/uv022-branch-pre-runtime.mjs`, `packet.mjs` | Native T−6 original/field-proof/expiry/cutoff code tested | Live role, policy, field proof, clock and source original if due | Timely principal records and density/yield |
| **Independent T−90 updates** | `scripts/uv022-branch-pre-runtime.mjs` | Native separately eligible T−90 path tested | Same per-eligible-horizon real admission | Real updates in time |
| **Packet A original custody** | `signed-day.mjs`, `production.mjs`, `worker.mjs` | Temporary authentic source/expiry code; no general long-term raw right | Rights/retention and exact live original verification | Real original and deletion after deadlines |
| **Packet B independent derived publication** | `packet.mjs`, `signed-day.mjs`, `protected-runtime.mjs` | Rights-stripping and independently signed issuer/publisher primitives tested | Actual reviewed independent Packet B publication roles/keys | Actual lawful derivative field parity and eligible release |
| **Detached paid POST acquisition** | `production.mjs`, `post.mjs`, `protected-runtime.mjs` | Native detached capture/once-only reservation implemented and tested | **A: branch-owned protected paid POST executable wiring NOT verified complete**, then signed B admission | Real HTTP/POST original and independent custody |
| **Read-only POST recovery** | `scripts/uv022-branch-post-recovery-runtime.mjs` | Branch job and native original-recovery reader implemented/tested | Signed locator and role commission; optional lane-local | Original committed POST readback if already exists |
| **Independent POST settlement** | `signed-day.mjs`, `association.mjs`, `packet.mjs` | Settlement issuer/sweep/publisher primitives and offline PG16 integrations exist | **A: clean-branch independent protected POST settlement job NOT verified complete**; B independent signed roles | Actual consented association, POST outcome, settled Packet B |
| **16 sourced feature slots** | `pre.mjs`, `noaa-original.mjs`, `adsb-original.mjs`, `historic-pre.mjs` | 16-feature selectors and source adapters have code/fixtures; not all authentic source integrations commissioned | Actual source policies/retention rights and bindings, no pseudo-provenance | Genuine 6 FIDS/4 NOAA/2 ADS-B/4 historical coverage and missingness |
| **Physical gate-out/airborne truth** | `post.mjs`, `association.mjs` | Conditional schedule/actual physical outcome separation enforced | Qualified actual independent physical receiver rights/actor when available | Real same-leg physical gate-out/airborne evidence, never inferred from schedule |
| **Retention (primary/private/backup/research)** | `scripts/uv022-retention-runtime.mjs`, `worker.mjs` | Existing original-main PRIMARY_RETENTION already demonstrated; bounded private/research logic tested | Preserve existing main PRIMARY_RETENTION; verify each newly adopted independent role, backup/PITR separate | Nonempty expiry at applicable future deadlines and independently verified deletion |
| **Protected restricted actors / SQL catalog** | `server/collection/roles.mjs`, `scripts/uv022-branch-existing-actors-readonly.mjs` | Native role/SQL/TLS function checks; new existing-role session census job compiled | Actual GitHub protected job not yet executed/read back; independently reviewed function/ACL for paid workers | No C requirement to validate existing actor login |
| **External relay root cutover** | `scripts/uv022-owner-release-cutover.sh`, relay PR #47 | Existing-clock branch route + original-main independent retention candidate; relay CI green; latest script repairs cross-owner pin veto | **B: owner cutover held at broad executable-pin scope check; PR #47 still OPEN** | Repeated real clock/retention deadlines, not necessary before first routing |
| **Phase 7B eligibility / scientific yield** | `packet.mjs`, `research-expiry.mjs`, Phase7B docs | Validated transformation/research access contracts partially implemented | Independent derived rights and actual retained scientific data required | Only after prospective SOURCE/PRE/POST and preservation; NOT a predeployment code blocker |

## Multiple CI failures: disposition, do not reopen entire engineering program
- Recent red candidate runs [#50938648398](https://github.com/HKcode22/ReplitTranvr/actions/runs/50938648398), [#50938766035](https://github.com/HKcode22/ReplitTranvr/actions/runs/50938766035), [#50938978448](https://github.com/HKcode22/ReplitTranvr/actions/runs/50938978448), and [#50939056447](https://github.com/HKcode22/ReplitTranvr/actions/runs/50939056447) are retained **historical red evidence**. They occurred on older SHAs and include newly added test fixtures incorrectly assuming the UV022-only workflow/hand-off was present in the deliberately untouched `main` compatibility overlay, plus an over-escaped Bash array-regex fixture; those exact tests were repaired without weakening protected source/STOP or modifying `main`.
- Latest prior **same-head 4/4 green**: SHA `5cb56ffeb51b36deafdae814bda2a7b52404ae93`, [run #50939491913](https://github.com/HKcode22/ReplitTranvr/actions/runs/50939491913): regression, PG16 disposable, authentic PG16, complete-main compatibility. **Any newer commit requires its own successful exact-head CI**. A historical failed CI is not a currently broken release, and a green offline run is not proof of deployment.
- The owner then **actually attempted** `--apply` at that SHA; readback showed relay `main` `540fddfdee5615ea0348da5a4aa893482bfbd08e`, target original `main` `7c17d960b1188ae5ef48dc0cb3021007d9402016`, exact CI #50939491913 and `UV022_RELEASE_HOLD RELAY_PIN_SCOPE_DRIFT_BEFORE_ANY_MUTATION`. No mutation happened beyond that preflight. We **do not know which environment's SHA differed**; inventing a root cause would be wrong.
- I457/T453 fix the **demonstrably overbroad predicate**: only repo + `travnr-target-forward` authorize the live independent-wake/retention router. Distinct `travnr-cron-audit`, `travnr-cron-management` and `travnr-cron-lease-renewal` executable code pins are independent owners: an unrecognized auxiliary pin remains untouched/reported, **not a global no-provider launch veto**. An unrecognized *critical* repo/forward executable pin **still holds** (named, no arbitrary overwrite). An existing fully recognized auxiliary pin can be repinned in the owner's coordinated migration. No secret/role/cron/DB or paid approval added. T453 executes the actual shell preflight block against mock scopes (positive old/current/absent auxiliary, negative core unknown).

## Precise operational release truth
**Existing clock PR [#47](https://github.com/HKcode22/TravnrClockRelay/pull/47) is still OPEN; existing relay main and target original-main retention have not been modified by this coding continuation.** Once current exact-head CI is green, the owner-controlled **single existing Replit Shell** `scripts/uv022-owner-release-cutover.sh --apply` is the only mutation path for scoped GitHub vars/PR promotion. That command does not grant provider rights or fabricate POST settlement; actual root/actor/retention readbacks determine B status. Production not declared deployed before actual protected lane execution. No Phase 7B/physical/16-source/yield C gate is imposed on first relay routing.

### Explicit CLOSED vs OPEN rules for the next GPT
- **Freeze and do not reopen:** 24 canonical CLOSED families; scoped completed I/T implementations for 26 more as evidence supports. Retain `F029 DECISION_CLOSED` with physical label unresolved. Exact historical binary is not reset by a new branch commit.
- **Still Stage A integration:** clean-branch protected paid POST acquisition and independent signed settlement, any specifically proven missing feature-source connector, and a test that genuinely breaks at a newer exact SHA. Reuse native code, don't replace it.
- **Still Stage B production adoption:** owner relay scope cutover, real source/PRE/POST actor checks and signed admission, selected protected child operational liveness, no duplicate paid main child, independent retention. No new role-plan secret required merely for nonpaid routing.
- **Stage C only:** genuine on-time future original acquisition, Packet A/B content/yield/complete 16 authentic slots, physical gate-out/airborne truth, production density/calibration, expired future packets and qualified Phase 7B data. **Never require these to be CLOSED before deploying a lawful engineering actor.**
