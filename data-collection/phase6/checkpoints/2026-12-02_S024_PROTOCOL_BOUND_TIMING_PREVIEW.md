# S024 prospective timing profile binding — December 2 PST

## Scope

This checkpoint records one non-admitting S024 code slice on draft PR [#997](https://github.com/HKcode22/ReplitTranvr/pull/997). It does not change current admission behavior, alter the legacy signed study, publish the Replit app, or change scientific acceptance.

At exact head `8c9f52a8ab397fdbbd702339fb608373fd74b816`, the prospective PRE timing-profile reader requires all three expected identities: the canonical profile-byte digest, the reviewed prospective manifest digest, and the independently reviewed protocol digest. Wrong or malformed hashes refuse. The profile still accepts only the proposed 900/900/300-second horizon windows and 2-second commit margin. Its geometry result remains explicitly non-admitting.

The server source change required moving the `.replit` V6 reviewed source pin from `3075b437` to its exact source commit `59602967`. The existing source-equivalence check remains strict. The V6 verification passed; no Replit publication was performed.

## Verification

- Focused timing tests: 17 passed, 0 failed.
- Combined timing and V6 tests: 20 passed, 0 failed.
- Exact #997 head: 55 executed checks succeeded, 33 checks were intentionally skipped, 0 failed or pending.
- [V6 reviewed callback source-equivalence job](https://github.com/HKcode22/ReplitTranvr/actions/runs/47049335055/job/144056982269) passed.
- [Source-diagnostics job](https://github.com/HKcode22/ReplitTranvr/actions/runs/47049334685/job/144056980291) passed.

I221/T218 are `ENG_CLOSED` for this narrow profile-identity check only. The profile is not signature-verified, there is no actual reviewed prospective manifest, and no SQL claim, Stage14 writer, or database-clock waiter consumes the wider windows. S024 remains `ENG_OPEN` for coordinated SQL/runtime/admission work. No timing policy has changed in production.

S012 remains `ENG_OPEN` for an independent signed T−6 POST receipt and separate durable settlement; no outcome or T24 witness is inferred. F007 custody, F041 cadence, and the other operational live-evidence items remain open for their specific owner/live evidence. P0/P1 scientific work remains excluded from this engineering slice.

## December 2 continuation — verify the independent profile review signature

The follow-up extends the same non-admitting S024 profile path in `phase5CdDurableQueueClient_v39.ts`. The reader now accepts only exact canonical profile bytes plus a domain-separated Ed25519 review whose pinned reviewer fingerprint, profile digest, prospective manifest digest, protocol digest, 900/900/300-second windows, and 2-second commit margin all match. The returned profile and geometry preview include the review digest and reviewer fingerprint for traceability. Synthetic signature tests cover invalid signature, wrong reviewer key, altered manifest, altered profile, mismatched protocol, and geometry drift. The existing legacy classifier and queue claim path are unchanged.

Focused timing test file passed 18/18; `npm run check` and `git diff --check` passed locally. The reviewer key is generated only inside the offline test. The first exact hosted attempt correctly caught `EXECUTABLE_DRIFT_AFTER_PIN` after this server source changed. The source commit is `90d3abc81f11c7be6cada086b22df3fbec840654`; a config-only follow-up pinned V6 to that source at `9d9af13f3571005095a025c922cf85b38492221c`. That exact #997 head passed 55 checks, with 33 intentionally skipped and zero failures. V6 source-equivalence job [144081629399](https://github.com/HKcode22/ReplitTranvr/actions/runs/47056662655/job/144081629399), fixed-metadata/full offline job [144081629526](https://github.com/HKcode22/ReplitTranvr/actions/runs/47056662626/job/144081629526), and Offline Safety job [144081629602](https://github.com/HKcode22/ReplitTranvr/actions/runs/47056662529/job/144081629602) passed. The strict guard was preserved. No actual reviewed manifest or signed profile was supplied, no profile row was inserted, and no SQL claim, Stage14 writer, waiter, provider, or production timing path consumes this review. S024 remains `ENG_OPEN` for SQL/runtime/admission integration and actual prospective review; this code does not change the signed study.
