// Delay and cancellation history from BTS "Reporting Carrier On-Time
// Performance" monthly files (items 59 and 64). Offline only: nothing here is
// called by collection, and it downloads nothing.
//
//   node scripts/uv022-bts-history.mjs snapshot FILE.csv AVAILABLE_AT_UTC SNAPSHOT.json
//
// BTS publishes months late, so a snapshot says when its file was available to
// us, and rates() ignores it for any record made before then. US airports only.
// These are observed delays: a different thing from the schedule-revision label.
import {createHash} from "node:crypto";
import {createReadStream,writeFileSync} from "node:fs";
import {resolve} from "node:path";
import {createInterface} from "node:readline";
import {pathToFileURL} from "node:url";

export const WINDOWS_DAYS=Object.freeze([30,90,365]);
export const MINIMUM_FLIGHTS=20;
// A window is only reported when the files cover nearly all of its days.
export const MINIMUM_DAY_COVERAGE=0.9;
const COLUMNS=["FlightDate","Reporting_Airline","Origin","Dest","DepDel15","Cancelled","Diverted"];
const DAY_MS=86400000;
const need=(x,code)=>{if(!x)throw new Error("UV022_BTS_"+code)};

export function csvFields(line){
 const out=[];let field="",quoted=false;
 for(let i=0;i<line.length;i++){
  const c=line[i];
  if(quoted){if(c!=='"')field+=c;else if(line[i+1]==='"'){field+='"';i++}else quoted=false}
  else if(c==='"')quoted=true;
  else if(c===","){out.push(field);field=""}
  else field+=c;
 }
 need(!quoted,"UNFINISHED_QUOTE");
 out.push(field);return out;
}

const flag=(text,code)=>{if(text==="")return null;const n=Number(text);need(n===0||n===1,code);return n===1};

/** Daily counts per airport, airline at an airport, and route. */
export async function aggregate(lines){
 let header=null;const days=new Map();let flights=0;
 for await(const raw of lines){
  const line=raw.replace(/^\uFEFF/,"").replace(/\r$/,"");
  if(!line)continue;
  const fields=csvFields(line);
  if(!header){
   header=Object.fromEntries(COLUMNS.map(name=>[name,fields.indexOf(name)]));
   for(const name of COLUMNS)need(header[name]>=0,"COLUMN_MISSING_"+name.toUpperCase());
   continue;
  }
  const at=name=>fields[header[name]]??"";
  const date=at("FlightDate"),carrier=at("Reporting_Airline"),origin=at("Origin"),dest=at("Dest");
  need(/^\d{4}-\d{2}-\d{2}$/.test(date)&&/^[A-Z0-9]{2,3}$/.test(carrier)&&/^[A-Z0-9]{3}$/.test(origin)&&/^[A-Z0-9]{3}$/.test(dest),"ROW_SHAPE");
  const cancelled=flag(at("Cancelled"),"CANCELLED_VALUE"),diverted=flag(at("Diverted"),"DIVERTED_VALUE"),late=flag(at("DepDel15"),"DEPDEL15_VALUE");
  need(cancelled!==null&&diverted!==null,"ROW_SHAPE");
  // A cancelled flight is never counted as on time, and an unknown delay is not counted at all.
  const known=!cancelled&&late!==null;
  if(!days.has(date))days.set(date,new Map());
  const day=days.get(date);
  for(const key of [`O:${origin}`,`C:${origin}:${carrier}`,`R:${origin}:${dest}`]){
   const c=day.get(key)??[0,0,0,0,0];
   c[0]+=1;c[1]+=known?1:0;c[2]+=known&&late?1:0;c[3]+=cancelled?1:0;c[4]+=diverted?1:0;
   day.set(key,c);
  }
  flights+=1;
 }
 need(header&&flights>0,"NO_FLIGHTS");
 return {flights,days:Object.fromEntries([...days].sort().map(([d,m])=>[d,Object.fromEntries(m)]))};
}

export function snapshot({days,flights},{availableAtUtc,fileSha256}){
 const available=Date.parse(availableAtUtc),dates=Object.keys(days).sort();
 need(Number.isFinite(available)&&/Z$/.test(availableAtUtc),"AVAILABLE_AT_UTC_REQUIRED");
 need(available>Date.parse(dates.at(-1)+"T00:00:00Z")+DAY_MS,"AVAILABLE_BEFORE_THE_FLIGHTS");
 need(/^[0-9a-f]{64}$/.test(fileSha256),"FILE_DIGEST");
 return {schema:"uv022.bts-history.v1",availableAtUtc,fileSha256,flights,firstDate:dates[0],lastDate:dates.at(-1),days};
}

/** Rates as they could have been known at asOfUtc. A missing input stays null. */
export function rates(snapshots,{asOfUtc,origin,dest,carrier}){
 const asOf=Date.parse(asOfUtc);need(Number.isFinite(asOf),"AS_OF_REQUIRED");
 // Where two files hold the same day, the one that became available later wins.
 const days=new Map();
 for(const s of [...snapshots].sort((a,b)=>Date.parse(a.availableAtUtc)-Date.parse(b.availableAtUtc))){
  need(s?.schema==="uv022.bts-history.v1","SNAPSHOT_SCHEMA");
  if(Date.parse(s.availableAtUtc)>asOf)continue;
  for(const [date,counts] of Object.entries(s.days))days.set(date,counts);
 }
 const last=[...days.keys()].sort().at(-1),out={};
 const keys={origin:origin?`O:${origin}`:null,carrier_origin:origin&&carrier?`C:${origin}:${carrier}`:null,route:origin&&dest?`R:${origin}:${dest}`:null};
 out.bts_history_age_days=last?Math.floor((asOf-Date.parse(last+"T00:00:00Z"))/DAY_MS):null;
 for(const window of WINDOWS_DAYS){
  const from=last?new Date(Date.parse(last+"T00:00:00Z")-(window-1)*DAY_MS).toISOString().slice(0,10):null;
  const inside=last?[...days].filter(([date])=>date>=from):[];
  const covered=inside.length>=Math.ceil(window*MINIMUM_DAY_COVERAGE);
  for(const [level,key] of Object.entries(keys)){
   const t=[0,0,0,0,0];
   if(covered&&key)for(const [,counts] of inside){const c=counts[key];if(c)for(let i=0;i<5;i++)t[i]+=c[i]}
   const share=(part,whole)=>whole>=MINIMUM_FLIGHTS?Math.round(1000*part/whole)/10:null;
   out[`bts_${level}_late_share_pct_${window}d`]=share(t[2],t[1]);
   out[`bts_${level}_cancelled_share_pct_${window}d`]=share(t[3],t[0]);
  }
 }
 return out;
}

// BTS names airports by their three-letter US code and airlines by their
// two-character code; flight records carry the ICAO forms. Only the certain
// cases are translated. Outside the K prefix (Alaska, Hawaii, territories) the
// two codes often differ, so those stay missing rather than guessed.
export const BTS_CARRIER_BY_ICAO=Object.freeze({AAL:"AA",AAY:"G4",ASA:"AS",ASH:"YV",DAL:"DL",EDV:"9E",ENY:"MQ",FFT:"F9",HAL:"HA",
 JBU:"B6",JIA:"OH",NKS:"NK",PDT:"PT",RPA:"YX",SKW:"OO",SWA:"WN",UAL:"UA"});
export const btsAirport=icao=>/^K[A-Z]{3}$/.test(icao??"")?icao.slice(1):null;

/** rates() for a flight named the way our records name it. */
export function flightRates(snapshots,{asOfUtc,origin,destination,airline}){
 return rates(snapshots,{asOfUtc,origin:btsAirport(origin),dest:btsAirport(destination),carrier:BTS_CARRIER_BY_ICAO[airline]??null});
}

async function main(argv){
 const [command,file,availableAtUtc,output]=argv;
 need(command==="snapshot"&&file&&availableAtUtc&&output,"USAGE");
 const hash=createHash("sha256"),stream=createReadStream(file);
 stream.on("data",chunk=>hash.update(chunk));
 const counted=await aggregate(createInterface({input:stream,crlfDelay:Infinity}));
 const made=snapshot(counted,{availableAtUtc,fileSha256:hash.digest("hex")});
 writeFileSync(output,JSON.stringify(made)+"\n",{flag:"wx"});
 console.log(JSON.stringify({flights:made.flights,firstDate:made.firstDate,lastDate:made.lastDate}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)
 main(process.argv.slice(2)).catch(e=>{console.error(/^UV022_[A-Z0-9_]+$/.test(e?.message)?e.message:"UV022_BTS_FAILED "+(e?.code??""));process.exitCode=1});
