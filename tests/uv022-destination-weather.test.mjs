import test from "node:test";
import assert from "node:assert/strict";
import {refreshDestinationWeather,destinationWeatherFeatures,watchedAirports} from "../server/collection/destination-weather.mjs";
import {loadExtendedParts} from "../server/collection/extended-features.mjs";

const at=Date.parse("2027-01-06T12:00:00Z"),sec=at/1000;
const body={metar:[{icaoId:"EGLL",obsTime:sec-600,temp:4,visib:"10+",clouds:[{cover:"OVC",base:900}],wxString:"-RA"}],
 taf:[{icaoId:"EGLL",issueTime:"2027-01-06T11:00:00Z",validTimeFrom:sec-3600,validTimeTo:sec+86400,fcsts:[{timeFrom:sec-3600,timeTo:sec+86400,fcstChange:null,wspd:12,visib:"6+",clouds:[]}]}]};
const get=async url=>({status:200,text:async()=>JSON.stringify(body[url.includes("/metar")?"metar":"taf"])});

test("destination reports published before the record are noted under registered names",async()=>{
 await refreshDestinationWeather({UV022_DESTINATION_WEATHER:"1"},at-60000,get,["EGLL"],()=>at-30000);
 const f=destinationWeatherFeatures("EGLL",at+8*3600000,at);
 assert.equal(f.destination_wx_temperature_c,4);
 assert.equal(f.destination_wx_precipitation,1);
 assert.equal(f.destination_taf_wind_speed_kt,12);
 const registered=new Set(loadExtendedParts().flatMap(p=>p.features.map(x=>x.name)));
 assert.deepEqual(Object.keys(f).filter(n=>!registered.has(n)),[]);
 assert.deepEqual(destinationWeatherFeatures("ZZZZ",at,at),{});
 assert.deepEqual(destinationWeatherFeatures("EGLL",at,at+3600000),{},"an old read is not used");
 // A report published after the record is not used.
 assert.equal(destinationWeatherFeatures("EGLL",at+3600000,at-700000).destination_wx_temperature_c,undefined);
});

test("only large airports are watched",()=>{
 assert.deepEqual(watchedAirports({EGLL:[3],ABCD:[1],KJFK:[3]}),["EGLL","KJFK"]);
});


test("weather retrieved after the anchor is not usable even when published earlier",async()=>{
 const next=at+11*60000;
 await refreshDestinationWeather({UV022_DESTINATION_WEATHER:"1"},next-1000,get,["EGLL"],()=>next+1000);
 assert.deepEqual(destinationWeatherFeatures("EGLL",next+3600000,next),{});
 assert.equal(destinationWeatherFeatures("EGLL",next+3600000,next+1000).destination_wx_temperature_c,4);
});

test("a read after the flight list and before the cutoff is used; one after the cutoff is not",async()=>{
 const next=at+22*60000;
 await refreshDestinationWeather({UV022_DESTINATION_WEATHER:"1"},next-1000,get,["EGLL"],()=>next);
 const listReceived=next-15*60000;
 assert.equal(destinationWeatherFeatures("EGLL",next+3600000,listReceived,undefined,next+60000).destination_wx_temperature_c,4);
 assert.deepEqual(destinationWeatherFeatures("EGLL",next+3600000,listReceived,undefined,next-1),{});
 // Published after the anchor: still not used.
 assert.equal(destinationWeatherFeatures("EGLL",next+3600000,at-700000,undefined,next+60000).destination_wx_temperature_c,undefined);
});
