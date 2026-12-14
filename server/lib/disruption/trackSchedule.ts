/**
 * When flight tracking scores a flight. Pure, so it can be tested without a
 * database.
 *
 * The trained model has one model per window: 30 minutes, 1, 2, 6 and 24 hours
 * before departure, and a score with h hours left is made by the smallest
 * window of at least h (24 hours beyond that). The retrain learns from the one
 * saved score per flight and window with the most time left, so tracking
 * scores each flight once as it enters each window, just after 24, 6, 2, 1 and
 * 0.5 hours before departure: five scores a flight instead of one an hour.
 */

export const TRACK_POINTS_HOURS = [24, 6, 2, 1, 0.5] as const;

/** The window a score made with `hoursLeft` belongs to (24 for anything beyond a day). */
export function trackWindow(hoursLeft: number): number {
  for (const t of [...TRACK_POINTS_HOURS].reverse()) if (hoursLeft <= t) return t;
  return 24;
}

export interface TrackState {
  /** hours until departure now; null when the date can't be read */
  hoursLeft: number | null;
  /** whether the flight's departure time is known (otherwise hoursLeft assumes local noon) */
  timeKnown: boolean;
  /** hours until departure at each earlier saved score of this flight */
  scoredHoursLeft: Array<number | null>;
  /** hours since tracking last looked at this flight, null when it never has */
  hoursSinceLastCheck: number | null;
}

/** Without a departure time, look the flight up at most this often to learn it. */
export const UNKNOWN_TIME_RETRY_HOURS = 3;
/** Tracking looks at flights from this far before departure. */
export const LOOK_AHEAD_HOURS = 24;

export type TrackAction = { kind: "lookup" } | { kind: "score"; window: number };

/**
 * What to do for a flight now, or null when nothing is due.
 *
 * Without a departure time a score would be filed under the wrong window
 * (the score then assumes local noon), so the flight is first looked up to
 * learn its time, and nothing is saved. With a time, a window is due once the
 * flight is inside it and no saved score falls in it yet. A flight added late
 * gets one score for the window it is in, not one per window it missed.
 */
export function dueAction(s: TrackState): TrackAction | null {
  if (!s.timeKnown) {
    if (s.hoursLeft !== null && (s.hoursLeft > LOOK_AHEAD_HOURS + 12 || s.hoursLeft < -12)) return null;
    if (s.hoursSinceLastCheck !== null && s.hoursSinceLastCheck < UNKNOWN_TIME_RETRY_HOURS) return null;
    return { kind: "lookup" };
  }
  if (s.hoursLeft === null || s.hoursLeft <= 0 || s.hoursLeft > LOOK_AHEAD_HOURS) return null;
  const w = trackWindow(s.hoursLeft);
  // a score made more than a day out (the one a new flight gets) doesn't count for the 24-hour window
  const done = s.scoredHoursLeft.some((h) => h !== null && h > 0 && h <= LOOK_AHEAD_HOURS && trackWindow(h) === w);
  return done ? null : { kind: "score", window: w };
}

/** Units one score is expected to use, for the daily limit (see aerodataboxLimiter.ts). */
export function expectedUnits(action: TrackAction, firstScore: boolean): number {
  if (action.kind === "lookup") return 3; // flight status only
  // flight status 3, plane lookup 3, up to four airport board halves of 3,
  // and the flight number's recent history 6 on its first score
  return 3 + 3 + 12 + (firstScore ? 6 : 0);
}

export interface TrackingConfig {
  enabled: boolean;
  maxUnitsPerDay: number;
  checkEveryMinutes: number;
}

export const DEFAULT_MAX_UNITS_PER_DAY = 1000;

/** TRAVNR_TRACKING=on turns tracking on; TRAVNR_TRACKING_MAX_UNITS caps its daily AeroDataBox units. */
export function trackingConfig(env: Record<string, string | undefined> = process.env): TrackingConfig {
  const enabled = (env.TRAVNR_TRACKING ?? "").trim().toLowerCase() === "on";
  const cap = Number(env.TRAVNR_TRACKING_MAX_UNITS);
  return {
    enabled,
    maxUnitsPerDay: Number.isFinite(cap) && cap > 0 ? Math.floor(cap) : DEFAULT_MAX_UNITS_PER_DAY,
    checkEveryMinutes: 5,
  };
}
