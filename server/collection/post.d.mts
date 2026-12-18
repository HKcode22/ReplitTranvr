export function prepareReviewedPhysicalTargetObservation(input:{candidate:unknown;mapping:unknown;derivedPacketSha256:string;observedAtUtc:string;censoring?:"observed"|"censored"|"missing"|"not_due"}):{
 releaseRowId:string;scheduledGateOutUtc:string;actualGateOutUtc:string|null;scheduleObservedAtUtc:string;actualObservedAtUtc:string|null;
 scheduleObservationEvidenceSha256:string;actualObservationEvidenceSha256:string|null;sourceObservationCount:number;
 mappingCreatedAtUtc:string;mappingExpiresAtUtc:string;derivedAtUtc:string;censoring:"observed"|"censored"|"missing"|"not_due"
};

export function snapshotReviewedPhysicalEvidence(raw:unknown):Readonly<{candidate:Readonly<Record<string,unknown>>;mapping:Readonly<Record<string,unknown>>}>;
