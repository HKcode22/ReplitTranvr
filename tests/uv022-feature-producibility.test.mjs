// Every registered extra input must be one the code can actually make: a name no
// producer emits, or a range nothing can fall in, would stay empty for ever.
import test from "node:test";
import assert from "node:assert/strict";
import * as x from "../server/collection/extended-features.mjs";
import {parseFaaStatus,faaFeatures} from "../server/collection/faa-status.mjs";
import {destinationWeatherFeatures} from "../server/collection/destination-weather.mjs";

const at=Date.parse("2027-01-10T18:00:00Z"),minute=60000;
const stamp=ms=>({utc:new Date(ms).toISOString().replace("T"," ").slice(0,16)+"Z",local:new Date(ms-5*3600000).toISOString().replace("T"," ").slice(0,16)+"-05:00"});
const flight=(minutes,{to="EGLL",country="gb",airline="BAW",status="Expected"}={})=>{
 const s=at+minutes*minute;
 return {status,codeshareStatus:"IsOperator",isCargo:false,airline:{icao:airline},lastUpdatedUtc:new Date(at-600*minute).toISOString(),
  aircraft:{reg:"G-AAAA",modeS:"400001",model:"Airbus A320"},
  departure:{scheduledTime:stamp(s),revisedTime:stamp(s+20*minute),predictedTime:stamp(s+25*minute),terminal:"4",gate:"B2",runway:"04L",checkInDesk:"1",quality:["Basic","Live"]},
  arrival:{airport:{icao:to,countryCode:country},scheduledTime:stamp(s+420*minute),revisedTime:stamp(s+440*minute),predictedTime:stamp(s+430*minute),
   gate:"A1",baggageBelt:"3",terminal:"5",quality:["Basic","Live"]}};
};
const metar={temp:3,dewp:1,wdir:270,wspd:14,wgst:22,visib:"6+",altim:1012,clouds:[{cover:"BKN",base:1500}],wxString:"-SN BR TSRA",obsTime:(at-390*minute)/1000};
const group=(change,from,to)=>({fcstChange:change,timeFrom:from,timeTo:to,wspd:12,wgst:20,visib:"2",clouds:[{cover:"OVC",base:800}],wxString:"TSRA BR"});
const span=[(at-86400000)/1000,(at+2*86400000)/1000];
const taf={validTimeFrom:span[0],validTimeTo:span[1],issueTime:new Date(at-900*minute).toISOString(),fcsts:[group(null,...span),group("TEMPO",...span)]};

export function producible(){
 const self=flight(0),before=[-20,-50,-90,-150].map(m=>flight(m)),after=[10,40].map(m=>flight(m));
 const rows=[self,...before,...after,{...flight(0),codeshareStatus:"IsCodeshared"},flight(-170,{status:"Canceled"})];
 const anchor=at-360*minute;
 const boards=Array.from({length:40},(_,i)=>({windowEndUtc:new Date(anchor-(i*4+1)*3600000).toISOString(),observedAtUtc:new Date(anchor-(i*4)*3600000-1).toISOString(),
  departures:60,revised:40,late:10,cancelled:2}));
 const xml="<AIRPORT_STATUS_INFORMATION><Delay_type><Name>Ground Stop Programs</Name><ARPT>JFK</ARPT></Delay_type></AIRPORT_STATUS_INFORMATION>";
 const destination=new Map([["EGLL",metar]]),forecast=new Map([["EGLL",taf]]);
 const reading=step=>({observedAtUtc:new Date(anchor-step*3600000).toISOString(),values:{departure_revision_step:step,arrival_revision_step:step,status_code:step%2,gate:"a"+step,terminal:"b"+step,aircraft:"c"+step}});
 return {
  ...x.boardFeatures(rows,self,"KJFK"),...x.weatherFeatures(metar,anchor),...x.runwayWindFeatures(metar,"04L"),...x.forecastFeatures(taf,at,anchor),
  ...x.airportFeatures("KJFK","EGLL"),...faaFeatures("KJFK","KBOS",anchor,{at:anchor,parsed:parseFaaStatus(xml)}),
  ...destinationWeatherFeatures("EGLL",at+420*minute,anchor,{at:anchor,metar:destination,taf:forecast}),
  ...x.updateAgeFeatures(self,anchor),...x.readingAgeFeatures(anchor,anchor-30*minute),...x.changeFeatures(reading(2),reading(1)),
  ...x.historyFeatures(boards,anchor),...x.groupHistoryFeatures("airline",boards,anchor),...x.groupHistoryFeatures("route",boards,anchor),
  ...x.groupHistoryFeatures("carrier_network",boards,anchor),identity_conditional:0};
}

test("every registered extra input can be produced and fits its own range",()=>{
 const registry=x.joinRegistries(x.loadExtendedParts()),made=producible(),kept=x.boundedFeatures(made,registry);
 const never=registry.features.filter(f=>kept[f.name]===null).map(f=>f.name+(made[f.name]===undefined?" (no producer)":made[f.name]===null?" (null)":" (out of range: "+made[f.name]+")"));
 assert.deepEqual(never,[]);
});
