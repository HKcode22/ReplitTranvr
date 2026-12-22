# Open this folder in Replit — physically organized views of the existing pilot

**The original repository folders are preserved in place.** Each named item inside the numbered folders is a **Git-tracked Linux symbolic link** to the one existing source file/folder—not a duplicate, copy, physical move or deletion. This gives the Replit file explorer an organized directory tree without breaking any prior imports, saved model manifests, GitHub Actions or historical provenance.

**Why the old repository still looks crowded:** you must first update the local Replit checkout to branch `pilot` HEAD and open THIS new top-level folder, rather than exploring the old original root. The actual original source remains where code expects it. GitHub web may display a symbolic link as a shortcut rather than expanding a folder; the Replit/Linux workspace can traverse directory symlinks.

## Choose the area by what you're doing

- [01-DATA-SOURCES — Where the original public BTS flight rows, FAA source and weather lineage originate](01-DATA-SOURCES/README.md)
- [02-FEATURE-ENGINEERING — Historical features, issued weather, live as-of features and airport source clocks are separate; historical final BTS fields are not live T−2 receipts](02-FEATURE-ENGINEERING/README.md)
- [03-MODEL-TRAINING — Training research candidates, immutable original source comparison and saved model version bundles are distinct](03-MODEL-TRAINING/README.md)
- [04-TESTS-AND-CI — Fast offline tests, source integrity tests, run history and long expensive GitHub experiments](04-TESTS-AND-CI/README.md)
- [05-ADVISOR-DEMO — Fictional mailbox inputs, separate human advisor rules and public research dashboard](05-ADVISOR-DEMO/README.md)
- [06-TEAM-RESEARCH-ROUNDS — These confusingly repeated 'round2', 'combined', and 'v2/v3' directories are NOT all duplicate files](06-TEAM-RESEARCH-ROUNDS/README.md)
- [07-ORIGINAL-RESULTS — Original negative and positive reports must remain available under their actual historical file paths and original source references](07-ORIGINAL-RESULTS/README.md)
- [08-GOVERNANCE-AND-PROGRESS — The binding scientific rules, registered TIERS, original immutable dated checkpoints and the latest verified model limitations](08-GOVERNANCE-AND-PROGRESS/README.md)
- [09-REPLIT-OPERATIONS — This is the Replit checkout, preview and read-only navigation, NOT a new infrastructure/database or credential project](09-REPLIT-OPERATIONS/README.md)

### Why there are several original 'round2' and 'combined' folders

Read [the precise Round-2/v1/v2/v3 source and file-name distinction](06-TEAM-RESEARCH-ROUNDS/README.md). The first-generation trainer and second-generation trainer have different **Git SHA content**, even though their basenames are both `train_combined.py`. The v1/v2/v3 saved bundles have distinct original manifest versions; some v2/v3 24-hour bytes truly are identical but belong to different version-specific contracts. Nothing was discarded.

### Verify this view without touching original files

Run `npm run repo:layout` (checks the original targets and all non-deleting symlinks), `npm run repo:audit` (full Git inventory). Run only after local checkout has the current remote pilot commit.

**Research-only:** an organized workspace does not imply production-ready 2-hour predictions, valid original source receipt, customer rights, paid API approval or approved TravelPlex servicing.
