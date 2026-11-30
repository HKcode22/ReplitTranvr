/**
 * Timestamp taxonomy — V3.9-f.8 cutoff-safety owner.
 *
 * Binding authority: data-collection/plans/V3.9_DataCollectPlan_f.8.md §§6.1, 6.3-6.6, 7,
 * 12.2, 14. Unknown information availability is never deployably eligible.
 */

export interface TimestampTaxonomy {
  scheduledGateOutUtc: Date | null;
  scheduledWheelsOffUtc: Date | null;
  revisedGateOutUtc: Date | null;
  predictedGateOutUtc: Date | null;
  actualGateOutUtc: Date | null;
  actualWheelsOffUtc: Date | null;
  scheduledGateInUtc: Date | null;
  scheduledWheelsOnUtc: Date | null;
  actualGateInUtc: Date | null;
  actualWheelsOnUtc: Date | null;
  locReportedUtc: Date | null;
  lastUpdatedUtc: Date | null;
  receivedAtUtc: Date;
  availableAt: Date | null;
  providerPublishedUtc: Date | null;
}

type ReportedTimestampTarget =
  | "scheduled_gate_out_utc"
  | "revised_gate_out_utc"
  | "predicted_gate_out_utc"
  | "scheduled_gate_in_utc"
  | "revised_gate_in_utc"
  | "predicted_gate_in_utc"
  | `reported_${string}`;

type ActualTimestampTarget =
  | "actual_gate_out_utc"
  | "actual_wheels_off_utc"
  | "actual_gate_in_utc"
  | "actual_wheels_on_utc";

export interface QualifiedPhysicalTimestampSource {
  sourceContractSha256: string;
  rightsEvidenceRef: string;
  actualOnlySemantics: true;
  sameOperatingLegJoin: true;
  availabilityClockField: string;
}

/**
 * Provider-native fields → project milestone aliases. A provider field may
 * enter an actual_* namespace only when the mapping carries the reviewed
 * source-contract, rights, same-leg and availability qualification. The
 * current provider contract has no such qualification, so its runway values
 * remain in reported_* fields.
 */
export type ProviderTimestampMapping =
  | { target: ReportedTimestampTarget; verified: false }
  | {
      target: ActualTimestampTarget;
      verified: true;
      qualification: QualifiedPhysicalTimestampSource;
    };

export const PROVIDER_TO_FAA_MAPPING = {
  "departure.scheduledTime.utc": { target: "scheduled_gate_out_utc", verified: false },
  "departure.revisedTime.utc": { target: "revised_gate_out_utc", verified: false },
  "departure.predictedTime.utc": { target: "predicted_gate_out_utc", verified: false },
  // Keep provider runway fields in an explicitly reported namespace. Even an
  // unverified `actual_*` alias can be mistaken for a certified gate event by
  // downstream mapping code; only a source-qualified adapter may promote it.
  "departure.runwayTime.utc": { target: "reported_departure_runway_time_utc", verified: false },
  "arrival.scheduledTime.utc": { target: "scheduled_gate_in_utc", verified: false },
  "arrival.revisedTime.utc": { target: "revised_gate_in_utc", verified: false },
  "arrival.predictedTime.utc": { target: "predicted_gate_in_utc", verified: false },
  "arrival.runwayTime.utc": { target: "reported_arrival_runway_time_utc", verified: false },
} satisfies Record<string, ProviderTimestampMapping>;

/** Unknown availability is never equivalent to available-before-cutoff. */
export function isAvailableAtCutoff(availableAt: Date | null, cutoffUtc: Date): boolean {
  if (availableAt === null) return false;
  const a = availableAt.getTime();
  const c = cutoffUtc.getTime();
  return Number.isFinite(a) && Number.isFinite(c) && a <= c;
}

/**
 * Generic bitemporal feature eligibility. The feature must have both a known
 * information-availability clock and a known validity start. valid_to may be
 * null to mean still valid. Missing optional features are represented by a
 * missing value/flag at the snapshot layer, NOT by calling an unknown feature
 * "eligible" here.
 */
export function isFeatureEligible(
  informationAvailableAt: Date | null,
  validFrom: Date | null,
  validTo: Date | null,
  cutoffUtc: Date,
): boolean {
  if (informationAvailableAt === null || validFrom === null) return false;
  const info = informationAvailableAt.getTime();
  const from = validFrom.getTime();
  const cutoff = cutoffUtc.getTime();
  if (![info, from, cutoff].every(Number.isFinite)) return false;
  if (info > cutoff || from > cutoff) return false;
  if (validTo !== null) {
    const to = validTo.getTime();
    if (!Number.isFinite(to) || to <= cutoff) return false;
  }
  return true;
}

export function buildSnapshotTimestamps(
  flight: {
    depScheduledUtc?: Date | null;
    depRevisedUtc?: Date | null;
    depRunwayUtc?: Date | null;
    arrScheduledUtc?: Date | null;
    arrRevisedUtc?: Date | null;
    arrRunwayUtc?: Date | null;
    locReportedUtc?: Date | null;
    lastUpdatedUtc?: Date | null;
  },
  receivedAtUtc: Date,
): TimestampTaxonomy {
  return {
    scheduledGateOutUtc: null, // provider-native scheduledTime is NOT a verified FAA gate-out alias
    scheduledWheelsOffUtc: null,
    revisedGateOutUtc: null, // revisedTime may be estimated gate OR runway
    predictedGateOutUtc: null,
    actualGateOutUtc: null,
    actualWheelsOffUtc: null,
    scheduledGateInUtc: null, // provider schedule lacks verified FAA gate-in equivalence
    scheduledWheelsOnUtc: null,
    actualGateInUtc: null,
    actualWheelsOnUtc: null,
    locReportedUtc: flight.locReportedUtc ?? null,
    lastUpdatedUtc: flight.lastUpdatedUtc ?? null,
    receivedAtUtc,
    availableAt: null,
    providerPublishedUtc: null, // cannot equate provider-state-update to published/available time
  };
}
