# Actual ordered-attempt NOAA source acquisition — 2026-12-25 UTC

Exact run [#51763678489](https://github.com/HKcode22/ReplitTranvr/actions/runs/51763678489) on 8404667c8978827949279d5b4ffee3229316327b, job 160024501100, native Python 10 snapshot tests (including observed failure and missing-original guards) passed, two existing current probe tests passed; actual public seven-station source captured. Artifact 17839836896 size 5307 ZIP bytes SHA-256 1299ec4a4936e8cf0afa5df175bd02c8ca54d1dde276c1cd47e57cda44a7fb5e independently verified. Manifest includes LOCAL_ATTEMPT_CLOCKS_V1. Stations KSTL, KBOS, KORD, KATL, KDEN, KDFW, KLAX.

| Product | Original bytes | Source rows / local clock candidates | Request start UTC | HTTP body received UTC | Original durable readback UTC | Original SHA256 |
|---|---:|---:|---|---|---|---|
| TAF | 12104 | 7/7 | 09:33:28.475 | 09:33:28.555 | 09:33:28.611 | 44e65b058d1d322d017a5827eacede54a8bd93a22d01bd9f16fb52f52ad80d35 |
| METAR | 3556 | 7/7 | 09:33:28.556 | 09:33:28.599 | 09:33:28.612 | 5a62d59c8b5a6b0ffcf55b9734ac43e6973b53490ef426d92861810458405ece |

Both original body SHA/size independently verified against manifest. 14 actual public rows, 15660 original bytes, zero flight-linked qualified model inputs or predictions. No original commercial rights, independently authenticated schedule/aircraft or partner approval. The new failure-ordering contract is local clock evidence, not an independently signed provider or durable missing body. Source archive expires Jan 8, 2027; retain lawfully if needed. No false readiness claim. The live FAA engineering repair is distinct; no new FAA original acquisition was performed in this commit.
