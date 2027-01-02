# UV022 checkpoint 359 — 9:22 PM re-audit: tracked node_modules, leakage rule, label-loss prevention

Written: 2027-01-01 21:40 Pacific.

## Audit claims checked
1. **"Waiter pinned to 589f3ec7, HEAD is 36ba6f9c."** The audit read checkpoint 357 text written before I re-pinned. The live waiter (`waiter-357.sh`) is pinned to `36ba6f9cd`; the older waiters were stopped. This commit moves HEAD again, so the waiter is re-pinned to the new HEAD (see the end of this note).
2. **"Tracked `node_modules` symlink to a Mac directory."** Confirmed. `36ba6f9cd` carries `node_modules` as a tracked symlink (mode 120000) to `/Users/hk/.uv022-release/uv022wt/node_modules`. Production `c4a0c2557` does not. Fixed: removed from the index (`git rm --cached`), file kept on disk, `.gitignore` already lists `node_modules/`. Leaving it would have shipped a broken link to production.
3. **"T90 must never feed a T6 model."** Agreed and now written into the design note as a causality rule (T6 may use T24 of the same flight, never T90). The current training script only reads 6-hour rows, so nothing leaks today. New item 215 requires a test before any multi-horizon model.

## Owner direction recorded
- Labels are lost to our own failures, so each cause gets a test, an alarm and a daily count: **item 214**.
- Unlabelled 24-hour and 90-minute rows are kept and used (unsupervised, self-supervised, self-training, and inherited labels under the Cycle 3 option): **item 216**.
- The multi-horizon design note stays in the checklist as item 210 and is linked from 215.
- Note on "tiers": the governance tier files are blob-pinned and are not edited. Items 214-216 carry the record instead.

## Checklist
Now 216 items: 119 done, 97 open. New: 214, 215, 216.

## Not done
No production change. The POST repair is still not live; release remains the 3:00 AM Pacific Jan 2 waiter after CI on this exact commit.
