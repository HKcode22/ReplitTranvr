# Linking a pre-departure record to its later outcome: use of provider content

Drafted 2026-12-27 by an AI agent. **It has no effect until the owner approves this
exact file** by storing its SHA-256 in the repository variable
`UV022_ASSOCIATION_REVIEW_APPROVED_SHA256`. Editing the file withdraws the approval.
It is a technical review, not independent legal advice or provider consent.

## What is linked

One T-6h record that was kept before departure is linked to one later outcome of the
same scheduled flight, to make a training label (schedule revision of 15 minutes or
more, or not). It is not a physical gate-out time, which stays unknown.

## Limits

- Only the approved provider rights review named in `pre-capture.json` applies. No new
  licence, permission or retention extension is inferred.
- The provider's flight identifiers are read only inside their custody limit of at
  most 24 hours, and are never written into the kept record, the signed link or a log.
- What is stored is the signed link: record ids, digests and times. It expires no
  later than one day after it was signed.
- The signer of the pre-departure link, the signer of the outcome, the field proof
  signer and the lane evidence signer are four different keys.
