# Official BTS dataset and intended multi-season collection

**Source**: US DOT / Bureau of Transportation Statistics, [Reporting Carrier On-Time Performance](https://transtats.bts.gov/DL_SelectFields.aspx?QO_fu146_anzr=b0-gvzr&gnoyr_VQ=FGJ). Official files: [PREZIP](https://transtats.bts.gov/PREZIP/). Retrospective U.S. domestic flight-level records, **not live status**, with ~2-month publication lag. The last available complete month verified on December 17, 2026 is **October 2026**. November is NOT assumed available.

## Historical cohort
| Period | Number of months | Purpose | Availability |
|---|---:|---|---|
| 2024 Jan–Dec | 12 | Winter/spring/summer/autumn training | Official historical monthly archives |
| 2025 Jan–Dec | 12 | Second full seasonal training year | Official historical monthly archives |
| 2026 Jan–Jun | 6 | Predeclared future chronological validation | Official historical monthly archives |
| 2026 Jul–Oct | 4 | Time-separated **sealed** exploratory holdout | Official archives; earlier Sep/Oct analytics already exposed elsewhere |
| **Total** | **34** | 24-month training, 6-month validation, 4-month held-out dates | No 2026 November assumption |

**Exact file URL template:** `https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_<year>_<month>.zip`. Example October: [2026_10 ZIP](https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2026_10.zip). Year and month are integers in the URL (no leading-zero requirement for the ZIP name). The downloader writes `bts_YYYY_MM.csv` local files.

## How to reproduce and inspect source hashes

    cd "$HOME/travnr-pilot"
    python3 scripts/download_bts.py --start 2024-01 --end 2026-10 --list-months
    python3 scripts/download_bts.py --start 2024-01 --end 2026-10 --out pilot-data
    npm run inspect

The downloader bounds the ZIP download and the selected CSV extraction, verifies that CSV member's CRC while reading it to EOF, writes an atomic local `pilot-data/download-manifest.json` with original ZIP/CSV SHA-256 and source URL, and resumes only SHA-verified cached files. Other ZIP members are not extracted or decompressed. If source returns unexpected or absent month data it fails rather than substituting a fabricated record. Do not commit CSVs or raw provider responses. Compute and inspect exact source SHA per run; the catalog is a plan, **not** proof all 34 files downloaded yet.

The resume path also checks the manifest schema, official base URL, exact URL and CSV name for every listed month, SHA-256 syntax, bounded CSV size and duplicate months before trusting cached metadata. Before an update, it rehashes every older month that will remain in the combined manifest. A missing or altered unselected CSV stops the update before network access or manifest replacement; include that month in the selection to refetch it from BTS. Selected months with stale bytes are refetched. This full retained-cache check reads each existing CSV once per downloader invocation, which adds local I/O for large multi-month caches. An invalid manifest fails before reuse and leaves local CSVs intact for operator inspection. A cached CSV hash proves the local bytes match the saved manifest; without the original ZIP, it cannot independently recheck the ZIP bytes or publisher custody. For a fresh source proof, retain the originally downloaded manifest and compare its digests with the recorded research run.

One bounded compatibility check of the revised extractor downloaded official January 2024, then resumed it from its verified local cache. It returned a 246,830,488-byte CSV with SHA-256 `e92febedf6cd51bd87eca0be2fba3f5c1f383b1da41119db7f1cc1a26c4d3286`, exactly matching the existing 34-month source inventory; the observed ZIP SHA-256 was `fe089b45523f9d4ac0ccd0e176a543d274e914ee5ae5bd384dbaafc7dc06ebfd`. [Exact-head offline extractor regression 50592848747](https://github.com/HKcode22/ReplitTranvr/actions/runs/50592848747) passed. The temporary raw CSV was removed after verification. This does not re-evaluate or change any model metrics.

### Model data contract
Input feature families currently used: `FlightDate`, `Reporting_Airline`, `Origin`, `Dest`, `CRSDepTime`, `Distance`. `Cancelled`, `DepDel15` and optionally `DepDelay` are POST-outcome **labels only**. Flight number is used for identity/dedup only, never prediction input. Source columns can vary between years; the parser fails closed on absent mandatory columns. Never use actual departure, cause-of-delay, prior-tail outcome or revised schedule that only became available after prediction time.

**Representation limitation:** BTS collected retrospective domestic reporting-carrier outcomes; individual traveler PNRs, tail-chain position receipts, source-issued T−6h schedules, waiver eligibility, connection risk and live ETA are NOT provided. No amount of downloading historical BTS months fills those fields.

## Storage and costs
- Existing GitHub Actions: transient runner `pilot-data/*.csv` → sampled in-memory training → `pilot-artifacts/model.json/manifest.json/report.md`; actions/upload-artifact retains model/metrics temporarily. Git commits hold code and compact model cards, not raw CSV.
- Replit checkout: `~/travnr-pilot/pilot-data/` and `~/travnr-pilot/pilot-artifacts/` when manually downloaded/trained; local persistence subject to Replit workspace lifetime/storage, **not PostgreSQL**.
- Proposed DB schema: `schema/001_pilot_ml_metadata.sql` stores tiny metadata/lineage only; no production DB changes have been made. Prefer backing up model artifacts separately before customer use.

## Observed acquisition (not just a plan)
The actual successful run [50011607358](https://github.com/HKcode22/ReplitTranvr/actions/runs/50011607358) downloaded 34 monthly CSVs, 9,050,262,428 bytes extracted, 20,002,715 rows parsed. [Observed month-by-month CSV checksum inventory](../reports/BTS_2024_2026_SOURCE_INVENTORY.csv) and [real validation report](../reports/BTS_2024_2026_MULTISEASON.md) are now committed. Raw source files remain ephemeral unless explicitly downloaded elsewhere.

## Byte-bound training provenance (December 19, 2026)

The shared `server/ml/model.mjs` historical loader computes a SHA-256 of each input CSV before parsing, then hashes the bytes **actually consumed by the second parsing stream**. It aborts if those two digests differ, preventing a source file changed between reads from silently receiving the stale manifest fingerprint. The normal manifest reports the parse-stream SHA. This is a guard against accidental local file mutation, not proof of signed publisher custody or of genuine archived T-minus feature availability. New offline regression verifies that a BOM-bearing quoted CSV produces the exact expected byte SHA and record count. Previous source-backed model reports retain their historical code/source pins; no scientific results are retroactively reassigned to this implementation.
## Sampled identity conflict guard

The historical loader samples source rows before deduplication. For sampled records sharing a service identity, the legacy composite-labelled mode compares normalized baseline tokens, target fields and, when requested and available, the rich research schedule; conflicts are quarantined and matching rows coalesce. The schedule-only family cohort instead quarantines every repeated sampled identity without comparing target fields, even if copies match. This conservative choice prevents outcome-dependent cohort selection but can drop valid flights. Its conflictingIdentities audit is null (not inspected); quarantinedSampledDuplicateIdentities counts identities, not copies. The audit reports `SAMPLED_ROWS_ONLY` for legacy mode and `SELECTED_IDENTITIES_AGAINST_VALID_SOURCE_ROWS` for family mode; both report `fullPopulationDeduplicated: false`. Invalid reservoir sizes and impossible audit cutoff dates fail before reading.

This is not full-source identity or codeshare deduplication: an unsampled conflicting copy can escape detection, and row-level sampling can overrepresent duplicated services. Fields outside the normalized signature are not compared. Full-population identity, coverage and source-specific reconciliation remain open (F006). The changed rule may alter sampled cohorts, so historical metrics remain tied to their original code and must not be attributed to the new rule without a matched-cohort rerun. No protected holdout, prospective validity or performance improvement is established by the fixtures.

## Duplicate complete-source guard

The historical loader rejects repeated byte-identical inputs by SHA-256 before the repeated file is parsed, including aliases with different names. It also requires a finite numeric sampling fraction in (0, 1]; strings and booleans are not coerced. This prevents accidental full-file reweighting, but does not detect partial overlaps or establish full-population service/codeshare deduplication. Synthetic fixtures only; no new performance claim.


### Selected-identity source audit

In schedule-only family mode, a bounded set of reservoir identities is rescanned against all valid schedule rows in the supplied source files, using schedule identity fields only. Repeated selected identities are quarantined regardless of outcomes, including repeats outside the reservoir; a SHA-256 check fails if source bytes changed. Counts cover selected identities, not the full population. This extra pass is not full-population deduplication or unbiased unique-flight sampling; it can exclude valid flights, changes cohorts, and requires matched reruns before comparing metrics. Legacy composite mode remains sampled-only. Prospective availability and source rights are not established.
