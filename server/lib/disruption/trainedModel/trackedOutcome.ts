/**
 * How a tracked flight ended, in the training label's terms: arrived 15+
 * minutes late (gate time first, then runway, as the plane lookup reads it),
 * cancelled, or diverted. Reads the raw AeroDataBox flight that
 * flightStatus.ts returns as `raw`.
 *
 * label is null until the outcome is final (still scheduled or in the air,
 * or arrived with no arrival time to compare).
 */
import { statusName, timeMs } from "./aircraftDay.ts";

export interface TrainingOutcome {
  label: 0 | 1 | null;
  status: string;
  arrivalDelayMinutes: number | null;
}

const CANCELLED = new Set(["Canceled", "CanceledUncertain", "Cancelled"]);

export function trainingOutcome(raw: any): TrainingOutcome {
  const status = statusName(raw?.status);
  if (CANCELLED.has(status) || status === "Diverted") return { label: 1, status, arrivalDelayMinutes: null };
  if (status !== "Arrived") return { label: null, status, arrivalDelayMinutes: null };
  const sched = timeMs(raw?.arrival?.scheduledTime);
  const actual = timeMs(raw?.arrival?.revisedTime) ?? timeMs(raw?.arrival?.runwayTime);
  if (sched === null || actual === null) return { label: null, status, arrivalDelayMinutes: null };
  const delay = Math.round((actual - sched) / 60_000);
  return { label: delay >= 15 ? 1 : 0, status, arrivalDelayMinutes: delay };
}
