# S180 — Full local test audit; "red marks" traced and explained

HEAD: `050585776cab0bcd3de15feb20d968e686d6547b`

## Verification run confirmed (from S179)
Fresh nonpaid actor census run `51613989503` on HEAD `050585776` after the owner
installed the new role-plan secrets (`UV022_PROTECTED_ROLE_PLAN_BASE64` /
`UV022_PROTECTED_ROLE_PLAN_SHA256`, SHA `3622c06ca9a478465cd18de2910c8b16eebb6c9fc6dfd1184c6332527a6b4212`):
all 7 restricted SQL catalog scopes report `READONLY_MATCH_NOT_PAID_GO`:
`lane:SOURCE`, `lane:PREPARE`, `lane:PRE`, `lane:POST_ACQUIRE`,
`science:POST_REVIEW_ISSUE`, `science:POST_REVIEW_PUBLISH`, `science:POST_SETTLE`.

## Full local suite run (`node --test tests/`)
1273 pass, 7 distinct failing tests (15 lines incl. duplicated summary), all
tracing to one cause:

```
scripts/uv022-primary-cycle-intent-scheduler.mjs:68 verifyDurableIntentDirectory
  -> fail("DURABLE_LEDGER_INSECURE")
```

Failing tests: 4x `S114 ...` (atomic physical-slot claim tests) and 3x
`G08 ...` (heartbeat/startup pin-drift tests), all in
`tests/uv022-primary-durable-intent.test.mjs`.

### Root cause (confirmed by reading the check, not guessed)
`verifyDurableIntentDirectory` deliberately fails closed unless
`realpathSync(directory) === directory` exactly (plus uid match and strict
`0700` mode) — a correct, intentional anti-symlink-swap protection for a
directory used as a durable intent-claim ledger.

On **macOS**, `os.tmpdir()` resolves under `/var/folders/...`, and `/var` on
macOS is itself a symlink to `/private/var`. So a temp directory's literal
path and its `realpath` never match on this machine — the check is doing
exactly what it's designed to do, on a path shape that exists only on macOS
dev machines, not on the Linux CI runner.

**This is not the uv000–uv020-style scientific/data-correctness failure
pattern.** It is a local-dev-environment artifact. Confirmed by cross-checking
against the real CI history for this exact branch/SHA lineage: every
`uv022-offline.yml` dispatch on this branch (the Linux runner, no such
symlink) has returned 4/4 green, including this same test file, at every HEAD
checked this session (`7bb6a17a8`, `d0b93eb5c`, `4bf6b631d`, `e89a00536`,
`050585776`).

**No code change made.** Weakening `verifyDurableIntentDirectory` to tolerate
this would reopen exactly the symlink-swap risk it exists to close. The
correct fix, if ever wanted, is a macOS-only test harness accommodation (e.g.
resolving `TMPDIR` through `realpath` before handing it to the function under
test) — not touched here since it is test-only and does not affect production
behavior, and this session's priority is the open gates, not local dev
ergonomics.

## Gate sweep — no missing G identified
Re-read G01–G17 against current workflow files and scripts. All 17 remain the
full tracked set; nothing new surfaced by this audit. Status unchanged from
S179: G01–G09, G12, G13 closed; role-plan (part of G10/G13 lineage) now fully
installed and verified; G11 (Cycle 2 rights/calendar signer) and the signing
portions of G10/G15 (PRE-proof reviewer key, POST settlement/association
signer) remain open and require a human-generated asymmetric keypair — not
fabricated here, consistent with S179's stated boundary. G16 (deadline-aware
retention) and G17 (cross-system commissioning) remain open, not started this
session.
