// What the FAA says is slowing a US airport right now, noted beside a record.
// The feed is public US government data. It is read in the background and only
// ever looked up in memory, so it cannot delay or fail a record.
export const FAA_URL="https://nasstatus.faa.gov/api/airport-status-information";
const FRESH_MS=15*60000,REREAD_MS=5*60000;
let held=null,reading=null,asked=0;

const PROGRAMS=[[/ground stop/i,"ground_stop"],[/ground delay/i,"ground_delay"],[/arrival\/departure delay|airspace flow/i,"delay"]];
/** Airport codes by kind of programme. Closure notices are mostly about general
 * aviation, so they are left out. */
export function parseFaaStatus(xml){
 if(typeof xml!=="string"||!xml.includes("<AIRPORT_STATUS_INFORMATION"))return null;
 const out={ground_stop:new Set(),ground_delay:new Set(),delay:new Set()};
 for(const block of xml.split("<Delay_type>").slice(1)){
  const name=/<Name>([^<]*)<\/Name>/.exec(block)?.[1]??"";
  const kind=PROGRAMS.find(([pattern])=>pattern.test(name))?.[1];
  if(kind)for(const m of block.matchAll(/<ARPT>([A-Z0-9]{3})<\/ARPT>/g))out[kind].add(m[1]);
 }
 return out;
}

// The FAA names airports by their three-letter US codes.
const OTHER={TJSJ:"SJU",PANC:"ANC",PHNL:"HNL"};
export const faaCode=icao=>OTHER[icao]??(/^K[A-Z]{3}$/.test(icao??"")?icao.slice(1):null);

/** Starts a read when the last one is old. Returns nothing to wait for. */
export function refreshFaa(env=process.env,now=Date.now(),get=fetch){
 if(env.UV022_FAA_STATUS!=="1"||reading||now-asked<REREAD_MS)return reading;
 asked=now;
 reading=Promise.resolve().then(()=>get(FAA_URL,{signal:AbortSignal.timeout(4000),redirect:"error"}))
  .then(async r=>{const parsed=r.ok?parseFaaStatus((await r.text()).slice(0,1048576)):null;if(parsed)held={at:now,parsed}})
  .catch(()=>{}).finally(()=>{reading=null});
 return reading;
}

// Read once as the job starts, so that its first record has it too.
refreshFaa();

/** Only a report read by the record's cutoff, and not long before it. The flight
 * list can arrive hours before the record is made, so its arrival time is not
 * the bound: judged against that, every reading was dropped. */
export function faaFeatures(originIcao,destinationIcao,cutoffMs,report=held){
 if(!report||!Number.isFinite(cutoffMs)||cutoffMs-report.at>FRESH_MS||report.at>cutoffMs)return {};
 const side=(name,icao)=>{const code=faaCode(icao);return code?Object.fromEntries(Object.entries(report.parsed).map(([kind,set])=>[name+"_faa_"+kind,+set.has(code)])):{}};
 return {...side("origin",originIcao),...side("destination",destinationIcao)};
}
