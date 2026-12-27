// Fixed start cadence, skip missed ticks rather than dispatching a burst.
// No promises about horizon availability, clock stability or durable hosting.
export function nextPilotCycleTick(anchor, finishedAt, intervalMs) {
  if (![anchor,finishedAt,intervalMs].every(Number.isSafeInteger) || anchor<0 ||
      finishedAt<anchor || intervalMs<900000 || intervalMs>86400000)
    throw Error('PILOT_CYCLE_CLOCK_OR_INTERVAL_REFUSED');
  const elapsed=finishedAt-anchor;
  const ticks=Math.max(1,Math.ceil(elapsed/intervalMs));
  const nextAt=anchor+ticks*intervalMs;
  if(!Number.isSafeInteger(nextAt))throw Error('PILOT_CYCLE_CLOCK_OR_INTERVAL_REFUSED');
  return {nextAt,delayMs:nextAt-finishedAt,skippedTicks:ticks-1};
}
