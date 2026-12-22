# Pilot repository — real physical file locations

The owner rejected generated shortcut trees. The original `00-PILOT-WORKSPACE/` and `PILOT/` navigation folders have been removed from the current `pilot` branch. These had 83 generated links/pages, not original scientific code.

## Open the actual folder you need

| Existing folder | What belongs there |
|---|---|
| [checkpoints-progress](../checkpoints-progress/README.md) | Immutable dated progress reports (unchanged) |
| [docs](README.md) | Beginner guides, audit and product documents (unchanged) |
| [examples](../examples/README.md) | Synthetic mailbox, bookings and fixtures (unchanged) |
| [governance](../governance/README.md) | Standards, TIERS and original-source path relocation map |
| [models](../models/README.md) | Saved model generations and manifest/weights (unchanged) |
| [reports](../reports/README.md) | Actual experiment JSON, logs, result summaries and grades |
| [research](../research/README.md) | **Flat folder** of research, model cards, Round2 notes and study design — no nested code/results folders |
| [scripts](../scripts/README.md) | Original executables, with distinct archival `combined-history` and `combined-round2` sources |
| [server](../server/README.md) | Booking, ML, live, demo, UI and their serving code (unchanged) |
| [tests](../tests/README.md) | Automated validation (unchanged) |
| [data](../data/README.md) | The two existing original team-derived FAA Parquet files |
| [.github/workflows](../.github/workflows/README.md) | Existing CI automation (unchanged location) |

## Genuine 1-to-1 source preservation, not extra links

A [machine-validated original-to-new path map](../governance/PILOT_RESEARCH_RELOCATION_MANIFEST.json) records the **192 original research files**, their historical Git paths, current paths, original blob SHAs and executable bits. All executable code, numerical science results, test artifacts, grades and FAA Parquet files retain their original Git blob bytes. Seven historical Markdown files have their original SHA pinned separately and their newly repaired navigation links/current SHA in the manifest. There are **no remaining nested `research/model-showdown/` folders**. The immutable prior checkpoints correctly describe the historical old paths and their Git SHAs; do not edit historical checkpoint evidence to pretend their filesystem looked this way at the time.

The similar `train_combined.py` / `compact_lgbm.py` versions are **different files**, not duplicative copies; they now live under `scripts/combined-history/` and `scripts/combined-round2/`. Genuine byte-identical saved model assets under `models/combined/v2/` and `v3/` remain independently addressable because manifests refer to both versions. Read [exact original team lineage](ROUND2_COMBINED_SOURCE_LINEAGE.md).

## Auditing

```bash
npm run repo:audit   # verify all 1,136 original path identities or source-hash-preserving moves
npm run repo:layout  # reject shortcut projects, nested research, changed or missing relocated blobs
npm run repo:rounds  # first/second generation original Git SHA and V1/V2/V3 provenance
npm run repo:names   # compare actual same-basename Git content, not only filenames
npm test             # regression tests
```

**If GitHub looks newer than Replit**, the checkout is separate; use the [safe local-only divergence procedure](REPLIT_MISSING_SCRIPTS_RECOVERY.md) rather than deleting, resetting or force-pulling local commits.

## Real physical reorganization verification (December 21 Pacific)

The [exact-head GitHub offline run #50998721494](https://github.com/HKcode22/ReplitTranvr/actions/runs/50998721494) passed **464/464 tests**, checking all 1,136 original baseline source identities, all 192 original-to-new file locations, 185 still-byte-identical code/data/results files, seven documented archival Markdown link-only repairs and 83 removed generated workspace aliases. The real `research/` directory now has **no nested folders**. Older README statements about symlink aliases belong to historical commits, not the current branch layout. This is an engineering organization acceptance, **not** customer model/TravelPlex operational readiness. Owner's local Replit Shell checkout is still separate until it runs [the non-destructive local divergence recovery](REPLIT_MISSING_SCRIPTS_RECOVERY.md).
