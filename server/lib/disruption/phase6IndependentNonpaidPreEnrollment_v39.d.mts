/** Exact protected current-calendar nonpaid admission only; no provider authorization. */
export function isP6IndependentNonpaidPreEnrollmentApproved(env:NodeJS.ProcessEnv,horizonMode?:"LATER"|"T24"):boolean;
export function isP6IndependentNonpaidPreExecutionApproved(env:NodeJS.ProcessEnv,horizonMode:"LATER"|"T24"):boolean;
export function createP6IndependentNonpaidT24SingletonEnv<T extends NodeJS.ProcessEnv>(parent:T,digest:string):T&{P5_CD_GH_PRE_ROSTER_SHA256:string};
export function inspectP6IndependentNonpaidPreAdmission(env:NodeJS.ProcessEnv,horizonMode:"LATER"|"T24",mode:"enroll"|"execute"):{admitted:boolean;reasons:string[]};
export function inspectP6IndependentNonpaidPrePreflight(env:NodeJS.ProcessEnv,horizonMode:"LATER"|"T24",mode:"enroll"|"execute"):{admitted:boolean;reasons:string[]};
