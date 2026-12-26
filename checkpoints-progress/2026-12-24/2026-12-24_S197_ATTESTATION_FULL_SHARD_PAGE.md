# S197 — detached PRE attestation: full-shard page, handoff bound, open shard-fixation defect

Date: 2026-12-25 about 04:55 UTC (2026-12-24 about 20:55 PST). Deadline 2026-12-24 23:59 PST (= 07:59 UTC).
Baseline head: `5234c0e` (S196), native four-job CI run 51719384484 all success.
Protected pin `TRAVNR_UV022_APPROVED_BRANCH_SHA` still `165ffd7ba` (not changed here).

## 1. Defects verified in code

### 1a. Within-shard starvation (fixed here)

The protected attestation job requested `limit = 8` per wake. The later-PRE reader orders a shard's ready members by cutoff (`readProductionSignedLaterPreRoster`, `signed-day.mjs`). Already-attested members remain in the roster until their own `notAfter`, because the roster reader does not know attestation state. The reader's member cursor (`memberCursors`) is created per reader instance, and each protected wake is a new process. So every wake attested the same first eight members of a shard.

Fix: `limit` 8 → 96, the reader's own full-shard bound (`int(r.selected,0,96)`).

### 1b. Handoff byte bound would reject a full batch (fixed here)

The handoff bound in `scripts/uv022-pre-attest-execution.mjs` was `max=200000`. The association verifier caps one wire payload at 16000 bytes (`b64(w.payloadBase64,16000)`), i.e. 21336 base64 characters, plus a 64-byte signature. Ninety-six maximum-size wires need about 2.4 MB. Raising `limit` without raising `max` would have made large batches fail closed.

Fix: `max` → 4194304 (4 MiB). `tests/uv022-pre-attest-window-coverage.test.mjs` asserts `max >= 96 × (21336 + 88 + 4096)`.

### 1c. Shard fixation across wakes (NOT fixed; open, G14/G16)

This is the defect S196 called F2, described there incorrectly. Correction: day rotation is not the first-order problem; the reader's position state is.

In `makeLaterPreInput` (`signed-day.mjs` ~line 598) the reader keeps `previousDay` (undefined at construction), `previousShards` (empty Map) and `memberCursors` (empty Map) in its closure. Each protected wake constructs a new reader in a new process, so all three are empty. Then:

- Day choice (`signed-day.mjs` ~line 616): `prior=remaining.findIndex(x=>x.day===previousDay)` is -1, so the day is always `remaining[0]`, the earliest-deadline active day.
- Shard choice (`readSignedDay`, ~line 327): `afterShardIndex` is undefined, so `previous=-1` and the chosen shard is always `eligible[0]`.

Consequence: every protected wake reads the same first eligible shard of the same first active day. Other shards and days are not reached while that shard remains eligible. Raising the page size (1a) covers that one shard completely, but it cannot reach any other shard. Shards are eligible on roster state, not on attestation state.

The in-process rotation (`previousShards`, `memberCursors`) works correctly within one process. The defect is only the reset at process start.

Fix options, both changing the shared production reader and therefore needing independent review and hosted PG16 tests before any deployment:

1. Persist the rotation cursor (last day, last shard per day) in a protected store read at wake start and written after a verified issue. Smallest change, but it adds durable state to the attestation lane.
2. Filter already-verified packets (via `readArchivePresence`) before shard choice, so a shard whose live members are all attested is skipped. Stateless and more correct, but it changes `readSignedDay` selection, which production PRE execution also uses.

Not implemented in S197. The reasons are the shared-reader blast radius and the lack of a PG16 run or independent review inside the remaining window.

## 2. Change list (S197)

- `scripts/uv022-pre-attest-execution.mjs`: `limit` 96; `max` 4194304; comments with the reasons.
- `server/collection/signed-day.mjs`: exports `createLaterPreInputForVerification`, a seam to the unmodified `makeLaterPreInput` with an injected roster, for tests only. Production paths unchanged.
- `tests/uv022-pre-attest-window-coverage.test.mjs` (new, 5 tests):
  - test 1: an 8-slot page returns the same first members of a shard on every fresh reader (within-shard starvation);
  - test 2: a 96-slot page returns the full shard in one wake;
  - test 3: members after already-attested earliest members remain visible at 96;
  - test 4: the job declares `limit=96`;
  - test 5: the handoff bound admits 96 maximum-size wires.

No change to attestation decisions, admission, SQL, status values, exit codes, STOP handling or the 180-second job timer (`setTimeout(abort,180000)`).

## 3. Verification

- New and existing PRE attestation tests: 11 of 11 pass.
- Full local suite on the final tree: 1305 tests, 1295 pass, 0 fail, 10 skipped (`scratch_test_s197b.txt`, outside the repo).
- Not run locally: the authentic PG16 job and the protected job. These run on hosted CI for the new head.

## 4. Risks for the first owner run

- Duration: 96 members per wake against the 180-second abort timer. An abort fails closed (no handoff, status HOLD). If the first run aborts, record the measured duration and raise the timer as a separate change.
- Coverage: one shard per wake, the same shard every wake (section 1c). The 96 change does not fix that. Expect `NO_DUE_WORK` or partial coverage until 1c is fixed.
- The attestation can run only once the independently reviewed association policy exists (`UV022_POST_ASSOCIATION_POLICY_SHA256`). Without it the job fails closed before issue.

## 5. Gate status

No gate closed or reopened.

- G14: attestation coverage within a shard is fixed. Shard fixation (1c) is open. The independent signer is not generated here. T-24 and native-tier scope (S196 F1) is open.
- G16: 1c and the retention work (S172–S175) remain open.
- G10, G11, G15, G17: unchanged. See the owner runbook.

## 6. Owner path

`RUNBOOK_UV022_OWNER_S197.md` at the repository root. It derives the head at run time, so this checkpoint names no commit that a later commit would change.
