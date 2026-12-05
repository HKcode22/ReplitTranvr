# Dec 4 final F-tier reconciliation

**Snapshot time:** Dec 4, 2026, 18:53 PST (`2026-12-05T02:53:00Z`).

**Owner-directed scope:** final F-tier recovery only. Keep paid collection disarmed; no Replit application/receiver republishing; no Codex or Replit AI Agent use.

## Exact source and test evidence

- Target `main`: `c39c84fdba92ac6839af2e72ba2e9c55a43a7876` (reconfirmed with `git ls-remote`). Relay `main`: `1cd8e68c32c2f7ab9c470d4e9ee0c6027d6768b3` (reconfirmed with `git ls-remote`).
- PR #1017 exact head `0cecf46e4f047b8b147711ad56574dbd4a3389af`: 39 hosted checks passed, 23 authorization-gated skips, no failures. Existing full offline evidence: 4,964 passed, 282 gated skips, 665 test files.
- F007 standalone PRE-to-custody/upstream chain: exact PG16 job 145435740005 passed 13/13, including original signed custody, queue enrollment, Stage14 PRE, Packet B, independent ACK and same-original pre-watermark POST planning. The live caller is `runP6NativeLaterRuntime` -> `resolveP7ConditionalPublicationPage` -> `publishStandaloneT6PreReviews`; the handoff sequences independent review, PRE issuance, and custody publication. The separate local-role socket regression covers order and no-replay.
- F007 protected POST receiver/settlement: exact PG16 job 145476595225 passed 16/16, including the `a7277cef` fresh receiver-clock correction. Its earlier `CODE_COMPLETE_TEST_PENDING` marker is superseded for this code/test scope.
- Existing PG16.16 owner-shell read-only catalog inspection used TLS `verify-full` and found V0123, V0124, V0125 functions/objects, trigger hooks and restricted actor ACLs. The profile table has zero rows by V0123 design; transaction rolled back, no DB writes. `PRODUCTION_DEPLOYED` applies to schema/catalog/ACL only. No profile admission or feature invocation occurred.

## Operational evidence and limitations

- Current-main retention run 47462206630 succeeded in both jobs with zero due/provider calls/DB writes; its own receipt reports `backupOrPitrVerified=false` and `completeRetentionDeploymentVerified=false`. F015 managed backup/PITR controls are not exposed through the external `DATABASE_URL` SQL endpoint or Replit database panel; no destructive restore or provider was used.
- Current-main Stage31 run 47462786213 passed three read-only nonpaid worker SQL sessions with zero provider FIDS GETs and zero writes.
- Relay audit 47461049880 logged HTTP 403 from its unauthenticated public target Actions metadata GET, but not the body or rate-limit headers. Same-code run 47462001075 completed with zero unresolved rows. The 403 was not persistent on that rerun; its exact server-side subcause is unrecoverable from the retained log. No credentials or permissions were broadened.
- `git ls-remote` reconfirmed both main pins; no Replit publication, paid request, timing-profile insertion, or production DB write occurred.

## F-family disposition

The canonical matrix remains 60 rows: 24 existing family closures and 36 `NOT_CLOSED` dispositions (13 operational, 23 scientific). The reviewed evidence closes tested engineering scopes, including the F007 standalone issuer/custody and receiver-clock scopes, without changing family-level closure status. Production deployment is recorded only for observed execution or live catalog/ACL evidence. Protected feature execution and prospective scientific acceptance remain distinct. F015 backup/PITR controls, the exact historical 403 subcause, genuine original post-watermark outcome/settlement, and future prospective evidence remain unresolved on their external/evidence axes. No historical or scientific data was reconstructed.

## Candidate and next action

The documentation candidate remains draft PR #1018, based on target `main` above. This checkpoint records the source/evidence baseline and the F007 reconciliation; no merge, draft promotion, Codex review, Replit publication, paid action, or production mutation was performed. Existing exact test results were reused; only repository documentation/status validation is required for this evidence update.
