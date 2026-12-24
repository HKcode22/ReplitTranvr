# S178 — code-pin rebind executed; role-plan SHA mismatch surfaced (2026-12-24 PST)

## What ran
After two more documentation-only commits moved HEAD twice more (`d0b93eb5c` → `4bf6b631d`), each was
re-verified with a fresh exact-head offline CI dispatch before the relay pin followed it, per the no-stale-pin
rule. Final state: HEAD `4bf6b631d8bcd8a345fd39dba6912aab77b305b6`, offline CI 4/4 green (run 51607004511),
relay pin matches.

With exactly one uniquely-green four-job run on that HEAD, ran
`scripts/uv022-owner-rebind-branch-code-pins.sh`. It:
- Verified HEAD had exactly one green 4-job CI run (51607004511). PASS.
- Set `UV022_APPROVED_SOURCE_CODE_SHA` and `UV022_APPROVED_PRE_CODE_SHA` (protected-environment secrets)
  to `4bf6b631d…`.
- Dispatched the nonpaid actor census (`UV022_AUDIT_EXISTING_ACTORS_NO_PAID`): run **51607728343**, `success`.

## Census result
- `protected-branch-existing-actors-readonly` job: `success`.
- Top-level: `EXISTING_ACTOR_SESSION_CENSUS_NOT_PAID_GO`. SOURCE actor session:
  `EXISTING_RESTRICTED_ACTOR_SESSION_VERIFIED`, `existingEndpointPinMatched:true`. No writes, no paid call.
- **Optional independent exact-code SQL catalog audit refused every scope** (`lane:SOURCE`, `lane:PREPARE`,
  `lane:PRE`, `lane:POST_ACQUIRE`, `science:POST_REVIEW_ISSUE`, `science:POST_REVIEW_PUBLISH`,
  `science:POST_SETTLE`) with `UV022_OPERATOR_AUDIT_REFUSED REVIEWED_CODE_SHA_MISMATCH`.

## Why this is correct, not a bug
The rebind script only moves the two **SOURCE/PRE code-pin** secrets. The SQL catalog audit reads a
**separate** authority: the protected role plan (`UV022_PROTECTED_ROLE_PLAN_BASE64` /
`UV022_PROTECTED_ROLE_PLAN_SHA256`), which carries its own `reviewedCodeSha` field, independently signed
and installed. That plan still pins an older SHA. The audit step correctly fails closed rather than
reporting a false MATCH against new code it has not independently reviewed. This is NOT something the
code-pin rebind script is supposed to touch, and NOT something I can or should regenerate myself — the
role plan's `reviewedCodeSha` binding is exactly the kind of independent review authority this whole
governance register exists to require before paid admission.

## Net effect
- Branch is release-candidate verified at `4bf6b631d` (4/4 CI), relay pin correct, SOURCE/PRE code pins
  bound to it.
- The restricted SQL catalog (needed for any paid SOURCE/PRE/POST admission) remains on the prior
  reviewed role plan and will HOLD on every paid attempt at this SHA until the owner obtains a freshly
  reviewed role-plan package pinned to `4bf6b631d` (or whatever the live HEAD is when that review happens)
  and installs it as `UV022_PROTECTED_ROLE_PLAN_BASE64`/`_SHA256`. This is expected, fail-closed behavior,
  not a new defect, and not one I can close without that independent review.
- No paid SOURCE/PRE/POST calls occurred at any point in this session. No database write occurred.

## Still open
G10, G11, G14 (sweep still not wired), G15, G16, G17 — unchanged. The role-plan re-review above is a new,
concrete, named prerequisite for ANY future paid admission at the current HEAD, distinct from (but related
to) the absent POST authority packages already tracked in S176.
