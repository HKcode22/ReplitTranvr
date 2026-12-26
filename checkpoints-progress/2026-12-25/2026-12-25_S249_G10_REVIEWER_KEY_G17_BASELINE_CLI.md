# S249 — G10 new POST reviewer trust installed; G17 baseline CLI added

## G10: new independent POST reviewer identity

The repo-level `P6_PRIVATE_POST_REVIEWER_KEY_BASE64` / `P6_PRIVATE_POST_REVIEWER_TRUST_BASE64`
secrets were set 2026-11-19/22, long before this cycle of sessions. The private
key was never saved locally by the owner and GitHub secrets cannot be read
back once set, so it is unrecoverable. Confirmed via `scripts/uv022-branch-post-signed-review-runtime.mjs`'s
`postReviewRoleHost` that the automated settlement job explicitly requires
`P6_PRIVATE_POST_REVIEWER_KEY_BASE64` to be ABSENT from its own environment
(`forbiddenCommon` list) -- the private reviewer key was never meant to be
usable by automation in the first place. This confirms the intended design:
a human signs a draft review locally, outside GitHub Actions, using a key
automation never has access to.

The owner generated a fresh Ed25519 keypair locally in Replit Shell (private
key kept only in `~/workspace/.uv022-reviewer-keys/`, never shared). The new
public key and its SHA256 fingerprint were verified as a genuine Ed25519 key
(`asymmetricKeyType==="ed25519"`) and installed as the new
`P6_PRIVATE_POST_REVIEWER_TRUST_BASE64` repo secret, in the exact shape
`scripts/uv022-post-draft-issuer.mjs` requires:
`{independentPostReviewerPinsApproved:true,postReviewerFingerprintSha256,postReviewerPublicKeyPem}`.
Only public-key content was installed; no private key touched any secret or
any CI log.

## G10 remaining: still open

Actually issuing a signed route still requires chaining through an earlier,
separate stage: a day/query reviewer signs the specific physical AeroDataBox
request first (existing `P6_NONPAID_DAILY_REVIEWER_PRIVATE_KEY_BASE64` /
`P6_NONPAID_QUERY_REVIEWER_PRIVATE_KEY_BASE64`, installed 2026-11-19), and
only then does the new POST reviewer review that signed request via
`issueApprovedDetachedPostInventory`. No owner-facing CLI chaining these two
stages currently exists (`scripts/uv022-owner-post-assemble.mjs` handles
settlement/association assembly only). Building that chained CLI, plus
obtaining real route decisions (which airports/dates for the next cycle)
from the owner, remains open. G10's `UV022_POST_REVIEWED_ROUTE_BASE64`/
`UV022_POST_SETTLEMENT_SCOPE_BASE64` and related secrets remain unset.

## G17: callable training path added

`server/collection/research-baseline.mjs`'s `fitConditionalBaselineCore` /
`validateConditionalDevelopmentDesign` were already solid, well-tested
library functions (S166-S168) but had no actual callable entrypoint -- G17's
own text explicitly named this gap ("callable qualified training path still
to implement/verify"). Added `scripts/uv022-research-baseline-cli.mjs`: a
thin CLI wrapper (`runConditionalBaselineFromBytes` for programmatic use,
plus a `process.argv` entrypoint) that reads a JSON input file, computes its
`researchDigest`, and runs the existing core unchanged. No new modeling
logic. The schema's own forbidden-feature-name list (flight/carrier/
callsign/airport/route/provider/raw/payload/etc.) makes it structurally
impossible for real retained or identifying data to pass through this tool,
so this remains synthetic-fixture-only engineering, not a release path --
`trainingAuthorized`/`modelReleaseAuthorized`/`adequacyVerified`/
`testEvaluated` are still `false` in every report it prints, and the
non-enumerable `privateModel` property is never serialized to output.

New test `tests/uv022-research-baseline-cli.test.mjs`: exercises the
programmatic path directly, the CLI as a real subprocess reading a file
(asserting the printed report has no `privateModel` key), and rejection of
malformed/oversized/relative-path input. Local suite 1431/1410 pass (3 new,
all passing), 11 fail (identical pre-existing sandbox file-permission
flakes), 10 skip. Governance check unchanged.

No change to G11/G14/G15/G16 scope. No production mutation, no database
access, no provider call, no new gate.
