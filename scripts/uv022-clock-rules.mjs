// Does this Node know the current time zone rules? Airport requests are written in
// local time, so an outdated rule asks for the wrong hour. Offsets are minutes from
// UTC on 15 January 2027, from the official tz database news of 2026. No network.
const AT=Date.parse("2027-01-15T12:00:00Z");
export const EXPECTED=Object.freeze({"America/Vancouver":-420,"America/Edmonton":-360,"America/Inuvik":-360,"America/Winnipeg":-300,
 "Africa/Casablanca":0,"America/Havana":-240,"America/Los_Angeles":-480,"Europe/Paris":60});
// Cuba's change (tz 2026f, 27 October 2026) is not in any Node 24 release yet.
export const AWAITED=Object.freeze(["America/Havana"]);
export function offsetMinutes(ms,zone){
 const p=Object.fromEntries(new Intl.DateTimeFormat("en-US",{timeZone:zone,hourCycle:"h23",year:"numeric",month:"numeric",day:"numeric",hour:"numeric",minute:"numeric"})
  .formatToParts(ms).map(x=>[x.type,Number(x.value)]));
 return (Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute)-ms)/60000;
}
export function clockRules(offset=offsetMinutes){
 const wrong=Object.keys(EXPECTED).filter(z=>offset(AT,z)!==EXPECTED[z]);
 const outdated=wrong.filter(z=>!AWAITED.includes(z));
 return {status:outdated.length?"UV022_CLOCK_RULES_OUTDATED":"UV022_CLOCK_RULES_OK",version:process.versions.tz??null,outdated,awaited:wrong.filter(z=>AWAITED.includes(z))};
}
