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

## Dec 4 22:21 PST — protected V0122 and V0116 successor evidence

Current target main at evidence capture: `044c2b8acb8e9d3b39d056c15995864884f41f6d`. Primary scope is the 23 P0/P1 scientific F families; the 13 remaining operational families are deferred except for direct scientific dependencies. This appendix does not supersede the older snapshot's historical facts.

- F042/I211/T208 (also scoped F007/F011/F048): PR [#1041](https://github.com/HKcode22/ReplitTranvr/pull/1041), exact head `bef8d6cec80200aa53056c745c4db520fa471fab`, 12 returned PR workflows passed; actual restricted owner PG16 [13/13](https://github.com/HKcode22/ReplitTranvr/actions/runs/47487007844/job/145570867896) with V0122 atomic installation, grant recovery and no-replay acceptance marker. Merged main `0ea17ebb3186f7d0f7d690c92a497774f817d1ab`. Protected [run 47487847857](https://github.com/HKcode22/ReplitTranvr/actions/runs/47487847857/job/145573578333) completed both jobs, verified existing V0115, installed V0122 and its exact reader grant, and independently reconnected for fresh exact catalog readback. Scoped V0122 adoption is deployed and verified, not a full family closure.
- F042/F018 (also scoped F011/F048): PR [#1042](https://github.com/HKcode22/ReplitTranvr/pull/1042), exact successor head `a580bcd1df22ac39a09c6886b957aa854dd45994`, eight returned PR workflows passed. Actual V0116 restricted owner/settlement PG16 [16/16, zero skips](https://github.com/HKcode22/ReplitTranvr/actions/runs/47487899795/job/145573708993). Merged main `044c2b8acb8e9d3b39d056c15995864884f41f6d`. Protected [run 47488471790](https://github.com/HKcode22/ReplitTranvr/actions/runs/47488471790/job/145575535940) completed both jobs; before and final status V0116_INSTALLED_EXACT_NO_GO, schemaDdlCommitted=false, exact preserved catalog digest verified. No repeated DDL. Scoped V0116 adoption verified, not a full family closure.
- F033/F060/S024 (also scoped F008): recover the earlier successful V0125 protected [owner readback](https://github.com/HKcode22/ReplitTranvr/actions/runs/47481139510/job/145552165433) and separate [restricted readback](https://github.com/HKcode22/ReplitTranvr/actions/runs/47481139516/job/145552113037) on ancestor `280ea64f6530de216ca9e9bb6bada8c155026a5e`. Both returned explicit success markers. Same-head actual queued T24/Stage14/independent witness/ACK [PG16 regression](https://github.com/HKcode22/ReplitTranvr/actions/runs/47481139516/job/145552112820) passed 7 tests, 3 skipped. Target comparison through current main shows no changed timing migration or corresponding witness workflow. Do not reinstall V0125. Separate draft PR #1030 channel-binding correction is not deployed; no claim of full F033/F060 engineering closure or prospective profile activation.

Both new protected adoption receipts report zero provider calls, zero study-data writes and no paid authority granted. The prior integrated conditional commissioning failed at RESTRICTED_READERS_DB_FUNCTION; the next verification is the existing verify-only commissioning workflow on the exact current main. Its fresh result is not yet established. Replit application publication, actual prospective scientific evidence, and the final engineering disposition of all 23 families remain separate. The 24 closed / 36 NOT_CLOSED family counts remain unchanged. This evidence is recorded on the existing documentation candidate, not yet merged into the canonical main register.
