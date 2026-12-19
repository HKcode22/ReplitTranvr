// Exact TypeScript surface used by the existing scheduled PRE owner.
// The ESM implementation remains the single runtime authority; callers
// must pass untrusted reports through these runtime predicates.
export function isMemberLocalPreProofRefusal(error: unknown): boolean;
export function isIndependentPreflightOnlyHold(report: unknown): boolean;
export function isIndependentSourceFenceBusyHold(report: unknown): boolean;
