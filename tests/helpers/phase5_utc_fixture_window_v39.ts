/** Disposable-PG fixtures only. Preserve the real V0079/V0083 23:50 UTC
 * dispatch blackout; never replace the database clock or weaken its SQL. */
export const PHASE5_FIXTURE_SETUP_TIMEOUT_MS=12*60_000;
export function phase5UtcFixtureWindow(now:number){
 if(!Number.isFinite(now))throw Error("INVALID_DISPOSABLE_FIXTURE_CLOCK");
 const dayUtc=new Date(now).toISOString().slice(0,10),midnight=Date.parse(dayUtc+"T00:00:00.000Z")+24*60*60_000;
 const latest=Math.min(now+15*60_000,midnight-10*60_000-1000);
 return {dayUtc,earliest:Math.max(now-2*60_000,midnight-24*60*60_000),latest,waitUntil:latest-now<=60_000?midnight+1000:null};
}
export async function readPhase5UtcFixtureWindow(readClock:()=>Promise<number>,
 sleep:(ms:number)=>Promise<void>=ms=>new Promise(resolve=>setTimeout(resolve,ms))){
 let now=await readClock(),window=phase5UtcFixtureWindow(now);
 if(window.waitUntil!==null){
  let remaining=window.waitUntil-now;
  // At most the final eleven minutes of the UTC day. Each timer remains
  // short; reread the actual DB clock after waiting, before fixture writes.
  if(remaining<0||remaining>11*60_000+2000)throw Error("DISPOSABLE_FIXTURE_WAIT_BOUND");
  while(remaining>0){const step=Math.min(remaining,30_000);await sleep(step);remaining-=step;}
  now=await readClock();window=phase5UtcFixtureWindow(now);
 }
 if(window.waitUntil!==null)throw Error("DISPOSABLE_FIXTURE_CLOCK_NOT_ADVANCED");
 return {...window,now};
}
