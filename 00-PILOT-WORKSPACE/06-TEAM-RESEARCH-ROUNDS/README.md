# TEAM RESEARCH ROUNDS

These confusingly repeated 'round2', 'combined', and 'v2/v3' directories are NOT all duplicate files. They are different original scripts, input rounds, frozen results, and versioned artifacts. Navigate through distinct names here.

Everything linked below remains at exactly its original repository path, with its same content and Git identity. These are navigable symlinks, not duplicated files.

| Organized label | Original canonical path |
|---|---|
| [00-team-round-history-and-originals](00-team-round-history-and-originals) | `research/model-showdown` |
| [01-first-generation-trainer.py](01-first-generation-trainer.py) | `research/model-showdown/scripts/train_combined.py` |
| [02-second-generation-trainer.py](02-second-generation-trainer.py) | `research/model-showdown/scripts/round2/train_combined.py` |
| [03-original-baseline-research-code](03-original-baseline-research-code) | `research/model-showdown/scripts` |
| [04-round-2-v2v3-training-code](04-round-2-v2v3-training-code) | `research/model-showdown/scripts/round2` |
| [05-round-2-research-notes](05-round-2-research-notes) | `research/model-showdown/round2` |
| [06-round-2-original-FAA-data](06-round-2-original-FAA-data) | `research/model-showdown/round2/data` |
| [07-round-2-experiment-results](07-round-2-experiment-results) | `research/model-showdown/round2/results` |
| [08-earlier-dev-rounds](08-earlier-dev-rounds) | `research/model-showdown/results/dev-rounds` |
| [09-first-sealed-2026-original-results](09-first-sealed-2026-original-results) | `research/model-showdown/round2/results/sealed-apr-jun-2026` |
| [10-v3-sealed-2026-original-results](10-v3-sealed-2026-original-results) | `research/model-showdown/round2/results/sealed-v3-apr-jun-2026` |
| [11-original-combined-v1](11-original-combined-v1) | `models/combined/v1` |
| [12-FAA-augmented-combined-v2](12-FAA-augmented-combined-v2) | `models/combined/v2` |
| [13-inbound-aircraft-combined-v3](13-inbound-aircraft-combined-v3) | `models/combined/v3` |

## The repeated Round 2 / combined names mean DIFFERENT things

- `research/model-showdown/round2/` = **round-2 investigation documents, original source data and graded results**. It is NOT the Python trainer package.
- `research/model-showdown/scripts/round2/` = **second-generation source code and experiment harnesses**. The trainer here differs from `research/model-showdown/scripts/train_combined.py` (first-generation training).
- `research/model-showdown/results/dev-rounds/` = **earlier-round result snapshots**. This is not the same data as second-generation sealed April–June 2026 final evaluation.
- `models/combined/v1`, `/v2`, `/v3` = **fitted, saved model versions**, not new copies of the scripts. V3's 24-hour components explicitly reuse V2-original weights; these exact-content duplicates were measured by Git SHA and preserved.

The [original version manifests](../../models/combined/README.md) and [SHA duplicate audit](../../docs/DUPLICATE_FILE_AUDIT.md) explain why apparent duplicate names must not be deleted.



## Verified exact original source and model-version SHA comparison

[Original SHA-verified Round2 vs combined v1/v2/v3 audit](../../docs/ROUND2_COMBINED_SOURCE_LINEAGE.md) demonstrates distinct first-/second-generation trainer code and exact reused V2/V3 24-hour binary+metadata blobs. No model or source was deduplicated, removed, or replaced.
