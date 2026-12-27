# UV022: what the governing documents still require (updated 2026-12-27, S295)

Read this first. It lists each governing requirement, its real state and what is left.
Day-by-day go-live steps stay in [UV022_REMAINING_WORK_TO_GO_LIVE.md](UV022_REMAINING_WORK_TO_GO_LIVE.md).
Change a state only when its proof exists.

States: **PROVEN** ran in production and read back · **BUILT** code and tests only ·
**MISSING** not built · **OWNER** needs your decision or signature.

**UV022 is not ready.** No real draw, published day, source response, PRE record or outcome label
exists yet.

## Do these first

| ID | What | Why it matters | State |
|---|---|---|---|
| G-1 | PRE needs a proof of the flight's fields. The only separate producer of that proof is the attestation job, which is off and reads the outcome (POST) settlement settings that do not exist for Cycle 2 | Without the proof there is no PRE record and no Packet B: the same loss as before. Found by reading code, not yet proven by a run | MISSING + OWNER |
| G-2 | Attestation checks once per wake (about 10 minutes). A flight has 15 minutes from capture to cutoff | Proofs would arrive too late | MISSING |
| G-3 | Outcome labels for Cycle 2: POST route, settlement settings, association rules, recovery references | No labels means nothing to train Phase 7B on | OWNER, then BUILT parts need wiring |
| G-4 | T-24h witness job | The T-24h sample is lost. Decide before the first day is published (about Dec 29) | MISSING + OWNER |
| G-5 | Full rehearsal with a mock provider: draw, publish, request, enroll, proof, PRE, label, expiry | Only an end-to-end run finds gaps like G-1 before real dates | MISSING |

## Scientific preservation

| ID | Requirement | Source | State | Left |
|---|---|---|---|---|
| S-1 | Keep source, then PRE, then Packet B, then outcome, separately | Phase 6B §1, §8 | BUILT | first real record |
| S-2 | Source requests are made on time | Phase 6B §8, f.8 §5 | BUILT (S294) | proof by a real or rehearsed run |
| S-3 | PRE taken before its cutoff, never backfilled | Phase 5B, Packet B | BUILT (S294) | G-1, G-2 |
| S-4 | Packet B holds everything needed after the source copy expires (parity check) | Packet A/B | BUILT | read back one real record before its expiry |
| S-5 | Source copy expires on time and the job runs on its own | Packet A, S040 | BUILT | re-verify the scheduled wake for Cycle 2 |
| S-6 | Labels keep cancellations, diversions, pending and censored cases | f.8 §7 | BUILT parts | G-3, recovery polling |
| S-7 | Weather (METAR, TAF) as known at the cutoff | Amendment E | BUILT code, no job runs it | schedule it; it must never block PRE |
| S-8 | Airborne estimated arrival (ADSB.lol) and aircraft inputs | Amendment E | BUILT code, no job runs it | schedule it; optional lane |
| S-9 | Daily yield report: planned, eligible, attempted, PRE, Packet B, labels, missing, per day, airport and horizon | Phase 6B §3 | MISSING | build, read only |
| S-10 | Minimum coverage and sample targets written before collection | Phase 6B §3, Amendment C | MISSING | draft, OWNER approves |
| S-11 | Dataset manifest and group-safe splits for Phase 7B | Phase 6B §4, Phase 7B | MISSING | needed after first cycle |

## Architecture and automation (Amendment C+D)

| ID | Requirement | State | Left |
|---|---|---|---|
| A-1 | Airport draw starts by itself | BUILT, one production run | first real draw |
| A-2 | Day is prepared and published by itself | BUILT, ran with nothing due | first real day |
| A-3 | Workers keep up with cutoffs | BUILT (S294): source asks ahead; enrollment and PRE keep watching. Watch sessions ran in production with nothing due (S295) | proof with due flights and requests |
| A-4 | Durable queue, leases, no duplicate paid request | BUILT | load test at 1, 2, 4, 8, 16 lanes |
| A-5 | Watchdog: notice a missed wake or dead worker and recover its task | MISSING | build |
| A-6 | Alerts to you on stall, failure or low budget | PARTLY: a failed GitHub run emails you | stall and missed-wake alerts |
| A-7 | Provider budget checked automatically | PROVEN (S295, one manual run): 57,995 of 60,000 units left, schedule covered | first scheduled run |
| A-8 | Cycle 3, 4, 5 start without daily commands | MISSING | standing authorization runs turnover, packaging, staging |
| A-10 | The relay's own timer keeps running | current lease ends Dec 30 08:00 UTC; daily renewal job due | read back a real renewal before Dec 30. Read-only relay audits failed on Dec 27 00:06 and 06:36 UTC, cause not established |
| A-9 | No cycle facts written into code | BUILT for draw, days and timing | recheck when A-8 is built |

## Governance records

| ID | Requirement | Source | State |
|---|---|---|---|
| R-1 | Release register entry for every release | Phase 6B §5, §9, §10 | behind: S-series checkpoints hold the history |
| R-2 | Failure records with IDs | Phase 6B §6 | behind |
| R-3 | Phase 5B: optional lanes never block base PRE; one configuration | Phase 5B S005 | BUILT, proof with first PRE |

## What was checked, and what was not

Read: the governance index, precedence and flexibility rules, Packet A and B, most of Phase 6B,
parts of Phase 5B, Phase 7B, Amendment E, C+D, the v3.9 execution plan and parts of f.8 and the
tier overview. **Not fully read:** the large tier registers, the closure document, most of f.8 and
the source library. The states above are not a line-by-line audit of those.
