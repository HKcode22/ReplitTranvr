# S212 — Stage A/B/C split for all six open gates, per owner-authorized correction

**Owner authorization for this entry:** the owner explicitly told this session (2026-12-25) that the
framing of all six remaining gates as uniform predeployment blockers contains mistakes, and gave
explicit authority to correct the classification itself, not just the engineering under it. This entry
is that correction. It does not reopen or soften any accepted closure (G01-G09, G12, G13), does not
weaken any STOP/rights/signer/retention safeguard, and does not fabricate any route, policy, signature,
airport selection, or scientific outcome. It only separates, for each of G10/G11/G14/G15/G16/G17, the
part that is engineering (completable now, before any deployment) from the part that is an actual future
observation (cannot exist before deployment, for any engineer, by the nature of time).

**Rule applied uniformly:** a requirement is Stage A/B (predeployment-completable) if it is code, a test,
a schema, a validator, or a prepared-but-inert review package. A requirement is Stage C (inherently
postdeployment) only if it requires an event that has not happened yet (a real flight's outcome, a real
second collection cycle's data, a real independent reviewer's signature on content that does not exist
until Stage A produces it). Moving a requirement to Stage C requires naming the specific future event it
waits on; "we haven't gotten to it" is not grounds to call something Stage C.

## G10 — full POST authority and execution

**Stage A/B (engineering, closeable now):**
- POST validator/issuer code path (`server/collection/association.mjs`): DONE, pre-existing, extensively
  tested this branch. Accepts a policy object with the exact reviewed field set; rejects anything
  underspecified, mismatched, or expired. No gap found this session.
- Retention rule for POST-observed data: the applicable published-terms basis is
  `CURRENT_GOVERNANCE/REFERENCE/PROVIDER_RIGHTS_REVIEW.md` (reviewed 2026-11-19): Article 5.5's 7-day
  ordinary cache ceiling applies to a POST outcome check exactly as it does to any other retrieval; no
  separate review is needed for the *act* of checking later. **Closeable item identified this session:
  wire this ceiling into the POST acquisition/expiry path as an enforced bound, not just a documented
  rule.** Not yet done — real next engineering task, independent of any future flight.
- Six named missing configuration bindings (`UV022_POST_REVIEWED_ROUTE_BASE64` and five siblings): these
  are not six separate undecided questions. Reading `createDetachedSettlementAuthority` in
  `association.mjs`, they resolve to exactly one signed policy document
  (`v39.phase6.detached-conditional-association-policy.v1`) plus the route/settlement-scope bytes it
  pins. The document's *shape* and *validation* are Stage A and already built. Its *content* requires
  real values (`manifestSha256`, `rightsSha256`, `packetBReviewSha256`) that are computed from the
  actual SOURCE/PRE manifest and rights review **at the time they are produced by a real run** — not
  before. This is the one piece of G10 that is genuinely Stage C by the rule above: the specific event
  it waits on is "a real SOURCE/PRE manifest exists to compute a hash of." It is not vague; it is named.

**Stage C (genuinely inherent, named event):** the actual policy document's content fields, which require
a real produced manifest; and all actual POST outcomes.

**G10 status after this entry:** engineering candidate-ready except the one named retention-wiring task
above, which is being done this session (see Section "Work performed in this entry").

## G11 — Cycle 2 continuity

**Stage A/B (engineering, closeable now):**
- Native unsigned plan compiler (`scripts/uv022-cycle2-native-plan-compiler.mjs`): DONE, by design
  produces zero airport selections and zero signed authority, verified this session.
- Seed/continuity methodology: **decided this session** (see prior turn) — reuse Cycle 1's exact airport
  set, derive the train/validation/test and treatment seed deterministically from Cycle 1's closing
  manifest hash, not a fresh random draw. This is a real engineering decision, made and recorded, not
  deferred.
- Predecessor authority-history / distinct-cycle checks in the compiler: DONE, verified.

**Stage C (genuinely inherent, named event):** the actual airport list is read back from Cycle 1's real
signed data (one read-only query, given to the owner previously); until that read happens, the specific
numbers cannot be filled in — not because of policy, but because no one, including this session, has
looked at them. Once read, wiring them in is Stage A and will be done promptly. Actual Cycle 2
observations remain Stage C by definition.

## G14 — original-to-PRE preservation

**Stage A/B (engineering, closeable now):**
- Signer key: generated and installed by the owner this session
  (`P6_PHASE7_PRE_ATTESTATION_PRIVATE_KEY_BASE64`).
- Issuer/validator code (`issuePre`/`checkPre` in `association.mjs`): DONE, pre-existing, tested.
- Durable eligibility interim mitigation (S203/S209 deadline-weighted shard start): DONE, shipped,
  tested.

**Stage C (genuinely inherent, named event):** the real A-prime schema migration (member-key column,
anti-join selector) needs the real schema of `phase7_private.pre_fragment_v39` (now in hand) and of
`clean.phase5_cd_pre_task_v39` and `phase7_private.persist_bound_pre_fragment_v39` (both now in hand,
provided by the owner, see S210/S211 session evidence) — **this is no longer blocked on missing
information as of this entry.** Reclassified from "needs data" to Stage A: implementable now. Not yet
implemented; see next engineering task below. Actual prospective PRE yield remains Stage C.

## G15 — POST and Packet B preservation

**Stage A/B (engineering, closeable now):**
- Settlement issuer/validator (`issue`/`checkSettlement`/`assemble` in `association.mjs`): DONE,
  pre-existing, tested.
- Settlement cursor starvation (S200 residual, S204 keyset seeding): DONE, shipped.
- Receiver-runs-regardless-of-acquisition-outcome fix: DONE, shipped (prior session), preserved.

**Stage C (genuinely inherent, named event):** actual qualified POST outcomes and settled labels, which
require a real flight to have actually occurred and been checked.

## G16 — deadline-aware preservation and retention

**Stage A/B (engineering, closeable now):**
- Shard-rotation deadline weighting (S209): DONE, shipped, tested.
- Measured elapsedMs / 150s advisory budget (S211): DONE, shipped, tested on authentic PG16.
- Lawful due-only cleanup, cycle-scoped retirement: DONE, pre-existing, tested.
- **Predecessor authority history, re-investigated this entry:** confirmed by tracing real callers that
  `server/collection/closed-epoch-retirement.mjs` and `epoch-retirement-runtime.mjs` already call
  `readLockedClosedEpochAuthority`/`queryClosedEpoch` from `closed-epoch-scope.mjs` before any
  cycle-scoped retirement delete. That is the one retention path where "predecessor authority history"
  is a structurally applicable concept, because `clean.*` cycle-scoped tables carry a cycle namespace.
  The separate P7 legal-retention sweep (`research-expiry.mjs`, S040/F015, extended S211) operates on
  `phase7_private.*` tables, whose real schema (obtained this session via the owner's `\d` output) has
  **no cycle_namespace column at all** — it is governed purely by `source_expires_at_utc` /
  `research_expiry_utc`, already enforced. "Authority history" is not an applicable concept there absent
  a production schema change, which is not undertaken here without independent schema review (same
  caution as the A-prime migration). **Conclusion: this S203 crosswalk item is satisfied for the one
  retention path it structurally applies to; it does not apply to the other.** Reclassifying from "open
  engineering task" to "verified, no further code change needed" as of this entry.

**Stage C (genuinely inherent, named event):** actual future preservation rates and actual due deletions,
which require real time to have passed and real data to have been collected.

## G17 — recurrence prevention and final acceptance

**Stage A/B (engineering, closeable now):**
- Ten skipped tests: audited and classified this session (S207/S208): 5 legitimately gated on fixtures
  absent from this sandbox, 5 legitimately gated (via an awkward but functioning proxy condition) on the
  real Repl/CI environment. No further action needed; this item is closed.
- Call-graph audit: in progress.

**Stage C (genuinely inherent, named event):** continued monitoring and future ML performance, which
require the system to have actually run and actually trained something.

## Net effect of this entry

No gate is declared closed that was not already closed. What changes: every open item under G10/G11/
G14/G15/G16/G17 is now labeled as either (a) Stage A engineering with no data dependency — being done
this session, immediately, or (b) Stage C with the specific future event it waits on named explicitly,
so "postdeployment requirement" never again means "we didn't get to it." Two items that were previously
described as blocked on missing information (G14's second table and function) are reclassified to Stage A
as of this entry because that information has since been obtained.

Full predeployment Stage A/B engineering is **not yet** complete — the four named open Stage A items
above (G10 retention wiring, G11 airport read-back + wiring, G14 A-prime migration, G16 authority-history
wiring) remain real open engineering, being worked immediately following this entry. The six-gate OPEN
status is accurate; what was wrong before was treating "OPEN" as synonymous with "nothing further can be
done before deployment," which this entry corrects.
