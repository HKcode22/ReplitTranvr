// Closed, non-secret vocabulary for detached PRE attestation members that
// are not issued in one protected run. Import-free on purpose: the reader,
// the sweep, the protected handoff and the tests share one list, so every
// unverified member has exactly one bounded, reviewable reason.
export const DETACHED_PRE_NOT_ISSUED="DETACHED_PRE_ATTESTATION_NOT_ISSUED";

// Reader outcomes. Each is a deliberate refusal to attest one member.
// OUTSIDE_T6_CONDITIONAL_STANDALONE_PATH marks T-24, witnessed and native-tier
// members, which this detached path does not attest. It is a known scope gap,
// not a silent skip, and it must stay visible until a separately reviewed
// path and SQL contract exist.
export const detachedPreNotIssuedReasons=Object.freeze([
 "ADMISSION_LOST",
 "OUTSIDE_T6_CONDITIONAL_STANDALONE_PATH",
 "DEADLINE_PRESSURE_BEFORE_SCOPED_READ",
 "NO_COMMITTED_SCOPED_ROW",
 "ARCHIVE_PRESENCE_CONFLICT",
 "ISSUE_NOT_SELECTED",
 "FIELD_PROOF_UNAVAILABLE",
 "SUPPLEMENTAL_READER_UNAVAILABLE",
 "SUPPLEMENTAL_UNAVAILABLE",
 "SOURCE_MATERIAL_UNAVAILABLE"
]);

// Sweep-level outcomes that are not reader refusals.
export const detachedPreSweepUnverifiedReasons=Object.freeze([
 "ISSUER_REJECTED",
 "MEMBER_EXCEPTION",
 "NOT_EVALUATED"
]);

export const detachedPreUnverifiedReasons=Object.freeze([
 ...detachedPreNotIssuedReasons,
 ...detachedPreSweepUnverifiedReasons
]);

// Exact reconciliation: when stage counts are present, every unverified
// member is counted under exactly one known reason. Absent stages are a
// legacy receipt and stay valid. Returns a frozen object of positive counts.
export function reconcileDetachedPreUnverifiedStages(stages,unverified){
 if(stages===undefined)return undefined;
 const fail=()=>{throw Error("UV022_PRE_ATTEST_STAGES")};
 if(!Number.isSafeInteger(unverified)||unverified<0||stages===null||typeof stages!=="object"||Array.isArray(stages)||
  ![Object.prototype,null].includes(Object.getPrototypeOf(stages)))fail();
 let sum=0;const out={};
 for(const key of Object.keys(stages)){
  const count=stages[key];
  if(!detachedPreUnverifiedReasons.includes(key)||!Number.isSafeInteger(count)||count<0)fail();
  sum+=count;
  if(count>0)out[key]=count;
 }
 if(sum!==unverified)fail();
 return Object.freeze(out);
}
