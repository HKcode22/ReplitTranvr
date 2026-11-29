# Current conditional POST public activation readback

Read-only GitHub API inspection on November29 after the actor-scope repair found:

- Repository `P6_CONDITIONAL_POST_RECEIPTS_APPROVED=1`, updated `2026-11-28T23:16:54Z`.
- Repository `P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256=9a2989939b0127da7ce725510d3405872fb56b590676e126cf604ce379e6dfaf`, updated `2026-11-28T23:16:50Z`.
- Neither variable is present in `phase6-protected-runtime` environment variables, so no public environment override was observed.

The commitment exactly matches the original preserved [commissioning receipt](../reports/2026-11-28_conditional_commission_46200740736.json), run46200740736, observed23:16:36.015Z. Its policy interval is November29 02:45Z through December27 04:00:00.001Z. The receipt's policy is effective at this observation. This supersedes the earlier statement that current public activation is unknown; the historical22:18Z ABSENT audit remains accurate for that earlier clock.

This establishes current public activation matching the preserved protected commissioning artifact. It does not establish present protected secret contents, fresh restricted actor readiness, genuine SOURCE/PRE/Packet B/POST, current account balance, or the private owner intent/ACK association. It grants no new dispatch and does not reconstruct missing journals. All six scientific P0 remain open.

Day8 integration consequence: inspect/reuse this existing active policy with its original exact commitment and validity interval. Do not treat the missing Day5 journal tree as proof of no activation, and do not repeat commissioning merely to obtain a new local receipt. The existing consolidated runner's predecessor-journal-dependent fresh commissioning path cannot simply be redirected to a new Day8 directory. A read-only active-policy admission path must independently bind the actual protected policy, exact reviewed main/runtime and current actors, preserving original SOURCE child checks, signed Day8 preparation/draw, budget/STOP and no replay.

No repository variable, protected secret, database, provider account, deployment or paid route was mutated by this readback. No new F/I/T/C ID or family closure is assigned to an evidence update.

Implementation preparation: extracted the existing completed protected-workflow verification into `observeConditionalOwnerWorkflow`. The existing dispatcher delegates to the same verifier and preserves its own actual dispatch count. The observation path checks completed successful exact run, actual job/steps, original artifact identity/ZIP, receipt, final run and current pause/main guard. It performs only GET requests and returns zero dispatches; it creates no journal or activation. This is reusable verification for the active-policy handoff, not a new Day8 runner or authorization. Commissioning/POST tests passed221/221 with `TMPDIR=/private/tmp`; the default Mac symlinked temporary directory triggered the pre-existing strict predecessor-directory check in fresh-commission fixtures. No production execution occurred.
