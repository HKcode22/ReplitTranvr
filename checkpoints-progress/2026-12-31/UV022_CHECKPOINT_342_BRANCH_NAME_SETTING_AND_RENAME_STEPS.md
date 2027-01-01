# UV022 checkpoint 342: the branch name is one setting; steps to rename it

Written Dec 31, 2026, 7:25 PM Pacific (Jan 1 03:25 UTC). Follows checkpoint 341. The owner asked for the
production branch to be renamed to `phase6b/data-collection`, and agreed the version rule in item 172:
releases are UV022-R<number>; UV023 starts on the same branch only when a change to the signed rules or the
database breaks older releases or records.

## Found

- The name was written out in 94 files, 271 lines. No signed package, role plan, SQL or server file holds it,
  so a rename breaks no signature and no stored record.
- One outside gate holds it: the `phase6-protected-runtime` environment allows `main` and
  `phase6b/uv022-clean-restart` only.
- The relay held it in its code.

## Release 138 (written and tested, not released)

- `config/phase6b/release-branch.json` is the one setting. Scripts read it.
- GitHub workflow files cannot read a file, so `scripts/uv022-rename-release-branch.mjs` rewrites them and the
  tests; `tests/uv022-release-branch.test.mjs` fails if any disagrees.
- Trial rename to `phase6b/data-collection`: node tests 1745 pass, 0 fail; producer tests 291 pass. Reverted.
- The cycle count report has a new `overdue` column: cutoff passed, not kept, not marked missed or quarantined.
- Relay: TravnrClockRelay pull 59 reads `TRAVNR_UV022_BRANCH`; unset keeps today's branch. 354 tests pass.

## Rename steps, in order, only while nothing is being collected

1. Release 138 under the old name and read one clean wake.
2. Merge relay pull 59 and move the relay pin.
3. Run the rename command, test, and push the result as the new branch. The old branch stays.
4. Owner approval needed: add `phase6b/data-collection` to the environment's allowed branches.
5. Move the code pin and role plan, then set `TRAVNR_UV022_BRANCH` and the approved commit in the relay.
6. Read a wake, a worker run and a database report from the new branch. Only then remove the old name from the
   environment, and update the scheduled checks.

To go back: set `TRAVNR_UV022_BRANCH` to empty and the approved commit to the old branch head.
