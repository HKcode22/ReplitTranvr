# S225 owner invocation correction (December 25 PST)

The `--settlement-only` mode exists in S218+; running the old workspace script gives USAGE, not a statement that the actual reviewed package is invalid. Use a separate exact canonical checkout, never replace the Replit working tree. The authentic reviewed settlement .env and exact approved executable SHA must exist first. If absent, hold without generating keys or mock policy. Existing secret names are present; do not overwrite signer keys. S223 current paired eligibility evidence already received: no repeat frame scan required. Historical budget report is review-only. Existing user approval does not supply absent independent policy. All older runbook material is historical where superseded.

# S218 correction — read this before historical steps below

Owner 2026-12-25 inventory confirms all existing PRE proof, detached PRE attestation and POST outcome signing secret names are present, including lane public key/fingerprint. **Do not regenerate or replace keys.** Presence is not fingerprint validation. Repo-scope secrets were not in the supplied census; check only missing required names there. Do not duplicate existing bindings.

Detached PRE and nonpaid POST settlement can validate the common independently reviewed scope without a paid acquisition route. New `--settlement-only` mode of `scripts/uv022-owner-post-config-preflight.mjs` consumes a private 0600 five-binding text file (V39_P5_POST_APPROVED_CODE_SHA plus UV022_POST_SETTLEMENT_SCOPE_BASE64/SHA256, UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256, UV022_POST_ASSOCIATION_POLICY_SHA256). These are reviewer-provided bytes and separately approved commitments; never generate approval booleans or compute a substitute independent commitment. The command uses actual Packet B and Ed25519 public-key verification, but does not check protected private key match or authorize any operation. Current signer private keys already configured; compare the public fingerprints in the report to existing independent custody and run protected admission after the release is frozen. No private key should be pasted into chat. Paid acquisition still needs its separate reviewed route and commitment. G11 needs real successor frame/treatment/budget and independent calendar review, not just a new key. Deadline Dec 25 23:59 PST. Historical S197 key-generation and deadline guidance below is superseded where inconsistent.

# UV022 owner runbook (S197)

Run these yourself, from the Replit Shell or your own terminal. Do not paste tokens,
private keys or secret values into chat. Do not create Replit Secrets for them.
The head is derived at run time (`HEAD` below), so this file names no commit.

Deadline: 2026-12-24 23:59 PST (2026-12-25 07:59 UTC).

Steps 0 to 5 are owner work that exists now. Steps 6 and 7 depend on inputs that
cannot be produced from inside this repository (an independently reviewed
association policy and an independent signer). Do not work around them.

## 0. Replit Shell setup and read-only review

```bash
command -v gh git node npm python3 || echo "MISSING TOOL: install it, or ask for the install step"
gh auth status || gh auth login        # interactive browser login as a repo owner
rm -rf ~/uv022 && git clone --branch phase6b/uv022-clean-restart https://github.com/HKcode22/ReplitTranvr.git ~/uv022
cd ~/uv022 && npm ci
bash scripts/uv022-replit-owner-review.sh --review-only
```

Pre-flight checks (read-only; do them before step 3):

```bash
cd ~/uv022 && node --test tests/*.test.mjs 2>&1 | grep -E "^# (tests|pass|fail)"   # expect fail 0
gh api repos/HKcode22/TravnrClockRelay --jq .full_name   # must print the relay name; if it errors, your login cannot change the pin
```

The relay check matters: step 3 needs write access to `HKcode22/TravnrClockRelay`. If the relay call fails, stop there and report it.
The S198 audit (`checkpoints-progress/2026-12-24/2026-12-24_S198_FULL_GOVERNANCE_CODE_AUDIT.md`) lists the decisions you still need to make before the protected attestation can cover every shard.

The review is read-only. It writes its report to `~/workspace/UV022_READONLY_REVIEWS`
(or `~/UV022_READONLY_REVIEWS` if there is no workspace folder).

## 1. Identify the head

```bash
HEAD=$(gh api repos/HKcode22/ReplitTranvr/git/ref/heads/phase6b/uv022-clean-restart --jq .object.sha)
echo "$HEAD"
```

## 2. Native CI on that head: four jobs must pass

```bash
gh workflow run uv022-offline.yml --repo HKcode22/ReplitTranvr --ref phase6b/uv022-clean-restart
sleep 15
RUN=$(gh run list --repo HKcode22/ReplitTranvr --workflow uv022-offline.yml --branch phase6b/uv022-clean-restart --limit 1 --json databaseId --jq '.[0].databaseId')
gh run view "$RUN" --repo HKcode22/ReplitTranvr --json headSha --jq .headSha   # must equal $HEAD
gh run watch "$RUN" --repo HKcode22/ReplitTranvr --exit-status
gh api "repos/HKcode22/ReplitTranvr/actions/runs/$RUN/jobs" --jq '.jobs[] | "\(.name) \(.conclusion)"'
```

Required: `regression`, `pg16-disposable`, `pg16-authentic-sql-contracts` and
`complete-main-offline` all `success`, and `headSha` equal to `$HEAD`. If the head
has moved, start again from step 1.

## 3. OWNER DECISION: cut the relay pin

This is the one decision that is yours alone. The pin lets the relay dispatch UV022
child lanes at this head. Do it only after you decide GO. Paid-capable children have
their own gates; do not assume the pin is the only one.

```bash
gh variable set TRAVNR_UV022_APPROVED_BRANCH_SHA --repo HKcode22/TravnrClockRelay --body "$HEAD"
gh variable get TRAVNR_UV022_APPROVED_BRANCH_SHA --repo HKcode22/TravnrClockRelay   # must equal $HEAD
```

Your `gh` login needs write access to `HKcode22/TravnrClockRelay`. If it does not,
this step cannot be done from your account.

## 4. Bind code pins and run the read-only actor census

```bash
cd ~/uv022 && bash scripts/uv022-owner-rebind-branch-code-pins.sh
```

Expected output, in order:

- `S136_EXACT_HEAD_FOUR_JOB_GREEN run=...`
- `UV022_BRANCH_CODE_PINS_BOUND_PROTECTED_ENVIRONMENT`
- `S136_NONPAID_ACTOR_AUDIT_REQUESTED_NOT_LIVE_GO`

Any line starting `HOLD_` means stop and report it. The script refuses unless step 2
passed on this exact head. It sets `UV022_APPROVED_SOURCE_CODE_SHA` and
`UV022_APPROVED_PRE_CODE_SHA` in the `phase6-protected-runtime` environment, then
dispatches the census. The census is read-only and makes no paid call.

```bash
CENSUS=$(gh run list --repo HKcode22/ReplitTranvr --workflow phase6-private-transport-two-login-readonly-manual.yml --branch phase6b/uv022-clean-restart --limit 1 --json databaseId --jq '.[0].databaseId')
gh run watch "$CENSUS" --repo HKcode22/ReplitTranvr --exit-status
```

## 5. Role plan: download the candidate, verify it, install it

```bash
gh run download "$CENSUS" --repo HKcode22/ReplitTranvr --name "uv022-sql-role-contract-$HEAD" --dir ~/uv022-census
ls -la ~/uv022-census
```

Check the candidate's SHA256 against the value recorded beside it in the artifact.
Stop if the names or hashes differ from what the census run reports. Then install,
using the exact file names in that folder:

```bash
cd ~/uv022-census
gh secret set UV022_PROTECTED_ROLE_PLAN_BASE64 --repo HKcode22/ReplitTranvr --env phase6-protected-runtime < <PLAN_BASE64_FILE>
gh secret set UV022_PROTECTED_ROLE_PLAN_SHA256 --repo HKcode22/ReplitTranvr --env phase6-protected-runtime --body "$(cat <PLAN_SHA256_FILE>)"
```

Then run the census again. Its summary must show all seven scopes as
`READONLY_MATCH_NOT_PAID_GO`. If any scope does not, stop and report the status.

```bash
gh workflow run phase6-private-transport-two-login-readonly-manual.yml --repo HKcode22/ReplitTranvr --ref phase6b/uv022-clean-restart -f confirm=UV022_AUDIT_EXISTING_ACTORS_NO_PAID -f approved_main_sha=UV022_BRANCH_ONLY_NO_MAIN_APPROVAL
```

## 6. Independent signer for detached PRE attestation (G14): NOT YET POSSIBLE

Blocked by two inputs:

- The independently reviewed association policy must exist. The attestation job
  reads `UV022_POST_ASSOCIATION_POLICY_SHA256` and the signer fingerprint from it.
  Without it the job fails closed before issuing anything.
- The signer key must be generated by the independent reviewer, or by you under the
  S182 section 8c decision, on your own machine, not in Replit. Its public fingerprint
  must equal the policy's `preReviewerFingerprintSha256`. The private key goes only to
  the `P6_PHASE7_PRE_ATTESTATION_PRIVATE_KEY_BASE64` secret in `phase6-protected-runtime`.

No command in this repository creates an acceptable signer. Do not generate one here.

## 7. Detached PRE attestation run: only after step 6

```bash
gh workflow run phase6-private-transport-two-login-readonly-manual.yml --repo HKcode22/ReplitTranvr --ref phase6b/uv022-clean-restart -f confirm=UV022_RUN_SIGNED_DETACHED_PRE_ATTESTATION_NO_PROVIDER -f approved_main_sha=UV022_BRANCH_ONLY_NO_MAIN_APPROVAL
```

Expected: the issue step prints `PRE_ATTEST_ISSUER_HANDOFF_READY_NOT_PUBLISHED`, and
the publish step ends with `NO_DUE_WORK` or `PRE_ATTESTATION_PUBLISHED_VERIFIED`
(exit 0). Anything else is exit 2: report it with the full output.

Known limit (S197, section 1c of its checkpoint): each run selects the same first
shard of the same first active day. Coverage will be partial until that is fixed.
A run that exceeds the 180-second in-job timer ends as HOLD with nothing issued.

## Do not

- Do not merge UV022 into `main`, and do not touch the `pilot` branch.
- Do not enable any paid-capable path or dispatch a paid child.
- Do not paste private keys, tokens, database URLs or secret values into chat or Replit Secrets.
- Do not edit `TRAVNR_UV022_APPROVED_BRANCH_SHA` to any value other than the verified `$HEAD`.

## Gate status after this runbook

Steps 0 to 5 advance the owner-side prerequisites. They do not close any gate on
their own. G10, G11, G14, G15, G16 and G17 stay open until the independent inputs
named above exist and their own evidence is produced.
