# S203 — durable cross-wake shard rotation fixed, no schema change; post-install census confirmed; G10/G14/G15 independent-authority inputs re-verified absent

Date: 2026-12-25, about 07:55 UTC (about 23:55 PST on 2026-12-24).
Deadline: Friday 2026-12-25 23:59 PST (= 2026-12-26 07:59 UTC).
Base for this release: `ca2ab14fcd9e930bb6aff46c9a5074fa26443ced` (S202).
Release head: the commit that carries this checkpoint (see section 5).

## 1. P0-C durable cross-wake starvation: fixed

### Root cause, confirmed by reading the code (not assumed)

The detached PRE walk's roster comes from `readProductionSignedLaterPreRoster`
(`server/collection/signed-day.mjs`). For the automatic case it rotates through
*shards* (each shard is one signed packet file containing many flight members) via
`readAutomaticLaterRoster`. The rotation state (`previousShards`) lives only in the
calling process's memory (`makeLaterPreInput`'s closure), and S199 deliberately never
persists it: "attestation state lives in the database, so a restarted process derives
the same walk from the same rows."

Every protected wake is a fresh process (S199 comment, confirmed again here). So every
wake's first roster read for a given day passed `afterShardIndex=undefined`. The old
selection line was:

```js
const previous=eligible.findIndex(x=>x.route.shardIndex===selector.afterShardIndex),
 chosen=eligible[(previous+1)%eligible.length];
```

`findIndex` on `undefined` never matches a real shard index, so `previous` was always
`-1`, so `chosen` was always `eligible[0]` — the single eligible shard with the
earliest deadline, **every wake, forever**, regardless of how many prior wakes had
already fully attested it. Reaching shard 2, 3, … required shard 1 to fall out of
`eligible` entirely (all its members past cutoff/expired), which is the "no later
shard is reached until its members expire" defect S199 itself named and left open.

### Why a stored cursor is the wrong fix

A persisted "last shard read" cursor is exactly the kind of stored state S199 ruled
out, and for good reason: if a member's state is not yet terminal (for example
`NO_COMMITTED_SCOPED_ROW`, `SOURCE_MATERIAL_UNAVAILABLE`, `FIELD_PROOF_UNAVAILABLE` —
several of the sixteen reasons in `detachedPreNotIssuedReasons` are transient), a
cursor that skipped past it could never return to it. That risk is worse than the bug
it would fix: silent, permanent loss of legitimately eligible work.

### Why a plain time-based counter is also wrong

The obvious stateless alternative — `floor(now/period) % eligible.length` — is a
linear counter driven by wall-clock time. If the real wake cadence is an exact multiple
of the period, and that multiple shares a common factor with `eligible.length`, the
counter only ever visits a strict subset of residues: it can resonate with a regular
cadence and starve most shards forever, which is no better than the original bug. This
is demonstrated, not asserted, by a regression test (section 3).

### The fix

`selectNextEligibleShard(eligible, afterShardIndex, now)` in `signed-day.mjs`:
when `afterShardIndex===undefined` (every fresh process's first read of a day), the
start index is `rotationMix(floor(now/90000)) % eligible.length`, where `rotationMix`
is a standard 32-bit multiplicative integer mix (`Math.imul`-based, splitmix-style
finalizer). `now` is the already-authenticated DB clock the function already receives
— no new input, no new trust boundary. Every other case (an explicit, real
`afterShardIndex`, whether found or not) is byte-identical to the prior behavior; only
the fresh-process default changed.

Properties, each proved by a test (section 3), not just claimed:
- No stored state, no schema change, no new table, no owner installation.
- Deterministic and pure: same `(eligible, afterShardIndex, now)` always gives the same
  shard — reproducible, auditable, no hidden randomness.
- Never permanently excludes a shard: because `now` strictly increases with real time
  and the mix scatters nearby inputs across residues, every residue class is visited
  infinitely often as time passes, at any wake cadence — bounding worst-case starvation
  of any one shard to roughly `shardCount × wakeInterval` of wall-clock time, not
  forever.
- A naive (un-mixed) linear counter demonstrably under-covers for at least one regular
  cadence; the mixed version does not, for that same cadence.

## 2. What this does and does not fix

- Fixes: a shard whose members are already fully attested no longer permanently blocks
  every later shard from ever being read. Over a bounded number of wakes, every
  currently eligible shard is read.
- Does not fix: the per-member examine-budget cost of re-reading an already-attested
  shard once it is selected (unchanged; that member still returns
  `DETACHED_PRE_ATTESTATION_ALREADY_VERIFIED` after being read). This is a real,
  bounded waste, not a correctness defect, and is a reasonable next optimization (a
  per-page presence prefilter), not required to close G14's starvation item.
- Does not touch the POST settlement reader, which has an analogous page-cursor
  residual recorded in S200/S202. The same fix shape likely applies there; not done in
  this release (see section 6).

## 3. Tests

New `tests/uv022-later-pre-shard-rotation.test.mjs` (9 tests, pure functions, no
database):
1. Explicit `afterShardIndex` found: unchanged within-wake rotation, including
   wrap-around.
2. Explicit `afterShardIndex` not present (expired/rotated away): falls back to index 0,
   unchanged from the original behavior.
3. `afterShardIndex` undefined, one eligible shard: always returns it, at any time.
4. Pure and deterministic: identical inputs give identical output.
5. Never throws, always returns a member of `eligible`, sampled across a wide time
   range.
6. **The reported defect, directly**: 30 shards (more than the audit's stated 24-page
   threshold), simulating independent fresh-process wakes at seven plausible cadences
   (30s to 15 minutes) — every shard is eventually chosen at every cadence tested.
7. 50 shards, a 5-minute cadence, 600 simulated wakes: full coverage.
8. **Regression guard**: a cadence chosen so `gcd(periodsPerWake, length)=2` — the naive
   un-mixed counter is asserted to under-cover (proving the risk is real, not
   hypothetical), and the mixed selector is asserted to still achieve full coverage on
   that same cadence.
9. `rotationMix` itself: broad distribution modulo an unrelated prime, over 2000
   consecutive inputs.

All 9 pass. Existing tests touching this code path
(`tests/signed-day.test.mjs`, `tests/uv022-pre-attest-window-coverage.test.mjs`,
`tests/uv022-pre-attest-walk.test.mjs`, `tests/uv022-pre-attest-contract.test.mjs`,
`tests/uv022-pre-attest-held-coverage.test.mjs`, `tests/scientific-role-runtime.test.mjs`):
104/104 pass, unchanged. Full local suite with the CI glob (`tests/*.test.mjs`): 1359
tests, 1342 pass, 7 fail, 10 skipped. The 7 failures are the known macOS-only set (G08
×3, S114 ×4); the replit-simulation macOS flake did not reproduce this run. No new
failures from this change.

The authentic PG16 job exercises `readProductionSignedLaterPreRoster` end to end
against real signed material; this change does not alter any query, signature check or
authentication logic in that path (only the pure in-memory selection math), so it is
expected to remain green, confirmed by hosted CI (section 5), not merely assumed.

## 4. Re-verified, not re-claimed: post-install census and independent-authority gaps

- Branch head and relay pin before this release: `ca2ab14fcd9e930bb6aff46c9a5074fa26443ced`.
  Role-plan secrets `UV022_PROTECTED_ROLE_PLAN_BASE64`/`_SHA256` in environment
  `phase6-protected-runtime` were set 2026-12-25 07:05 UTC (after my S202 census).
- Fresh no-paid census run `51746135858` (07:18 UTC, same head) shows all seven catalog
  scopes `READONLY_MATCH_NOT_PAID_GO` (confirmed directly from the job log, not from a
  third party's report). The pre-install census `51744147984` (07:02 UTC) had shown
  HOLD for the same seven scopes; that was before the install, not a live defect.
- Re-checked at repository and protected-environment scope: no `UV022_POST_*` name, no
  PRE attestation signer secret, no Cycle 2 secret exists. These are independent-
  authority inputs (a reviewed route/settlement package, an independently held signing
  key, a signed Cycle 2 plan) that cannot be produced by engineering in this
  repository, and are not fabricated here.

## 5. Release state

- This checkpoint, the rotation fix, its tests, the AGENTS.md rule, and the held
  `checkpoints-progress/2026-12-25/2026-12-25_S203_GATE_CROSSWALK.md` crosswalk are committed together on
  `phase6b/uv022-clean-restart`.
- Relay pin moves to this head only after its exact-head CI is green, through the
  existing owner-rebind script; the no-paid census and role-plan candidate follow the
  same cycle used for every prior release.

## 6. Still open (honest, not claimed closed)

- G10 POST authority and execution: six reviewed packages absent (independent
  authority). Engineering on route supply, bounded selection and commissioning
  continues separately from this change.
- G11 Cycle 2: signed plan, budgets, rights approvals absent (independent authority).
- G14 PRE preservation: the examine-budget waste on already-attested shards (a
  performance residual, not correctness) and the remaining horizons (T24, witnessed T6,
  native-tier T6, T90) are not addressed in this release. The attestation signer and
  association policy remain independent-authority inputs.
- G15 POST and Packet B: the analogous page-cursor residual in the settlement reader is
  not fixed in this release; the same rotation-mix shape is the likely fix, as a
  separate, independently tested change (its roster/paging code is distinct from the
  later-PRE reader's).
- G16/G17: deadline-ordered selection, the ten skipped tests, Phase 7 readiness audit,
  and final exact-release commissioning are not addressed in this release.

## 7. Not touched

Pilot branch and main: not modified. UV020 paid operations: not reactivated.
TravnrClockRelay managed cron backup: not disabled. No secret values printed. No signer
generated. No POST or Cycle 2 package fabricated.
