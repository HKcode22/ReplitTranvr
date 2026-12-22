# UV022 — retention receipts must prove an unbroken deletion chain; deployment boundary (December 20, 2026 Pacific)

**Source:** `phase6b/uv022-clean-restart`, parent `f6e25b07eee9ae44ec75b1b1d03a3cb0b71adf52`. Before this repair, [exact parent CI #50704435452](https://github.com/HKcode22/ReplitTranvr/actions/runs/50704435452) passed **all four** jobs (Node regression, disposable PG16, authentic PG16 contracts, complete-main). This checkpoint's successor SHA and exact-head CI must be independently checked after the commit; do not infer a pass from the parent.

## Inspected production evidence

Existing main remains `7c17d960b1188ae5ef48dc0cb3021007d9402016`. [Real retention run #50702197562](https://github.com/HKcode22/ReplitTranvr/actions/runs/50702197562), primary job `156453421304`, completed **failure**: primary original scan reported zero currently due; private expiry read **230 overdue packets**, physically deleted two batches **128 + 102**, and read back zero due. Phase7 expiry job `156453420985` succeeded with zero due. The failure is an actual deadline incident even though SQL committed; backup/PITR and future timeliness remain unproved. Historical prior primary original deadline miss, F015/W015/H015, F048 and C010 remain recorded. Do not replay paid/source originals or redo successful deletion.

## Actual engineering repair (same I422/T419 scope)

The read-only existing retention receipt audit previously treated any final zero-due private aggregate plus individually acknowledged receipts as verified, without proving that the receipts formed a complete, contiguous chain from the original due census. A missing second receipt (e.g., 128 committed and 102 remaining) could still present `verifiedReadback: true`. It now reconciles **before count → acknowledged batch counts → each reported remaining due → final zero**, refusing missing batches, contradictions, zero-progress batches and impossible overshoots; allows empty receipts only for an initial zero due census. Primary original proof also refuses to claim a deletion when initial eligible originals were nonzero but no acknowledged deletion receipt exists. New regressions cover positive real 230 case, tampered/truncated chain, impossible counts and zero-due cases. This improves evidence integrity, **not retention execution cadence**.

The patch touches only the authorized clean source branch's read-only audit and tests plus this checkpoint and canonical release-record manifest pin. No provider call, production DB write, workflow dispatch, new database, new scheduler, role grants, main/pilot/relay mutation, paid GO or deployment.

## Deployment / science truth

- **A:** Parent code candidate 4/4 CI green. Recheck the new exact-head run before declaring this patch verified. Full-main additive integration tree must be re-read from that run's artifact, not guessed.
- **B:** Actual protected role/actor plan was not configured in the previous owner Replit read-only review; approved scoped role catalog, current signed prospective scope, rights/budget/STOP, exact main integration/pins and future retention/backup deadline assurances remain actual commissioning work. Existing Replit PostgreSQL stays the only database.
- **C:** Genuine new original SOURCE/PRE/POST receipts, 16 source-backed features, physical labels, Stage14 and Phase7 scientific acceptance only arise after lawful prospective operation; never require them as an additional pre-launch code gate.

The release is NOT yet deployed or scientifically accepted. Do not mistake this stronger log projector or retrospective SQL deletion for proven future retention SLA.
