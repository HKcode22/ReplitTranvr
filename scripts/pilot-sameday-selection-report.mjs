// Offline aggregation of the existing same-day census log; never starts the feed.
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';

const keys=['normalizedBoardRecords','observedLeadEligible','modelSupported','modelUnsupported',
 'registrationAvailable','registrationMissing','afterPickerCap','excludedByPickerCap',
 'alreadyEnrolledOrAdded','availableForEnrollment','selected','notSelectedAvailable'];
const flags=['completeScheduleCensus','sourceReceiptQualificationVerified','feedIngestionVerified',
 'independentOutcomeVerified','customerReady'];
const denominator='OBSERVED_NORMALIZED_BOARD_LEAD_ELIGIBLE_NOT_ALL_SCHEDULED';
const prefix='same-day selection census: ';
const fail=()=>{throw Error('PILOT_SELECTION_REPORT_REFUSED: inconsistent or malformed census');};
const count=n=>Number.isSafeInteger(n)&&n>=0;
const empty=()=>Object.fromEntries(keys.map(k=>[k,0]));
const add=(to,from)=>{for(const k of keys){to[k]+=from[k];if(!count(to[k]))fail();}};
function valid(w){
 return w&&typeof w.airport==='string'&&/^[A-Z]{3}$/.test(w.airport)&&
 keys.every(k=>count(w[k]))&&flags.every(k=>w[k]===false)&&w.denominator===denominator&&
 w.observedLeadEligible<=w.normalizedBoardRecords&&w.modelSupported+w.modelUnsupported===w.observedLeadEligible&&
 w.registrationAvailable+w.registrationMissing===w.modelSupported&&
 w.registrationShareAmongSupported===(w.modelSupported?w.registrationAvailable/w.modelSupported:null)&&
 w.afterPickerCap+w.excludedByPickerCap===w.registrationAvailable&&
 w.alreadyEnrolledOrAdded+w.availableForEnrollment===w.afterPickerCap&&
 w.selected<=1&&w.selected+w.notSelectedAvailable===w.availableForEnrollment;
}
function summary(t){
 return {...t,registrationShareAmongSupported:t.modelSupported?t.registrationAvailable/t.modelSupported:null,
  selectedShareAmongLeadEligible:t.observedLeadEligible?t.selected/t.observedLeadEligible:null};
}
export function summarizeSelectionLog(lines){
 const totals=empty(),airports=new Map(),seen=new Map();
 let boardCalls=0,windows=0,duplicates=0,records=0;
 for(const line of lines){
  if(typeof line!=='string')fail();
  const i=line.indexOf(prefix);
  if(i<0)continue;
  const stamp=line.slice(0,i).trim();
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(stamp)||
    !Number.isFinite(Date.parse(stamp))||new Date(stamp).toISOString()!==stamp)fail();
  if(line.length>65536)fail();
  const raw=line.slice(i+prefix.length);
  let r;try{r=JSON.parse(raw);}catch{fail();}
  if(!r||r.schema!=='travnr-sameday-selection-census-v1'||r.allScheduledCoverageVerified!==false||
    !count(r.selected)||!count(r.boardCalls)||!Array.isArray(r.airportWindows)||
    r.airportWindows.length>100||!r.airportWindows.every(valid)||
    new Set(r.airportWindows.map(w=>w.airport)).size!==r.airportWindows.length||
    r.airportWindows.reduce((n,w)=>n+w.selected,0)!==r.selected)fail();
  if(seen.has(stamp)){if(seen.get(stamp)!==raw)fail();duplicates++;continue;}
  if(seen.size>=10000)fail();
  seen.set(stamp,raw);records++;boardCalls+=r.boardCalls;if(!count(boardCalls))fail();
  for(const w of r.airportWindows){
   windows++;add(totals,w);
   if(!airports.has(w.airport))airports.set(w.airport,{windows:0,counts:empty()});
   const a=airports.get(w.airport);a.windows++;add(a.counts,w);
  }
 }
 return {schema:'travnr-sameday-selection-log-summary-v1',records,duplicateLogLines:duplicates,
  examinedAirportWindows:windows,boardCalls,totals:summary(totals),
  byAirport:[...airports].sort(([a],[b])=>a.localeCompare(b)).map(([airport,v])=>({airport,windows:v.windows,...summary(v.counts)})),
  denominator:'REPEATED_OBSERVED_AIRPORT_WINDOWS_NOT_UNIQUE_FLIGHTS',
  observedLogRecordsOnly:true,allScheduledCoverageVerified:false,sourceReceiptQualificationVerified:false,
  feedIngestionVerified:false,independentOutcomeVerified:false,customerReady:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const lines=[];
  for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
   if(!line.includes(prefix))continue;
   if(lines.length>=20000||line.length>65536)fail();
   lines.push(line);
  }
  console.log(JSON.stringify(summarizeSelectionLog(lines),null,2));
 }catch{console.error('PILOT_SELECTION_REPORT_REFUSED: no summary emitted');process.exitCode=1;}
}
