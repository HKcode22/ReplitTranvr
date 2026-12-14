/** How a tracked flight ended, in training-label terms (trainedModel/trackedOutcome.ts). */
import { describe, it, expect } from "vitest";
import { trainingOutcome } from "../server/lib/disruption/trainedModel/trackedOutcome";

const arr = (sched: string, revised?: string, runway?: string) => ({
  scheduledTime: { utc: `2026-12-12 ${sched}Z` },
  ...(revised ? { revisedTime: { utc: `2026-12-12 ${revised}Z` } } : {}),
  ...(runway ? { runwayTime: { utc: `2026-12-12 ${runway}Z` } } : {}),
});

describe("trainingOutcome", () => {
  it("labels an arrival 15+ minutes late as disrupted, using the gate time first", () => {
    expect(trainingOutcome({ status: "Arrived", arrival: arr("14:00", "14:20", "14:10") }))
      .toEqual({ label: 1, status: "Arrived", arrivalDelayMinutes: 20 });
  });
  it("labels an arrival under 15 minutes late, or early, as not disrupted", () => {
    expect(trainingOutcome({ status: "Arrived", arrival: arr("14:00", "14:14") }).label).toBe(0);
    expect(trainingOutcome({ status: "Arrived", arrival: arr("14:00", "13:40") }))
      .toEqual({ label: 0, status: "Arrived", arrivalDelayMinutes: -20 });
  });
  it("falls back to the runway time when there is no gate time", () => {
    expect(trainingOutcome({ status: "Arrived", arrival: arr("14:00", undefined, "14:30") }).arrivalDelayMinutes).toBe(30);
  });
  it("counts cancelled and diverted flights as disrupted", () => {
    for (const s of ["Canceled", "CanceledUncertain", "Cancelled", "Diverted"]) {
      expect(trainingOutcome({ status: s }).label).toBe(1);
    }
    expect(trainingOutcome({ status: 10 }).label).toBe(1); // numeric status code for Canceled
  });
  it("gives no label until the outcome is known", () => {
    for (const s of ["Expected", "EnRoute", "Departed", "Delayed", "Unknown"]) {
      expect(trainingOutcome({ status: s, arrival: arr("14:00", "15:00") }).label).toBeNull();
    }
    expect(trainingOutcome({ status: "Arrived", arrival: { scheduledTime: { utc: "2026-12-12 14:00Z" } } }).label).toBeNull();
    expect(trainingOutcome(null).label).toBeNull();
  });
});
