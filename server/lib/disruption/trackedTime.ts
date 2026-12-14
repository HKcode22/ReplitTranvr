/**
 * The scheduled departure time, as local airport time "HH:MM", from an
 * AeroDataBox flight (FlightStatusResult.raw), or null. Agencies enter local
 * times and the score reads a bare "HH:MM" as local airport time, so the local
 * schedule is what goes into monitored_flights.departure_time.
 */
export function scheduledLocalTime(raw: any): string | null {
  const dep = raw?.departure;
  const v = dep?.scheduledTime?.local ?? dep?.scheduledTimeLocal ?? null;
  if (typeof v !== "string") return null;
  const m = /[T ](\d{2}):(\d{2})/.exec(v);
  return m ? `${m[1]}:${m[2]}` : null;
}
