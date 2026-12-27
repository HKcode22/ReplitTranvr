# Server runtime folders — separate systems

| Folder | Responsibility | First source file |
|---|---|---|
| [ml/](ml/) | Historical features, model, calibration, research results | [model.mjs](ml/model.mjs) |
| [live/](live/) | Experimental flight provider, FAA/NWS/TAF, T-minus timing and shadow alerts | [feed.mjs](live/feed.mjs) |
| [booking/](booking/) | Synthetic mailbox, privacy, advisor-only rules | [rules-engine.mjs](booking/rules-engine.mjs) |
| [demo/](demo/) and [ui/](ui/) | Anonymous research preview | [demo-server.mjs](demo-server.mjs) |

Original server entrypoints: [demo](demo-server.mjs), [advisor](advisor-server.mjs), [booking](booking-server.mjs). Never equate synthetic fake-source tests with approved customer actions or genuine source receiver proof.
