# Owner runbook — producing one real signed G10 POST review

This is the exact, owner-only procedure to produce a real signed detached POST
route review. It never asks you to paste a private key into chat. Run it in
your Replit Shell (not this agent's machine), in the repo checkout on
`phase6b/uv022-clean-restart`.

## 1. Generate a dedicated reviewer keypair (one time)

```
openssl genpkey -algorithm Ed25519 -out /tmp/uv022-post-reviewer.pem
openssl pkey -in /tmp/uv022-post-reviewer.pem -pubout -outform DER | sha256sum
```

The `sha256sum` output is your `expectedReviewerFingerprintSha256` — safe to
share, it is only a hash of the *public* key. Keep `/tmp/uv022-post-reviewer.pem`
private; never paste it anywhere, including here. This key must be distinct
from the PRE-attestation key and from any field-proof/lane-authority key per
the existing G17 distinct-authority rule — a fresh key satisfies that.

## 2. Pick one real route

Decide, for real:
- `airportIcao` — a real 4-letter ICAO code already inside the frozen Cycle 1
  catalog (`config/phase6b/cycle-01`) if you want the first real review inside
  the existing scope.
- `plannedSourceFromUtc` / `plannedSourceToUtc` — a real future UTC window,
  at most 6 hours apart.
- `postDispatchEarliestUtc` / `postDispatchHardLatestUtc` — a real future UTC
  window inside the same UTC day, at most 30 minutes apart, after the source
  window.
- `airportIanaTimezone` — that airport's real IANA zone, e.g. `America/Chicago`.

## 3. Write the config file

```
cat > /tmp/uv022-post-review-config.json <<'EOF'
{
  "reviewerKeyPem": "<paste the full PEM from step 1 here, this file never leaves your machine>",
  "expectedReviewerFingerprintSha256": "<the sha256sum hex from step 1>",
  "manifestSha256": "<your current approved C1 manifest sha256 — see config/phase6b/cycle-01>",
  "reviewedCodeSha": "<git rev-parse HEAD on phase6b/uv022-clean-restart>",
  "conditionalPolicySha256": "ed676e5ddb5d81cb21d3fbff8bb09ca8c4f352a473ab28c5c13d0033ccf39995",
  "rightsReviewPath": "/absolute/path/to/repo/CURRENT_GOVERNANCE/REFERENCE/PROVIDER_RIGHTS_REVIEW.md",
  "geometryReviewPath": "/absolute/path/to/repo/CURRENT_GOVERNANCE/REFERENCE/SCIENTIFIC_RUNTIME_BINDING_REVIEW_2026-11-22.md",
  "budgetReviewPath": "/absolute/path/to/repo/CURRENT_GOVERNANCE/REFERENCE/PROVIDER_BUDGET_APPROVAL_2026-11-22.md",
  "eligibilityReviewPath": "/absolute/path/to/repo/CURRENT_GOVERNANCE/REFERENCE/OWNER_RISK_AND_REVIEW_2026-11-22.md",
  "priceSha256": "f810be984c16760ceaa04864ed34fe8120969fb29bce50ee650ff6ea2cc43a69",
  "providerContractSha256": "0e921e6e945637d8eaae52a7e523de3da6b11b7c21124e6b807de993dd849e13",
  "observedAtUtc": "<current UTC time, e.g. output of: date -u +%Y-%m-%dT%H:%M:%S.000Z>",
  "route": {
    "airportIcao": "<your real 4-letter ICAO>",
    "plannedSourceFromUtc": "<real future ISO UTC>",
    "plannedSourceToUtc": "<real future ISO UTC, <=6h after>",
    "airportIanaTimezone": "<real IANA zone>",
    "postDispatchEarliestUtc": "<real future ISO UTC, after plannedSourceToUtc>",
    "postDispatchHardLatestUtc": "<<=30 min after postDispatchEarliestUtc, same UTC day>"
  }
}
EOF
```

`manifestSha256` must be the exact sha256 of your already-approved Cycle 1
manifest — do not invent this value; read it from the existing frozen
candidate files under `config/phase6b/cycle-01`.

## 4. Run the assembler

```
node scripts/uv022-owner-post-review-assemble.mjs /tmp/uv022-post-review-config.json
```

It self-verifies against the real `production.mjs` validator before printing
anything. On success it prints one JSON line containing `input`, `trust`
(your reviewer *public* key only, never the private one) and `selfVerified`.
On failure it prints one `UV022_POST_ASSEMBLE_<REASON>` code and exits 2 —
send me that exact code if it fails, not a guess.

## 5. Hand back only the printed JSON

Paste the single printed JSON line back here. It contains no secret: only
public key material, hashes, and the route/time facts from step 2. I will
wire it through `scripts/uv022-post-review-draft-preview.mjs` into the
prospective draft inventory and continue the same CI → pin → role-refresh →
census cycle used for every other change this session.

This produces one real signed review. G10's full-scope status does not flip
to CLOSED on the first one; it establishes the real signer is wired correctly
end to end, which is the genuine remaining predeployment bar per the S254
amendment.
