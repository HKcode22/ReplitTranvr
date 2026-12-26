# S267 — G15/G16 investigated; both at the same structural ceiling as G10/G14 (Dec 26 UTC)

Parent `3d6e1f656f13f4bfe4b0e7f979b909853f782695`. No code changed; pure
investigation.

## G15 (POST and Packet B settlement)

`checkpoints-progress/2026-12-25/2026-12-25_S203_GATE_CROSSWALK.md`
already records the real blocker: "POST settlement scope and association
policy absent." This is the same category of gap as G10's real
operational route -- the owner's standing rules explicitly forbid
inventing POST route, settlement scope, or association-policy content.
Peer isolation and census recovery are already native-tested (S150/S154);
what remains (settlement integration, authentic applicable packages,
live ACL/commissioning) requires a real policy definition from the owner,
not more engineering from this session. Not pursued further, correctly.

## G16 (deadline-aware retention/timing)

Investigated whether the "150s/180s budget measured on PG16" item was a
real gap. It is not: `tests/research-expiry-pg16.mjs` already measures
real wall-clock elapsed time against an authentic disposable PG16
fixture, with real restricted roles
(`phase7_expiry_reader_prod20261120`/`phase7_expiry_writer_prod20261120`),
a real lost-ACK rollback injection, and hard assertions
(`elapsedMs<150000`, `softBudgetExceeded===false`). It is wired into
`tests/production-contract-pg16.sh`, which runs in the
`pg16-authentic-sql-contracts` CI job -- green on every run this session,
confirmed repeatedly (most recently run `51932669162`).

The retention runtime itself
(`scripts/uv022-branch-retention-runtime.mjs`) is already referenced in
`.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml`
(the live scheduled controller) and in the manual census workflow this
session has dispatched repeatedly. The remaining G16 text --
"dependency/authority transitions, deadline-pressure and protected
end-to-end timing proof outstanding" -- means observing this run live,
end to end, under real production timing and real dependency closures.
That is structurally the same kind of post-deployment-only evidence as
G14's PRE reader (S259): it cannot exist before the system is actually
running in production.

## Conclusion

Both G15 and G16 are at the same practical pre-deployment ceiling G10 and
G14 already reached: the disposable-fixture engineering is real, tested,
and green; what is left is either a real owner policy decision (G15) or
live production observation that cannot happen before deployment (G16).
Not an engineering gap to keep working at from this session. No code
changed, no database write, no provider call.
