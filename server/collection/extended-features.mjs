// More record inputs than the signed field rules hold, worked out from the
// same stored departure board and the same dated weather report as the signed
// record. They are kept in their own table, keyed by the record, so they can
// never change or block a signed record. Nothing here is an identity or a time:
// only counts, coarse steps, shares and public weather values.
import {createHash} from "node:crypto";
import {appendFileSync,readFileSync} from "node:fs";
import {loadPolicy,licensedAllowed} from "./retention-policy.mjs";

const REGISTRY_FILE=new URL("../../config/phase6b/extended-features.json",import.meta.url);
// Each file is approved on its own, so adding a list never voids an approval.
const REGISTRY_FILES=[REGISTRY_FILE,new URL("../../config/phase6b/extended-features-2.json",import.meta.url),
 new URL("../../config/phase6b/extended-features-history.json",import.meta.url),
 new URL("../../config/phase6b/extended-features-reference.json",import.meta.url),
 new URL("../../config/phase6b/extended-features-faa.json",import.meta.url),
 new URL("../../config/phase6b/extended-features-3.json",import.meta.url),
 new URL("../../config/phase6b/extended-features-context.json",import.meta.url)];
const NAME=/^[a-z][a-z0-9_]{2,60}$/;
const STATUS=["Unknown","Expected","EnRoute","CheckIn","Boarding","GateClosed","Departed","Delayed","Approaching","Arrived","Canceled","Diverted","CanceledUncertain"];
const HOUR=3600000;
export const HISTORY_SOURCE="AERODATABOX_BOARD_HISTORY";
export const REFERENCE_SOURCE="AIRPORT_REFERENCE";
export const SAMPLING_SOURCE="SAMPLING_PLAN";
// A share of fewer departures than this says little, so it stays missing.
export const HISTORY_MINIMUM=20;

export function loadExtendedRegistry(bytes=readFileSync(REGISTRY_FILE)){
 const r=JSON.parse(bytes.toString("utf8"));
 if(r.schema!=="travnr.uv022.extended-features.v1"||!Number.isSafeInteger(r.version)||!Array.isArray(r.features)||!r.features.length||
  !r.features.every(f=>NAME.test(f.name)&&["AERODATABOX_BOARD","NOAA_METAR","NOAA_TAF",HISTORY_SOURCE,REFERENCE_SOURCE,SAMPLING_SOURCE,"FAA_STATUS"].includes(f.source)&&["integer","number"].includes(f.type)&&Number.isFinite(f.min)&&Number.isFinite(f.max)&&f.min<=f.max)||
  new Set(r.features.map(f=>f.name)).size!==r.features.length)throw Error("UV022_EXTENDED_REGISTRY");
 return Object.freeze({sha256:createHash("sha256").update(bytes).digest("hex"),version:r.version,features:r.features});
}

export const loadExtendedParts=()=>REGISTRY_FILES.map(file=>loadExtendedRegistry(readFileSync(file)));

/** One definition over several files. A single file keeps its own digest. */
export function joinRegistries(parts){
 if(!parts.length)return null;
 const features=parts.flatMap(p=>p.features);
 if(new Set(features.map(f=>f.name)).size!==features.length)throw Error("UV022_EXTENDED_REGISTRY");
 return Object.freeze({sha256:parts.length===1?parts[0].sha256:createHash("sha256").update(parts.map(p=>p.sha256).join(":")).digest("hex"),
  version:Math.max(...parts.map(p=>p.version)),features});
}

const utc=x=>{const t=typeof x?.utc==="string"?Date.parse(x.utc.replace(" ","T")):NaN;return Number.isFinite(t)?t:null};
// "2027-01-02 08:15+08:00": the airport's own clock, read as written.
const local=x=>/^(\d{4})-(\d\d)-(\d\d)[T ](\d\d):/.exec(typeof x?.local==="string"?x.local:"");
const text=v=>typeof v==="string"&&v.trim()?v.trim():null;
const cancelled=s=>typeof s==="string"&&/^cancell?ed( ?uncertain)?$/i.test(s.trim());
const shared=r=>r.codeshareStatus==="IsCodeshared"||r.codeshareStatus===2;
const share=(part,whole)=>whole?Math.round(100*part/whole):null;
const step=ms=>Math.round(ms/300000);
const operator=r=>text(r.airline?.icao)??text(r.airline?.iata);
const destination=r=>text(r.arrival?.airport?.icao);
const revision=r=>{const s=utc(r.departure?.scheduledTime),v=utc(r.departure?.revisedTime);return s===null||v===null?null:v-s};

// Single aisle, twin aisle or smaller, from the model name. Unknown stays missing.
export function sizeClass(model){
 const m=text(model)?.toUpperCase();
 if(!m)return null;
 if(/\b(A3[345]0|A380|B?7[4678]7|767|777|787|MD-?11|IL-?96)/.test(m))return 3;
 if(/(ATR|DASH|DHC|CRJ|ERJ|EMBRAER (1[34]5|17|19)|E1[3479][05]|SAAB|FOKKER|TWIN OTTER|BEECH|CESSNA)/.test(m))return 1;
 if(/(A2[12]0|A3[12][019]|B?7[235]7|MAX|C919|C909|ARJ|MD-?[89])/.test(m))return 2;
 return null;
}

const offsetHours=x=>{const m=/([+-])(\d\d):(\d\d)$/.exec(typeof x?.local==="string"?x.local:"");return m?(m[1]==="-"?-1:1)*(+m[2]+ +m[3]/60):null};
// The country part of an airport code: one letter for the US, Canada,
// Australia and China, two elsewhere. A rough rule, not reference data.
const region=icao=>/^[A-Z0-9]{4}$/.test(icao??"")?(/^([KCY]|Z[^KM])/.test(icao)?icao[0]:icao.slice(0,2)):null;
const quarters=ms=>Math.round(ms/900000);
const median=list=>list.length?[...list].sort((a,b)=>a-b)[Math.floor((list.length-1)/2)]:null;

/** Every board input for one flight. `rows` are the departures of the stored
 * response; `self` is the flight's own row. */
export function boardFeatures(rows,self,originIcao=null){
 const at=utc(self.departure?.scheduledTime);
 if(at===null)return {};
 const operated=rows.filter(r=>!shared(r)&&r.isCargo!==true&&r.isPrivate!==true&&utc(r.departure?.scheduledTime)!==null);
 const others=operated.filter(r=>r!==self);
 const when=r=>utc(r.departure.scheduledTime);
 const between=(from,to)=>others.filter(r=>when(r)>=from&&when(r)<to).length;
 const revised=list=>list.filter(r=>revision(r)!==null);
 const late=list=>share(revised(list).filter(r=>revision(r)>=900000).length,revised(list).length);
 const delays=revised(operated).map(revision).sort((a,b)=>a-b);
 const boardMedian=median(delays);
 const sameDestination=destination(self)?others.filter(r=>destination(r)===destination(self)):null;
 const sameOperator=operator(self)?others.filter(r=>operator(r)===operator(self)):null;
 const terminal=text(self.departure?.terminal);
 const l=local(self.departure.scheduledTime);
 const weekday=l?new Date(Date.UTC(+l[1],+l[2]-1,+l[3])).getUTCDay():null;
 const arrival=utc(self.arrival?.scheduledTime),arrivalRevised=utc(self.arrival?.revisedTime);
 const status=STATUS.indexOf(self.status);
 const present=v=>text(v)===null?0:1;
 const live=x=>Array.isArray(x?.quality)?+x.quality.includes("Live"):null;
 const predicted=r=>{const s=utc(r.departure?.scheduledTime),v=utc(r.departure?.predictedTime);return s===null||v===null?null:v-s};
 const arrivalPredicted=utc(self.arrival?.predictedTime);
 const cancelledShare=list=>share(list.filter(r=>cancelled(r.status)).length,list.length);
 const lastHour=others.filter(r=>when(r)>=at-HOUR&&when(r)<at),lastThree=others.filter(r=>when(r)>=at-3*HOUR&&when(r)<at);
 const newest=list=>list.reduce((best,r)=>best===null||when(r)>when(best)?r:best,null);
 const previous=sameDestination?newest(sameDestination.filter(r=>when(r)<at)):null;
 const next=sameDestination?sameDestination.map(when).filter(t=>t>at):[];
 const gate=text(self.departure?.gate);
 const atGate=gate?newest(others.filter(r=>text(r.departure?.gate)===gate&&when(r)<at)):null;
 const operatorMedian=sameOperator?median(revised(sameOperator).map(revision)):null;
 const sameTerminal=terminal?others.filter(r=>text(r.departure?.terminal)===terminal):null;
 const offsets=[offsetHours(self.departure.scheduledTime),offsetHours(self.arrival?.scheduledTime)];
 const arrivalLocal=local(self.arrival?.scheduledTime);
 const home=region(originIcao),away=region(destination(self));
 const stepOrNull=v=>v===null?null:step(v);
 const country=r=>text(r.arrival?.airport?.countryCode);
 const sameCountry=country(self)?others.filter(r=>country(r)===country(self)):null;
 const forecast=operated.filter(r=>predicted(r)!==null);
 const marked=operated.map(r=>live(r.departure)).filter(v=>v!==null);
 return {
  predicted_departure_step:stepOrNull(predicted(self)),
  predicted_arrival_step:arrival===null||arrivalPredicted===null?null:step(arrivalPredicted-arrival),
  departure_runway_assigned:present(self.departure?.runway),
  arrival_gate_assigned:present(self.arrival?.gate),
  baggage_belt_assigned:present(self.arrival?.baggageBelt),
  live_arrival_data:live(self.arrival),
  arrival_hour_local:arrivalLocal?+arrivalLocal[4]:null,
  clock_offset_change_hours:offsets.includes(null)?null:offsets[1]-offsets[0],
  same_code_region_as_origin:home===null||away===null?null:+(home===away),
  board_minutes_before_quarter_hours:quarters(at-Math.min(at,...operated.map(when))),
  departures_previous_three_hours:lastThree.length,
  previous_hour_late_share_pct:late(lastHour),
  previous_three_hours_late_share_pct:late(lastThree),
  previous_three_hours_cancelled_share_pct:cancelledShare(lastThree),
  same_destination_previous_gap_quarter_hours:previous?quarters(at-when(previous)):null,
  same_destination_previous_revision_step:previous?stepOrNull(revision(previous)):null,
  same_destination_next_gap_quarter_hours:next.length?quarters(Math.min(...next)-at):null,
  same_gate_previous_gap_quarter_hours:atGate?quarters(at-when(atGate)):null,
  same_gate_previous_revision_step:atGate?stepOrNull(revision(atGate)):null,
  same_operator_delay_median_step:operatorMedian===null?null:step(operatorMedian),
  same_terminal_late_share_pct:sameTerminal?late(sameTerminal):null,
  board_live_share_pct:share(marked.filter(Boolean).length,marked.length),
  board_predicted_late_share_pct:share(forecast.filter(r=>predicted(r)>=900000).length,forecast.length),
  same_country_departures:sameCountry?sameCountry.length:null,
  same_country_late_share_pct:sameCountry?late(sameCountry):null,
  block_quarter_hours:arrival===null||arrival<=at?null:Math.round((arrival-at)/900000),
  departure_revision_step:revision(self)===null?null:step(revision(self)),
  arrival_revision_step:arrival===null||arrivalRevised===null?null:step(arrivalRevised-arrival),
  departure_hour_local:l?+l[4]:null,
  departure_weekday_local:weekday,
  departure_month_local:l?+l[2]:null,
  weekend_departure:weekday===null?null:+(weekday===0||weekday===6),
  night_departure:l?+(+l[4]>=22||+l[4]<6):null,
  status_code:status<0?null:status,
  shared_service_partners:rows.filter(r=>r!==self&&shared(r)&&utc(r.departure?.scheduledTime)===at&&destination(r)===destination(self)).length,
  aircraft_assigned:+(present(self.aircraft?.reg)||present(self.aircraft?.modeS)),
  aircraft_size_class:sizeClass(self.aircraft?.model),
  gate_assigned:present(self.departure?.gate),
  terminal_assigned:present(self.departure?.terminal),
  checkin_desk_assigned:present(self.departure?.checkInDesk),
  arrival_terminal_assigned:present(self.arrival?.terminal),
  live_departure_data:live(self.departure),
  departures_previous_hour:between(at-HOUR,at),
  departures_next_hour:between(at+1,at+HOUR+1),
  departures_same_quarter_hour:between(Math.floor(at/900000)*900000,Math.floor(at/900000)*900000+900000),
  board_departures:operated.length,
  board_destinations:new Set(operated.map(destination).filter(Boolean)).size,
  board_operators:new Set(operated.map(operator).filter(Boolean)).size,
  board_revised_share_pct:share(revised(operated).length,operated.length),
  board_late_share_pct:late(others),
  board_delay_median_step:boardMedian===null?null:step(boardMedian),
  board_delay_max_step:delays.length?step(delays.at(-1)):null,
  board_cancelled_share_pct:share(operated.filter(r=>cancelled(r.status)).length,operated.length),
  board_delayed_status_share_pct:share(operated.filter(r=>r.status==="Delayed").length,operated.length),
  earlier_late_share_pct:late(others.filter(r=>when(r)<at)),
  same_destination_departures:sameDestination?sameDestination.length:null,
  same_destination_late_share_pct:sameDestination?late(sameDestination):null,
  same_operator_departures:sameOperator?sameOperator.length:null,
  same_operator_late_share_pct:sameOperator?late(sameOperator):null,
  same_operator_cancelled:sameOperator?sameOperator.filter(r=>cancelled(r.status)).length:null,
  same_terminal_departures_hour:terminal?others.filter(r=>text(r.departure?.terminal)===terminal&&Math.abs(when(r)-at)<=HOUR/2).length:null
 };
}

/** Public NOAA values at full precision, from the one report chosen for the record. */
const numeric=v=>typeof v==="number"&&Number.isFinite(v)?v:null;
const miles=v=>numeric(v)??(/^[0-9]+(\.[0-9]+)?\+?$/.test(v??"")?Number.parseFloat(v):null);
const lowestCeiling=clouds=>{
 const bases=(Array.isArray(clouds)?clouds:[]).filter(c=>["BKN","OVC","VV","OVX"].includes(c?.cover)&&numeric(c.base)!==null).map(c=>c.base);
 return bases.length?Math.min(...bases):null;
};
const precipitation=codes=>+/(RA|SN|DZ|PL|GR|GS|SG|IC|UP)/.test(codes),thunder=codes=>+/TS/.test(codes),murk=codes=>+/(FG|BR|HZ|FU)/.test(codes);
const codesOf=g=>typeof g?.wxString==="string"?g.wxString:"";

export function weatherFeatures(report,anchorMs){
 if(!report)return {};
 const codes=codesOf(report);
 return {wx_temperature_c:numeric(report.temp),wx_dewpoint_c:numeric(report.dewp),wx_wind_direction_deg:numeric(report.wdir),
  wx_wind_speed_kt:numeric(report.wspd),wx_wind_gust_kt:numeric(report.wgst),wx_visibility_sm:miles(report.visib),wx_altimeter_hpa:numeric(report.altim),
  wx_ceiling_ft:lowestCeiling(report.clouds),
  wx_precipitation:precipitation(codes),wx_thunderstorm:thunder(codes),wx_low_visibility_weather:murk(codes),
  wx_report_age_minutes:numeric(report.obsTime)===null?null:Math.max(0,Math.round((anchorMs-report.obsTime*1000)/60000))};
}

/** Wind along and across a runway such as "16R". Runway numbers are magnetic
 * and reported wind is true, so this is an estimate. */
export function runwayWindFeatures(report,runway){
 const heading=/^(?:RW)?(0[1-9]|[12][0-9]|3[0-6])[LCR]?$/.exec(typeof runway==="string"?runway.trim().toUpperCase():"");
 const speed=numeric(report?.wspd),direction=numeric(report?.wdir);
 if(!heading||speed===null||direction===null)return {};
 const angle=(direction-10*Number(heading[1]))*Math.PI/180;
 return {wx_crosswind_estimate_kt:Math.round(Math.abs(speed*Math.sin(angle))),wx_headwind_estimate_kt:Math.round(speed*Math.cos(angle))+0};
}

/** What a forecast issued before the record said about the departure time.
 * Lasting groups are read in order; temporary ones are kept apart. */
export function forecastFeatures(forecast,atMs,anchorMs){
 const groups=Array.isArray(forecast?.fcsts)?forecast.fcsts:[],at=atMs/1000;
 if(!Number.isFinite(at)||!(at>=forecast?.validTimeFrom&&at<forecast?.validTimeTo))return {};
 let prevailing=null;
 for(const g of groups){
  if(!(g?.timeFrom<=at))continue;
  // A lasting group holds until another replaces it, whatever end it states.
  if(g.fcstChange===null||g.fcstChange==="FM")prevailing={...g};
  // A gradual change replaces only what it names.
  else if(g.fcstChange==="BECMG"&&prevailing)prevailing={...prevailing,
   ...Object.fromEntries(Object.entries(g).filter(([,v])=>v!==null&&!(Array.isArray(v)&&!v.length)))};
 }
 if(!prevailing)return {};
 const temporary=groups.filter(g=>["TEMPO","PROB"].includes(g?.fcstChange)&&g.timeFrom<=at&&at<g.timeTo);
 const lowest=list=>{const known=list.filter(v=>v!==null);return known.length?Math.min(...known):null};
 const issued=Date.parse(forecast.issueTime);
 return {taf_wind_speed_kt:numeric(prevailing.wspd),taf_wind_gust_kt:numeric(prevailing.wgst),taf_visibility_sm:miles(prevailing.visib),
  taf_ceiling_ft:lowestCeiling(prevailing.clouds),taf_precipitation:precipitation(codesOf(prevailing)),taf_thunderstorm:thunder(codesOf(prevailing)),
  taf_low_visibility_weather:murk(codesOf(prevailing)),
  taf_temporary_precipitation:+temporary.some(g=>precipitation(codesOf(g))),taf_temporary_thunderstorm:+temporary.some(g=>thunder(codesOf(g))),
  taf_temporary_visibility_sm:lowest(temporary.map(g=>miles(g.visib))),taf_temporary_ceiling_ft:lowest(temporary.map(g=>lowestCeiling(g.clouds))),
  taf_issue_age_hours:Number.isFinite(issued)?Math.max(0,Math.round((anchorMs-issued)/360000)/10):null};
}

/** Only registered names, only in range; everything else is missing. */
const SLOT_CODES=["HUB","MID_A","MID_B","REGIONAL"];
/** Our own sampling choice for the request this flight came from. Without it a
 * kept record cannot be reported by slot, region or split, nor held out by airport. */
export function contextFeatures({runDayIndex,slot,airportIcao}={}){
 const code=/^[A-Z]{4}$/.test(airportIcao??"")?[...airportIcao].reduce((n,c)=>n*26+c.charCodeAt(0)-65,0):null;
 return {sample_run_day_index:Number.isInteger(runDayIndex)?runDayIndex:null,
  sample_slot_code:SLOT_CODES.includes(slot)?SLOT_CODES.indexOf(slot):null,sample_airport_code:code};
}
export const airportOfCode=n=>Number.isInteger(n)&&n>=0&&n<456976?
 [3,2,1,0].map(i=>String.fromCharCode(65+Math.floor(n/26**i)%26)).join(""):null;

export function boundedFeatures(values,registry){
 return Object.fromEntries(registry.features.map(f=>{
  const v=values[f.name];
  return [f.name,typeof v==="number"&&Number.isFinite(v)&&(f.type!=="integer"||Number.isSafeInteger(v))&&v>=f.min&&v<=f.max?v+0:null];
 }));
}

// The airport table is part of what was approved: the registry names its digest,
// so a changed table stops being used until the registry is approved again.
let airportTable;
export function loadAirportReference(root=new URL("../../",import.meta.url)){
 const registry=JSON.parse(readFileSync(new URL("config/phase6b/extended-features-reference.json",root),"utf8"));
 const bytes=readFileSync(new URL(registry.reference.file,root));
 if(createHash("sha256").update(bytes).digest("hex")!==registry.reference.sha256)throw Error("UV022_AIRPORT_REFERENCE_CHANGED");
 return JSON.parse(bytes.toString("utf8")).airports;
}

/** Fixed facts about the two airports of a flight, in coarse steps. */
export function referenceFeatures(originIcao,destinationIcao,table){
 const read=code=>{const a=table?.[code];return a?{size:a[0],lat:a[1],lon:a[2],elevation:a[3],country:a[4],runways:a[5],longest:a[6]}:null};
 const from=read(originIcao),to=read(destinationIcao);
 const thousands=v=>typeof v==="number"?Math.floor(v/1000):null;
 const side=(name,a)=>a?{[name+"_size_class"]:a.size,[name+"_runways"]:a.runways,
  [name+"_longest_runway_1000ft"]:thousands(a.longest),[name+"_elevation_band_1000ft"]:thousands(a.elevation)}:{};
 const rad=d=>d*Math.PI/180;
 const km=from&&to?12742*Math.asin(Math.sqrt(Math.sin(rad(to.lat-from.lat)/2)**2+
  Math.cos(rad(from.lat))*Math.cos(rad(to.lat))*Math.sin(rad(to.lon-from.lon)/2)**2)):null;
 return {...side("origin",from),...side("destination",to),
  ...(km===null?{}:{route_distance_band_250km:Math.floor(km/250),route_domestic:+(from.country===to.country)})};
}
export function airportFeatures(originIcao,destinationIcao){
 try{return referenceFeatures(originIcao,destinationIcao,airportTable??=loadAirportReference());}catch{return {};}
}

// Notes a job takes while it works, written to a file that a later, separate
// step publishes. Off unless the job names the file. Never throws: a note must
// never cost a record.
/** One airport's counts for one board window: what history is built from. */
export function summarizeBoard(rows,{airport,windowStartMs,windowEndMs,observedAtMs}){
 const list=Array.isArray(rows)?rows.filter(r=>r&&typeof r==="object"&&!shared(r)):[];
 if(!/^[A-Z]{4}$/.test(airport??"")||![windowStartMs,windowEndMs,observedAtMs].every(Number.isFinite)||windowEndMs<=windowStartMs||!list.length)return null;
// Counts for each airline and each destination on the board.
 const grouped=(kind,key)=>Object.entries(list.reduce((all,r)=>{const code=key(r);if(code)(all[code]??=[]).push(r);return all},{}))
  .map(([code,own])=>{const late=own.filter(r=>!cancelled(r.status)).map(revision).filter(v=>v!==null);
   return {kind,code,departures:own.length,revised:late.length,late:late.filter(v=>v>=900000).length,cancelled:own.filter(r=>cancelled(r.status)).length}});
 const groups=[...grouped("AIRLINE",r=>/^[A-Z0-9]{3}$/.test(r.airline?.icao??"")?r.airline.icao:null),
  ...grouped("DESTINATION",r=>/^[A-Z]{4}$/.test(r.arrival?.airport?.icao??"")?r.arrival.airport.icao:null)];
 const delays=list.filter(r=>!cancelled(r.status)).map(revision).filter(v=>v!==null);
 return {groups,airport,windowStartUtc:new Date(windowStartMs).toISOString(),windowEndUtc:new Date(windowEndMs).toISOString(),observedAtUtc:new Date(observedAtMs).toISOString(),
  departures:list.length,revised:delays.length,late:delays.filter(v=>v>=900000).length,cancelled:list.filter(r=>cancelled(r.status)).length};
}
/** Minutes since the provider last changed this row. */
export function updateAgeFeatures(row,observedAtMs){
 const at=utc(row?.lastUpdatedUtc===undefined?null:{utc:row.lastUpdatedUtc});
 return at===null||!Number.isFinite(observedAtMs)||at>observedAtMs?{}:{provider_update_age_minutes:Math.round((observedAtMs-at)/60000)};
}
/** What a later reading of the same flight is compared with: a digest of the
 * flight and of its gate, terminal and aircraft model. Deleted after two days. */
export function flightMarks(flightInstanceId,row){
 const mark=v=>typeof v==="string"&&v.trim()?createHash("sha256").update(v.trim()).digest("hex").slice(0,16):null;
 return {flight:createHash("sha256").update("uv022-flight|"+flightInstanceId).digest("hex"),
  marks:{gate:mark(row?.departure?.gate),terminal:mark(row?.departure?.terminal),aircraft:mark(row?.aircraft?.model)}};
}
/** Changes between two readings; a value missing from either stays missing. */
export function changeFeatures(earlier,now){
 const hours=(Date.parse(now.observedAtUtc)-Date.parse(earlier.observedAtUtc))/HOUR;
 if(!(hours>0&&hours<=48))return {};
 const a=earlier.values,b=now.values,both=k=>a?.[k]!==null&&a?.[k]!==undefined&&b?.[k]!==null&&b?.[k]!==undefined;
 const moved=k=>both(k)?b[k]-a[k]:null,differs=k=>both(k)?Number(a[k]!==b[k]):null;
 return {earlier_reading_age_hours:Math.round(hours),departure_revision_step_change:moved("departure_revision_step"),
  arrival_revision_step_change:moved("arrival_revision_step"),status_changed:differs("status_code"),gate_changed:differs("gate"),
  terminal_changed:differs("terminal"),aircraft_changed:differs("aircraft")};
}
/** One airline's or one destination's earlier windows. */
export function groupHistoryFeatures(prefix,boards,anchorMs){
 const known=boards.filter(b=>Date.parse(b.windowEndUtc)<=anchorMs&&Date.parse(b.observedAtUtc)<=anchorMs);
 const within=hours=>known.filter(b=>Date.parse(b.windowEndUtc)>anchorMs-hours*HOUR),week=within(168);
 if(!week.length)return {};
 const sum=(list,name)=>list.reduce((n,b)=>n+b[name],0),part=(list,name,of)=>sum(list,of)>=HISTORY_MINIMUM?share(sum(list,name),sum(list,of)):null;
 const out={[prefix+"_history_departures_7d"]:sum(week,"departures")};
 for(const [label,hours] of [["24h",24],["72h",72],["7d",168]]){
  const list=within(hours);
  out[prefix+"_history_late_share_"+label+"_pct"]=part(list,"late","revised");
  out[prefix+"_history_cancelled_share_"+label+"_pct"]=part(list,"cancelled","departures");
 }
 return out;
}
/** `boards` are earlier windows of one airport, one observation each. */
export function historyFeatures(boards,anchorMs){
 const within=hours=>boards.filter(b=>Date.parse(b.windowEndUtc)<=anchorMs&&Date.parse(b.observedAtUtc)<=anchorMs&&Date.parse(b.windowEndUtc)>anchorMs-hours*HOUR);
 const sum=(list,name)=>list.reduce((n,b)=>n+b[name],0);
 const part=(list,name,of)=>sum(list,of)>=HISTORY_MINIMUM?share(sum(list,name),sum(list,of)):null;
 const six=within(6),day=within(24),week=within(168),month=within(720);
 if(!month.length)return {};
 const long={airport_history_departures_30d:sum(month,"departures"),airport_history_late_share_30d_pct:part(month,"late","revised")};
 if(!week.length)return long;
 return {...long,airport_history_windows_24h:day.length,airport_history_departures_24h:sum(day,"departures"),
  airport_history_late_share_6h_pct:part(six,"late","revised"),airport_history_late_share_24h_pct:part(day,"late","revised"),
  airport_history_late_share_7d_pct:part(week,"late","revised"),
  airport_history_cancelled_share_24h_pct:part(day,"cancelled","departures"),airport_history_cancelled_share_7d_pct:part(week,"cancelled","departures"),
  airport_history_departures_7d:sum(week,"departures"),
  airport_history_after_window_share_pct:share(sum(week.filter(b=>Date.parse(b.observedAtUtc)>=Date.parse(b.windowEndUtc)),"departures"),sum(week,"departures"))};
}

const held=new Map();
export const notesFile=(env=process.env)=>env.UV022_NOTES_FILE||null;
export function rememberExtended(key,build,about=null,exact=null){
 if(!notesFile())return;
 try{const registry=joinRegistries(loadExtendedParts());held.set(key,{registry:registry.sha256,features:boundedFeatures(build(),registry),about})}catch{return}
 // Exact provider values, only while the plan and the owner's approval allow it.
 try{const policy=loadPolicy();if(exact&&licensedAllowed(policy,process.env.UV022_LICENSED_APPROVED_SHA256))
  held.get(key).licensed={policySha256:policy.sha256,observation:exact()}}catch{/* left out */}
}
export function takeNote(entry,env=process.env){
 const file=notesFile(env);
 if(!file)return;
 try{appendFileSync(file,JSON.stringify(entry)+"\n",{mode:0o600})}catch{/* left out */}
}
/** Called once a record is committed and read back. */
export function noteRecord({key,releaseRowId,horizon,researchExpiryUtc},env=process.env){
 const x=held.get(key);
 if(x)takeNote({kind:"features",releaseRowId,horizon,researchExpiryUtc,registrySha256:x.registry,features:x.features,...(x.about??{})},env);
 if(x?.licensed)takeNote({kind:"licensed",releaseRowId,horizon,researchExpiryUtc,...x.licensed},env);
}
/** Counts from a board already bought. Stored only if the history file is approved. */
export function noteBoard(rows,window,env=process.env){
 if(!notesFile(env))return;
 try{const board=summarizeBoard(rows,window);if(board)takeNote({kind:"board",...board},env)}catch{/* left out */}
}
export const noteLabelStatus=(groupId,status,researchExpiryUtc,env=process.env)=>
 takeNote({kind:"label",groupId,status,researchExpiryUtc},env);
