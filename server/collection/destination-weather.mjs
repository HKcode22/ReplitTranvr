// Weather at the airport a flight is going to, noted beside a record. Origin
// weather is already collected; a record keeps no destination, so this cannot be
// joined afterwards. Public NOAA reports, read in the background and only ever
// looked up in memory, so it cannot delay or fail a record.
import {loadAirportReference,weatherFeatures,forecastFeatures} from "./extended-features.mjs";

import {destinationWeatherAvailable,destinationWeatherCompletion} from "./weather-availability.mjs";

const REREAD_MS=10*60000,CHUNK=400,LARGE=3;
let held=null,reading=null,asked=0;

/** The large airports of the reference table; which of them a flight goes to is
 * only looked up here, never sent anywhere. */
export const watchedAirports=(table=loadAirportReference())=>Object.keys(table).filter(code=>table[code][0]===LARGE&&/^[A-Z]{4}$/.test(code)).sort();

const newest=(rows,field)=>{
 const by=new Map();
 for(const r of Array.isArray(rows)?rows:[])if(typeof r?.icaoId==="string"){
  const old=by.get(r.icaoId);
  if(!old||String(r[field])>String(old[field]))by.set(r.icaoId,r);
 }
 return by;
};

/** Starts a read when the last one is old. Returns nothing to wait for. */
export function refreshDestinationWeather(env=process.env,now=Date.now(),get=fetch,airports=null,completedNow=Date.now){
 if(env.UV022_DESTINATION_WEATHER!=="1"||reading||now-asked<REREAD_MS)return reading;
 asked=now;
 reading=Promise.resolve().then(async()=>{
  const list=airports??watchedAirports(),rows={metar:[],taf:[]};
  await Promise.all(["metar","taf"].flatMap(product=>Array.from({length:Math.ceil(list.length/CHUNK)},async(_,i)=>{
   try{
    const r=await get("https://aviationweather.gov/api/data/"+product+"?ids="+list.slice(i*CHUNK,(i+1)*CHUNK).join(",")+"&format=json",
     {redirect:"error",signal:AbortSignal.timeout(10000),headers:{accept:"application/json"}});
    if(r.status===200)rows[product].push(...JSON.parse((await r.text()).slice(0,4194304)));
   }catch{/* that part stays missing */}
  })));
  const at=destinationWeatherCompletion(now,completedNow());
  if(at!==null&&(rows.metar.length||rows.taf.length))held={at,metar:newest(rows.metar,"obsTime"),taf:newest(rows.taf,"issueTime")};
 }).catch(()=>{}).finally(()=>{reading=null});
 return reading;
}

// Read once as the job starts, so that its first record has it too.
refreshDestinationWeather();

const prefixed=values=>Object.fromEntries(Object.entries(values).map(([name,v])=>["destination_"+name,v]));

/** Only reports published before the anchor, from a read finished by the cutoff.
 * The anchor is when the flight list was received, which is before this job reads
 * the weather, so the read is judged against the cutoff and not the anchor. */
export function destinationWeatherFeatures(destinationIcao,arrivalMs,anchorMs,report=held,cutoffMs=anchorMs){
 if(!Number.isFinite(anchorMs)||!destinationWeatherAvailable(report,cutoffMs))return {};
 const metar=report.metar.get(destinationIcao),taf=report.taf.get(destinationIcao);
 const seen=metar&&metar.obsTime*1000<=anchorMs?metar:null;
 const issued=taf&&Date.parse(taf.issueTime)<=anchorMs?taf:null;
 return prefixed({...weatherFeatures(seen,anchorMs),...forecastFeatures(issued,arrivalMs,anchorMs)});
}
