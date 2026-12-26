# S273 — batch: G14-2 inventory, G15-3 assembler, G17-2 catches, G17-5 by reference (Dec 26 UTC)

- G14-2: T24, T6, T90 PRE paths each have code and passing tests (file list in master plan).
- G15-3: `scripts/uv022-owner-settlement-scope-assemble.mjs` builds the four protected POST values from owner-supplied
  content and self-verifies with `readValidatedPostSettlementScope`; refuses shared signers, missing SOURCE-reviewer
  forbids, bad windows and bad code SHA. 2 tests. It invents no policy content.
- G17-2: all 14 baseline empty catches reviewed. Cleanup, rollback, release and best-effort reporting, plus one
  fail-closed path (`production.mjs` enrollment clock: a swallowed error falls to `uncertain++; break`).
- G17-5: recurrence mapping already lives in the three TIERS registers and is enforced by existing verifier and
  tests; closed by reference. G17-3 moved to commissioning register D-6 (needs collected data).
- Correction: earlier checkpoint S270 said the policy text was absent; S254 had already fixed the conditional-policy
  document. What is truly absent is only the Packet B review set (register D-3).
