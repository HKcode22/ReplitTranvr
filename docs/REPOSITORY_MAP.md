# Travnr pilot — one simple map of every important folder

**PREFERRED PLAIN-ENGLISH REPLIT EXPLORER: [PILOT/](../PILOT/README.md).** Open Data, Features, Models, Tests, Advisor, Team, Results, Governance and Replit without numbered labels. All nine are Git-tracked symlinks to existing original navigation and add **no copies**.\n\n**EARLIER physically navigable Replit explorer:** [00-PILOT-WORKSPACE/](../00-PILOT-WORKSPACE/README.md) provides nine grouped source folders and 63 Git mode-120000 symbolic links. Original `round2` code and research and model V1/V2/V3 are uniquely named. **No original files moved, deleted or copied.** [Why your Replit npm scripts are missing](REPLIT_MISSING_SCRIPTS_RECOVERY.md): local files are separate from remote GitHub.

**This is a non-destructive reorganization.** The branch is pilot, not main/UV022. Old paths are preserved for every executable, model version, scientific original, test and immutable checkpoint. Creating duplicate copies or Git renames would violate the explicit no-deletion instruction and break imports or Actions path filters.

## Find the right place immediately

| I want to... | The original authoritative folder/file |
|---|---|
| Learn the pipeline and model terminology | [Beginner walkthrough](LEARN_THE_PIPELINE.md), [training handbook](PILOT_ML_DATA_TRAINING_HANDBOOK.md) |
| See latest real measured science and unfinished work | [Scientific decision board](PILOT_ENGINEERING_AND_SCIENCE_DECISION_BOARD_2026_12_21.md), [checkpoint index](../checkpoints/README.md) |
| Browse all documentation grouped by topic | [Docs shelf](README.md) |
| Find BTS data source, timing, original FAA/TAF | [Data catalog](DATA_CATALOG.md), [source provenance](../governance/AVIATION_DATA_PROVENANCE.md) |
| Find original Python/Node scripts | [Scripts shelf](../scripts/README.md), [exact dynamic inventory CLI](../scripts/pilot-repository-map.mjs) |
| Find model weights, LightGBM source and teammates' experiments | [Model registry](../models/README.md), [combined versions](../models/combined/README.md), [collaborative history](../research/README.md) |
| Understand actual T−2/T−6 feature availability, weather/FAA source code | [Live adapter shelf](../server/live/README.md) |
| Understand advisor-only booking and synthetic UI | [Server map](../server/README.md), [booking rules](../server/booking/README.md) |
| Find real GitHub CI workflows and distinguish long training from tests | [Workflow shelf](../.github/workflows/README.md) |
| Find unit tests and fake examples | [Tests](../tests/README.md), [synthetic fixtures](../examples/README.md) |
| Inspect all measured older model results | [Research report shelf](../reports/README.md) |
| See binding documents and actual source CI proof | [Governance](../governance/README.md), [TIERS](../governance/TIERS/REGISTER.md) |
| Identify actually identical file contents, rather than same names | [Git SHA duplicate audit](DUPLICATE_FILE_AUDIT.md) |

## Counted original repository organization

At baseline SHA 357e9633533a48f19f60b905889635b9fafc0e70, the tree had 1136 tracked files in 39 folders, with 7 exact Git-content duplicate groups (all preserved model versions). Existing filenames are not interchangeable just because they look similar.

| Existing folder | Original tracked files |
|---|---:|
| [checkpoints/](../checkpoints/) | 274 |
| [scripts/](../scripts/) | 199 |
| [research/](../research/) | 192 |
| [tests/](../tests/) | 101 |
| [server/](../server/) | 83 |
| [models/](../models/) | 74 |
| [docs/](../docs/) | 68 |
| [.github/](../.github/) | 59 |
| [reports/](../reports/) | 32 |
| [governance/](../governance/) | 26 |
| [examples/](../examples/) | 20 |
| [schema/](../schema/) | 3 |

## Read-only organization commands

```bash
npm run repo:audit  # current Git-object duplicate audit, working links and zero deleted/renamed original paths
npm run repo:map    # complete dynamically generated current tracked file inventory printed, never written
npm test            # original model regressions plus repository organization tests
```

GitHub workflows must remain directly in .github/workflows. All source files stay in their original import paths; versioned saved models and checkpoint science history remain intact. Future physical moves require separate authorization because a true rename deletes the original name.

## Actual first non-destructive organization verification

The initial organization commit [a7880ad987ec53f2997e7fb2117302d966494c07](https://github.com/HKcode22/ReplitTranvr/commit/a7880ad987ec53f2997e7fb2117302d966494c07) passed [exact-head CI #50986820298](https://github.com/HKcode22/ReplitTranvr/actions/runs/50986820298) with **449/449 Node tests**. The original 1,136 tracked files were preserved; 17 new tracked navigation/test/checkpoint files were added (1,153 total), with **zero deleted or renamed** original paths. All 14 new navigation pages have verified valid relative links, original seven model-content SHA groups remain untouched. The synthetic teammate integration, public preview and Sunday booking smoke also passed on that head. CI now also watches future docs/reports/research/model/workflow changes so organization regressions cannot silently bypass the pilot offline test.

**Subsequent original-model regression also passed:** [source/validation Pareto CI #50987562278](https://github.com/HKcode22/ReplitTranvr/actions/runs/50987562278) and [pilot 450-test exact-head #50987562054](https://github.com/HKcode22/ReplitTranvr/actions/runs/50987562054) retained all original folder paths and verified no tracked-file deletion/rename. The ML analysis was added *inside the original research script and result*, not a new duplicate project folder.

## Permanent no-deletion and real filename-collision checks

The **original 1,136 tracked paths and executable/symlink file modes** are now captured by [the immutable source-path baseline](../governance/PILOT_ORIGINAL_PATH_BASELINE.tsv), pinned to original Git commit `357e9633533a48f19f60b905889635b9fafc0e70`. `npm run repo:audit` checks **all 1,136 original paths**, not merely the most recent commit diff. The original code bytes can evolve; disappearing a path or converting an original source file into a symbolic link is rejected.

`npm run repo:names` now prints a read-only, complete same-basename inventory with each real Git blob SHA and marks **distinct contents** versus byte-identical saved versions. It does not produce new copies, hide code, or delete teammates’ research. Replit’s old checkout must be synchronized before this new script can be run. Source organization remains the non-destructive nine-area explorer; a true Git move would remove the old path and violates the owner’s absolute no-deletion constraint.
