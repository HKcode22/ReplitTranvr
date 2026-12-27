# Owner-side actual local evidence readback — no provider or customer actions

From an authenticated checkout of the canonical `pilot` branch, run the existing owner progress command with explicit local-evidence opt-in:

```bash
npm run progress:report -- --local-evidence
```

No new secret, DB, provider request, model fit, message, booking change or deployment. The default report remains repository-only. The optional local readback checks the existing default private manual schedule journal and default private live provider-original store under this checkout. It returns aggregate counts/status only, without raw flight IDs, original request paths, schedule payloads, receipt IDs or row errors. It does not search other directories or a cloud store, and it does not authenticate airline schedule issuance or qualify a forecast. Only run against authorized local research evidence; do not enter passenger or booking data. A missing/held inventory is not zero disruptions. No new synthetic work is a customer deliverable.

Report stdout is not proof of current GitHub run status: it reads the checked-in immutable catalog and distinguishes non-pilot checkout, local modifications, cataloged failures, cataloged successes not full release acceptance, and exact-head not cataloged. Check GitHub Actions for current exact-head CI separately. The prior internal historical preview remains research/QA evidence, not customer acceptance. Current deadlines: science Dec 27 6 PM PST, code/evidence Dec 28 8 PM PST, hard delivery Dec 28 11:59 PM PST. Actual customer status remains LIVE_CUSTOMER_HOLD until independent flight source, prospective outcomes, rights, authorization, hosting and human acceptance are established.
