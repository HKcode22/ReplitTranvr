# S210 — A-prime durable eligibility: implementation spec, not yet implemented

Date: 2026-12-25, about 09:30 UTC. This is a specification for the next session with real database
access, not a migration. No SQL in this checkpoint is installed anywhere.

## 1. Why this isn't written as a migration tonight

The S203 crosswalk already chose this design (member-key column + anti-join selector) over a pure
read-only SQL selector (rejected: can't reproduce `canonicalResearchBytes` in SQL) and a persistent
watermark (rejected: starves late arrivals). What's new tonight: I went to actually write the migration and
confirmed the two tables it touches - `phase7_private.pre_fragment_v39` and `clean.phase5_cd_pre_task_v39`
- have no `CREATE TABLE` anywhere in this repo's `migrations/` tree. They're used constantly (see
`migrations/staged/V0131__phase7_detached_t6_pre_attestation_read_v39.sql` for one example query against
both), which confirms they exist in the real database, but their exact current column list, types, and
constraints come from an earlier phase not tracked in this checkout. Writing `ALTER TABLE ADD COLUMN`
against a table I can't see the real structure of is a guess, not engineering, for a live production
database - a materially different risk than a wrong test file, which CI catches and a revert fixes with no
lasting effect.

## 2. What is needed to unblock this, concretely

Read-only, zero-risk, from whoever has `psql` (or equivalent) access to the real database:

```sql
\d phase7_private.pre_fragment_v39
\d clean.phase5_cd_pre_task_v39
```

Paste the output (or run it and hand me the result) and the actual migration can be written correctly
instead of guessed.

## 3. The implementation spec, so the next step is exact, not vague

**Schema change** (two `ALTER TABLE ... ADD COLUMN`, both nullable, both additive - no rewrite of existing
rows, no constraint on existing data, reversible by `DROP COLUMN`):
- `phase7_private.pre_fragment_v39.member_key_sha256 text` - the `researchDigest(p)` (profile digest) of
  the enrollment packet, computed by the application at write time (`packet.mjs:55`'s `researchDigest`),
  stored as a plain hex SHA-256, matching the `^[a-f0-9]{64}$` pattern already used everywhere else in this
  codebase for digest columns (see `V0131`'s `p_protocol`/`p_task` checks for the convention).
- The real attestation table (name TBD until its actual structure is confirmed - the crosswalk calls it
  "the attestation row"; `clean.phase5_cd_pre_task_v39` is the closest candidate seen in `V0131`, but this
  needs confirming, not assuming) gets the same `member_key_sha256 text`, populated identically, at the
  point a member is verified.

**Backfill** (bounded, owner-approved, run once): for every existing row in both tables where
`member_key_sha256 IS NULL`, recompute `researchDigest(p)` from the stored packet bytes already in the row
(not from anywhere else) and `UPDATE` it in. Bounded by `LIMIT`/batch, same pattern as every other bounded
job in this codebase (see the `LIMIT 2` in `V0131`). Needs an owner-run, independently reviewed script, not
an automatic migration step - the crosswalk already said this.

**Selector** (the actual starvation fix, G14/G15): replace the cursor/rotation-based pick with:

```sql
SELECT ... FROM phase7_private.pre_fragment_v39 f
WHERE NOT EXISTS (
  SELECT 1 FROM <attestation_table> a
  WHERE a.member_key_sha256 = f.member_key_sha256 AND a.state = 'VERIFIED_ON_TIME'
)
ORDER BY <deadline column> ASC
LIMIT <bounded>
```

No cursor, no stored position, no ordering dependence - a late-arriving member with any key value is
included on its very next read, because exclusion is by verified-or-not, not by position. This is strictly
better than S203/S209's rotation-based mitigation: it removes the problem (re-examining already-verified
work) instead of statistically de-prioritizing it. S203/S209 remain in place as the mitigation for every
other selector this doesn't yet cover (T24, POST settlement) until they get the same treatment.

**Tests required before any install**: a native PG16 test (same pattern as the existing
`pg16-authentic-sql-contracts` job) proving: a verified member is excluded on the next selection; an
unverified member, however old, is still selected; a late-arriving member with a deadline before already-
examined members is selected on the very next read, not after a full rotation; the backfill script is
idempotent (running it twice does not change the result of running it once).

**Review and install gate**: same pattern as the role-plan install used all session - this is independent-
SQL-review territory (explicitly, per the crosswalk: "an independent reviewer should not accept [a
reproduction of canonicalResearchBytes in SQL] as an exclusion key," hence why this design avoids that
entirely, but the migration itself should still be reviewed before any owner install, same as the role
plan).

## 4. Scope note

This is one selector (the later-PRE / T24 shard rotation this session already patched with S203/S205/S209).
G15's POST settlement cursor (S204) has the same shape and the same fix applies, once the real column
names for its own tables are confirmed the same way. Not attempted here for the same reason.

## 5. Status

G14 P0-C: still open at the "real" fix. S203/S205/S209 remain the accepted interim mitigation (no permanent
starvation, modest deadline bias) until this is implemented against the real schema. Not reopened,
not weakened, not replaced by guesswork tonight.
