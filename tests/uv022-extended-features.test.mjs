import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {loadExtendedRegistry,loadExtendedParts,joinRegistries,summarizeBoard,historyFeatures,runwayWindFeatures,forecastFeatures,boardFeatures,weatherFeatures,boundedFeatures,sizeClass,loadAirportReference,referenceFeatures} from "../server/collection/extended-features.mjs";
import {parseFaaStatus,faaFeatures,faaCode,refreshFaa} from "../server/collection/faa-status.mjs";
import {sortNotes} from "../scripts/uv022-notes-publish.mjs";
import {inputContract,NOT_MODEL_INPUTS} from "../scripts/uv022-phase7b-inputs.mjs";
import {researchTableStatements,notesWriterGrants} from "../scripts/uv022-owner-research-tables.mjs";
import {contextFeatures,airportOfCode} from "../server/collection/extended-features.mjs";

const registry=loadExtendedRegistry(),parts=loadExtendedParts(),all=joinRegistries(parts);
const at=(h,m)=>({utc:"2027-01-02 "+h+":"+m+"Z",local:"2027-01-02 "+h+":"+m+"+08:00"});
const row=(h,m,dest,airline,extra={})=>({status:"Expected",number:airline+" 1"+m,airline:{icao:airline},departure:{scheduledTime:at(h,m),...extra.departure},
 arrival:{airport:{icao:dest},scheduledTime:at("15","00"),...extra.arrival},codeshareStatus:"IsOperator",...extra.row});
const self=row("08","15","OMAA","SIA",{departure:{revisedTime:at("08","45"),terminal:"3",gate:"A1",quality:["Basic","Live"]},row:{aircraft:{model:"Airbus A350-900",reg:"9V-XXX"}}});
const rows=[self,row("08","20","OMAA","SIA",{departure:{revisedTime:at("08","20"),terminal:"3"}}),
 row("07","30","VHHH","CPA",{departure:{revisedTime:at("08","00")},row:{status:"Delayed"}}),
 row("08","15","OMAA","ETD",{row:{codeshareStatus:"IsCodeshared"}}),
 row("09","00","RJTT","SIA",{row:{status:"Canceled"}})];

test("board inputs are counted from the other departures",()=>{
 const f=boardFeatures(rows,self);
 assert.deepEqual([f.departure_revision_step,f.departure_hour_local,f.departure_weekday_local,f.weekend_departure,f.aircraft_size_class,
  f.shared_service_partners,f.departures_previous_hour,f.departures_next_hour,f.board_departures,f.same_destination_departures,
  f.same_operator_departures,f.same_operator_cancelled,f.earlier_late_share_pct,f.live_departure_data,f.block_quarter_hours],
  [6,8,6,1,3,1,1,2,4,1,2,1,100,1,27]);
});
test("weather keeps the report's own precision, and unknown stays missing",()=>{
 const f=weatherFeatures({temp:27.4,dewp:24.1,wdir:"VRB",wspd:9,visib:"6+",altim:1009.6,wxString:"-TSRA BR",obsTime:1000,
  clouds:[{cover:"FEW",base:900},{cover:"OVC",base:4000},{cover:"BKN",base:3200}]},1000*1000+1800000);
 assert.deepEqual([f.wx_temperature_c,f.wx_wind_direction_deg,f.wx_wind_gust_kt,f.wx_visibility_sm,f.wx_ceiling_ft,f.wx_precipitation,f.wx_thunderstorm,f.wx_low_visibility_weather,f.wx_report_age_minutes],
  [27.4,null,null,6,3200,1,1,1,30]);
 assert.deepEqual(weatherFeatures(null,0),{});
});
test("only registered names in range are kept, and there are more than sixteen",()=>{
 const out=boundedFeatures({...boardFeatures(rows,self),flight_number:5,departure_hour_local:99},registry);
 assert.equal(Object.keys(out).length,registry.features.length);
 assert.ok(registry.features.length>40&&!("flight_number" in out)&&out.departure_hour_local===null);
 assert.ok(Object.values(out).filter(v=>v!==null).length>30);
 assert.deepEqual([sizeClass("Boeing 737-800"),sizeClass("ATR 72"),sizeClass("Airbus A380-800"),sizeClass("Something")],[2,1,3,null]);
 // No registered name can hold an identity.
 assert.ok(registry.features.every(f=>!/flight|callsign|tail|registration|icao|iata|_id$/.test(f.name)));
});
test("extra inputs are stored only under the owner's approval of this exact file",()=>{
 const note={kind:"features",releaseRowId:"11111111-1111-4111-8111-111111111111",horizon:"T-6h",researchExpiryUtc:"2027-06-30T00:00:00.000Z",registrySha256:registry.sha256,features:{status_code:1}};
 const label={kind:"label",groupId:note.releaseRowId,status:"NO_OUTCOME_DRAFT",researchExpiryUtc:note.researchExpiryUtc};
 const text=[note,label,{kind:"other"}].map(x=>JSON.stringify(x)).join("\n")+"\nnot json";
 note.registrySha256=all.sha256;
 const written=[note,label,{kind:"other"}].map(x=>JSON.stringify(x)).join("\n")+"\nnot json";
 const no=sortNotes(written,{parts,approved:[undefined,undefined]}),yes=sortNotes(written,{parts,approved:[registry.sha256]});
 assert.deepEqual([no.features.length,no.labels.length,no.notApproved,no.refused],[0,1,1,2]);
 assert.deepEqual([yes.features.length,yes.features[0].features.status_code],[1,1]);
});
test("each list is approved on its own, and only approved inputs are stored",()=>{
 const note={kind:"features",releaseRowId:"11111111-1111-4111-8111-111111111111",horizon:"T-6h",researchExpiryUtc:"2027-06-30T00:00:00.000Z",registrySha256:all.sha256,features:{status_code:1,arrival_hour_local:15}};
 const one=sortNotes(JSON.stringify(note),{parts,approved:[parts[0].sha256]}),both=sortNotes(JSON.stringify(note),{parts,approved:parts.map(p=>p.sha256)});
 // The first approval stays good on its own, under its own digest.
 assert.equal(one.registry.sha256,registry.sha256);
 assert.ok(!("arrival_hour_local" in one.features[0].features));
 assert.equal(both.features[0].features.arrival_hour_local,15);
 assert.equal(both.registry.features.length,parts.reduce((n,p)=>n+p.features.length,0));
});
test("every registered input fits the stored row with room to grow",()=>{
 // The longest a value can be written, per input, as the database counts it.
 const worst=all.features.reduce((n,f)=>n+f.name.length+4+Math.max(String(f.min).length,String(f.max).length,4)+(f.type==="number"?8:0)+2,2);
 assert.ok(worst<16384/2,"the extra inputs are within half of the stored size limit: "+worst);
});
test("the second list comes from the same board, and no more requests",()=>{
 const f=boardFeatures(rows,self,"WSSS");
 assert.deepEqual([f.clock_offset_change_hours,f.same_code_region_as_origin,f.arrival_hour_local,f.board_minutes_before_quarter_hours,
  f.departures_previous_three_hours,f.previous_hour_late_share_pct,f.previous_three_hours_cancelled_share_pct,f.same_destination_next_gap_quarter_hours,
  f.same_operator_delay_median_step,f.same_terminal_late_share_pct,f.board_live_share_pct],[0,0,15,3,1,100,0,0,0,0,100]);
 assert.deepEqual([f.predicted_departure_step,f.same_destination_previous_revision_step,f.same_gate_previous_revision_step,f.board_predicted_late_share_pct],[null,null,null,null]);
 assert.equal(boardFeatures(rows,self).same_code_region_as_origin,null);
 const gate=boardFeatures([...rows,row("07","45","RKSI","KAL",{departure:{gate:"A1",revisedTime:at("08","05"),predictedTime:at("08","05")}})],self,"WSSS");
 assert.deepEqual([gate.same_gate_previous_gap_quarter_hours,gate.same_gate_previous_revision_step,gate.board_predicted_late_share_pct],[2,4,100]);
 const inCountry=(r,code)=>({...r,arrival:{...r.arrival,airport:{...r.arrival.airport,countryCode:code}}});
 const mine=inCountry(self,"AE"),byCountry=boardFeatures([mine,...rows.slice(1).map((r,i)=>inCountry(r,i<2?"AE":"JP"))],mine,"WSSS");
 assert.equal(f.same_country_departures,null);
 assert.deepEqual([byCountry.same_country_departures,byCountry.same_country_late_share_pct],[2,50]);
 const out=boundedFeatures({...f},all);
 assert.ok(parts[1].features.filter(x=>x.source==="AERODATABOX_BOARD").every(x=>x.name in f),"a registered input is never worked out");
 assert.ok(parts[2].features.every(x=>!(x.name in f)),"history needs earlier windows, not this board");
 assert.ok(all.features.every(x=>!/flight_number|callsign|tail|registration|icao|iata|_id$/.test(x.name))&&Object.keys(out).length===all.features.length);
});
test("the forecast for the departure time keeps temporary weather apart",()=>{
 const H=3600,base=1798506000,group=(from,to,change,extra={})=>({timeFrom:base+from*H,timeTo:base+to*H,fcstChange:change,probability:null,wdir:340,wspd:19,wgst:29,visib:6,wxString:null,clouds:[],...extra});
 const taf={issueTime:new Date((base-H)*1000).toISOString(),validTimeFrom:base,validTimeTo:base+30*H,fcsts:[
  group(0,5,null,{wxString:"-RA BR",clouds:[{cover:"OVC",base:1500}]}),
  group(5,9,"FM",{wspd:16,wgst:23,visib:"6+",clouds:[{cover:"SCT",base:3000}]}),
  group(6,30,"BECMG",{wdir:null,wspd:null,wgst:null,visib:4,wxString:"BR"}),
  group(5,9,"TEMPO",{visib:2,wxString:"TSRA",clouds:[{cover:"BKN",base:800}]})]};
 const early=forecastFeatures(taf,(base+H)*1000,base*1000),later=forecastFeatures(taf,(base+7*H)*1000,base*1000);
 assert.deepEqual([early.taf_wind_speed_kt,early.taf_ceiling_ft,early.taf_precipitation,early.taf_temporary_thunderstorm,early.taf_temporary_visibility_sm,early.taf_issue_age_hours],[19,1500,1,0,null,1]);
 assert.deepEqual([later.taf_wind_speed_kt,later.taf_wind_gust_kt,later.taf_visibility_sm,later.taf_ceiling_ft,later.taf_precipitation,later.taf_low_visibility_weather,
  later.taf_temporary_thunderstorm,later.taf_temporary_visibility_sm,later.taf_temporary_ceiling_ft],[16,23,4,null,0,1,1,2,800]);
 const gradual={...taf,fcsts:[group(0,6,null,{clouds:[{cover:"BKN",base:2000}]}),group(6,30,"BECMG",{wdir:null,wspd:25,wgst:null,visib:null})]};
 const after=forecastFeatures(gradual,(base+8*H)*1000,base*1000);
 assert.deepEqual([after.taf_wind_speed_kt,after.taf_ceiling_ft,after.taf_visibility_sm],[25,2000,6]);
 assert.deepEqual(forecastFeatures(taf,(base+40*H)*1000,base*1000),{});
 assert.deepEqual(forecastFeatures(null,0,0),{});
 assert.ok(Object.keys(later).every(k=>parts[1].features.some(x=>x.name===k&&x.source==="NOAA_TAF")));
});
test("runway wind is estimated only with a runway and a wind direction",()=>{
 assert.deepEqual(runwayWindFeatures({wdir:250,wspd:20},"16R"),{wx_crosswind_estimate_kt:20,wx_headwind_estimate_kt:0});
 assert.deepEqual(runwayWindFeatures({wdir:160,wspd:12},"34"),{wx_crosswind_estimate_kt:0,wx_headwind_estimate_kt:-12});
 assert.deepEqual([runwayWindFeatures({wdir:"VRB",wspd:5},"16"),runwayWindFeatures({wdir:90,wspd:5},"Terminal 2"),runwayWindFeatures(null,"16")],[{},{},{}]);
});
test("airport history counts only windows that had ended and been read",()=>{
 const H=3600000,anchor=Date.parse("2027-01-05T12:00:00Z");
 const board=(endHoursAgo,readHoursAfterEnd,late,n=40)=>({...summarizeBoard(Array.from({length:n},(_,i)=>row("08","15","OMAA","SIA",{departure:{revisedTime:at("08",i<late?"45":"15")}})),
  {airport:"WSSS",windowStartMs:anchor-(endHoursAgo+2)*H,windowEndMs:anchor-endHoursAgo*H,observedAtMs:anchor-(endHoursAgo-readHoursAfterEnd)*H})});
 assert.deepEqual([board(1,0.5,10).departures,board(1,0.5,10).revised,board(1,0.5,10).late],[40,40,10]);
 const out=historyFeatures([board(2,1,10),board(20,-8,30),board(100,1,0),board(200,1,40),board(-3,-9,40),board(1,2,40)],anchor);
 assert.deepEqual([out.airport_history_windows_24h,out.airport_history_departures_24h,out.airport_history_late_share_6h_pct,out.airport_history_late_share_24h_pct,
  out.airport_history_late_share_7d_pct,out.airport_history_departures_7d,out.airport_history_after_window_share_pct],[2,80,25,50,33,120,67]);
 // Too few departures for a share, and nothing at all without an earlier window.
 assert.equal(historyFeatures([board(2,1,5,10)],anchor).airport_history_late_share_24h_pct,null);
 assert.deepEqual(historyFeatures([],anchor),{});
 assert.equal(summarizeBoard([],{airport:"WSSS",windowStartMs:0,windowEndMs:H,observedAtMs:H}),null);
 // The 30-day names are approved with the third list.
 const listed=[...parts[2].features,...parts[5].features.filter(x=>x.name.startsWith("airport_history_"))];
 assert.ok(Object.keys(out).every(k=>listed.some(x=>x.name===k))&&listed.every(x=>x.name in out));
});
test("airport counts are kept only when the history file is approved",()=>{
 const board={kind:"board",airport:"WSSS",windowStartUtc:"2027-01-05T08:00:00.000Z",windowEndUtc:"2027-01-05T10:00:00.000Z",observedAtUtc:"2027-01-05T10:05:00.000Z",departures:40,revised:30,late:5,cancelled:1};
 const note={kind:"features",releaseRowId:"11111111-1111-4111-8111-111111111111",horizon:"T-6h",researchExpiryUtc:"2027-06-30T00:00:00.000Z",registrySha256:all.sha256,features:{},origin:"WSSS",anchorUtc:"2027-01-05T12:00:00.000Z"};
 const text=[board,note,{...board,late:99}].map(x=>JSON.stringify(x)).join("\n");
 const without=sortNotes(text,{parts,approved:[parts[0].sha256]}),withIt=sortNotes(text,{parts,approved:[parts[0].sha256,parts[2].sha256]});
 assert.deepEqual([without.boards.length,without.features[0].origin,without.refused],[0,undefined,1]);
 assert.deepEqual([withIt.boards.length,withIt.features[0].origin],[1,"WSSS"]);
});
test("the new tables are a separate schema and the writer cannot read them back",()=>{
 assert.ok(researchTableStatements().every(s=>s.includes("uv022_research")));
 // The writer reads airport counts, and no record's inputs or labels.
 assert.ok(notesWriterGrants().filter(s=>/GRANT[^;]*\bSELECT\b(?!\()/.test(s)).every(s=>/ ON uv022_research\.(board(_group)?_summary|flight_observation) TO /.test(s)));
});

// The complete-main copy does not hold this branch's workflows.
test("every registry file is carried into the complete-main check",{skip:import.meta.url.includes("/.uv022-main/")},()=>{
 const code=readFileSync("server/collection/extended-features.mjs","utf8");
 const files=[...code.matchAll(/config\/phase6b\/extended-features[a-z0-9-]*\.json/g)].map(m=>m[0]);
 assert.equal(new Set(files).size,parts.length);
 for(const path of [".github/workflows/uv022-offline.yml","scripts/uv022-integration-plan.sh"]){
  const text=readFileSync(path,"utf8");
  // Once in the list of files to read, and once in the filter that copies them.
  for(const file of files)assert.ok(text.includes(file+" ")&&text.includes("|"+file+"|"),path+" drops "+file);
 }
});

test("diverted and cancellation-uncertain are states of their own, beside the outcome",async()=>{
 const {reportedState}=await import("../server/collection/fids.mjs");
 assert.equal(reportedState("Diverted"),"PROVIDER_REPORTS_DIVERTED");
 assert.equal(reportedState("CanceledUncertain"),"PROVIDER_REPORTS_CANCELLATION_UNCERTAIN");
 assert.equal(reportedState("Canceled Uncertain"),"PROVIDER_REPORTS_CANCELLATION_UNCERTAIN");
 for(const other of ["Canceled","Departed","",null,undefined])assert.equal(reportedState(other),null);
});

test("airport facts come from the committed table, in coarse steps and with no identity",()=>{
 const table=loadAirportReference();
 const got=referenceFeatures("KBUF","KTEB",table);
 assert.equal(got.route_domestic,1);
 assert.equal(got.route_distance_band_250km,1);
 assert.deepEqual([got.origin_size_class,got.destination_size_class],[3,2]);
 assert.equal(got.origin_longest_runway_1000ft,8);
 assert.equal(referenceFeatures("OMAA","SPJC",table).route_domestic,0);
 // An unknown airport leaves only what is known about the other one.
 const half=referenceFeatures("KBUF","ZZZZ",table);
 assert.equal(half.route_distance_band_250km,undefined);
 assert.equal(half.origin_runways,2);
 const registry=joinRegistries(loadExtendedParts());
 const bounded=boundedFeatures(got,registry);
 for(const name of Object.keys(got))assert.equal(bounded[name],got[name],name);
 assert.ok(Object.values(got).every(Number.isSafeInteger));
});

test("FAA programmes are read for US airports only, and only from a recent report",async()=>{
 const xml="<AIRPORT_STATUS_INFORMATION><Delay_type><Name>Ground Stop Programs</Name><L><ARPT>BUF</ARPT></L></Delay_type>"+
  "<Delay_type><Name>Airport Closures</Name><L><ARPT>TEB</ARPT></L></Delay_type></AIRPORT_STATUS_INFORMATION>";
 const parsed=parseFaaStatus(xml);
 assert.deepEqual([[...parsed.ground_stop],parsed.delay.size],[["BUF"],0]);
 const report={at:1000000,parsed},got=faaFeatures("KBUF","OMAA",1000000+60000,report);
 assert.deepEqual(got,{origin_faa_ground_stop:1,origin_faa_ground_delay:0,origin_faa_delay:0});
 assert.deepEqual(faaFeatures("KBUF","KTEB",1000000+16*60000,report),{});
 assert.deepEqual(faaFeatures("KBUF","KTEB",1000000-120000,report),{},"a later reading was used");
 assert.equal(faaCode("TJSJ"),"SJU");
 assert.equal(parseFaaStatus("<html>"),null);
 assert.equal(refreshFaa({},Date.now(),()=>{throw Error("read without the switch")}),null);
 await refreshFaa({UV022_FAA_STATUS:"1"},Date.now(),async()=>({ok:true,text:async()=>xml}));
 assert.equal(faaFeatures("KBUF","KTEB",Date.now()+1000).origin_faa_ground_stop,1);
 const names=new Set(joinRegistries(loadExtendedParts()).features.map(f=>f.name));
 for(const name of Object.keys(faaFeatures("KBUF","KTEB",Date.now()+1000)))assert.ok(names.has(name),name);
});

test("airline and route history and the row's age come only from earlier observations",async()=>{
 const {groupHistoryFeatures,updateAgeFeatures}=await import("../server/collection/extended-features.mjs");
 const at=Date.parse("2027-01-10T00:00:00.000Z"),board=(end,seen,departures,late)=>({windowEndUtc:end,observedAtUtc:seen,departures,revised:departures,late,cancelled:0});
 const known=[board("2027-01-09T00:00:00.000Z","2027-01-09T00:00:00.000Z",25,5),board("2027-01-11T00:00:00.000Z","2027-01-09T00:00:00.000Z",50,50)];
 assert.deepEqual(groupHistoryFeatures("airline",known,at),{airline_history_departures_7d:25,airline_history_late_share_24h_pct:null,airline_history_cancelled_share_24h_pct:null,
  airline_history_late_share_72h_pct:20,airline_history_cancelled_share_72h_pct:0,airline_history_late_share_7d_pct:20,airline_history_cancelled_share_7d_pct:0});
 assert.equal(groupHistoryFeatures("route",[board("2027-01-09T00:00:00.000Z","2027-01-09T00:00:00.000Z",5,1)],at).route_history_late_share_7d_pct,null);
 assert.deepEqual(updateAgeFeatures({lastUpdatedUtc:"2027-01-09 23:00Z"},at),{provider_update_age_minutes:60});
 assert.deepEqual(updateAgeFeatures({lastUpdatedUtc:"2027-01-11 00:00Z"},at),{});
 assert.deepEqual(updateAgeFeatures({},at),{});
});

test("a later reading is compared with the earlier one, and a missing value stays missing",async()=>{
 const {changeFeatures,flightMarks}=await import("../server/collection/extended-features.mjs");
 const a={observedAtUtc:"2027-01-05T00:00:00.000Z",values:{departure_revision_step:1,arrival_revision_step:null,status_code:2,...flightMarks("f",{departure:{gate:"A1"}}).marks}};
 const b={observedAtUtc:"2027-01-05T04:30:00.000Z",values:{departure_revision_step:3,arrival_revision_step:2,status_code:2,...flightMarks("f",{departure:{gate:"B2"}}).marks}};
 const out=changeFeatures(a,b);
 assert.deepEqual([out.earlier_reading_age_hours,out.departure_revision_step_change,out.arrival_revision_step_change,out.status_changed,out.gate_changed,out.terminal_changed],[5,2,null,0,1,null]);
 assert.deepEqual(changeFeatures(b,a),{});
 assert.ok(!JSON.stringify(flightMarks("AB123",{departure:{gate:"A1"}})).includes("AB123"));
});

test("each record carries the sampling choice it came from, and the drawn airport can be read back",()=>{
 const registry=joinRegistries(loadExtendedParts());
 for(const code of ["AAAA","KSFO","WSSS","ZZZZ"]){
  const kept=boundedFeatures(contextFeatures({runDayIndex:31,slot:"REGIONAL",airportIcao:code}),registry);
  assert.equal(kept.sample_run_day_index,31);assert.equal(kept.sample_slot_code,3);
  assert.equal(airportOfCode(kept.sample_airport_code),code);
 }
 assert.deepEqual(contextFeatures({runDayIndex:undefined,slot:"OTHER",airportIcao:"ksfo"}),
  {sample_run_day_index:null,sample_slot_code:null,sample_airport_code:null});
 assert.equal(airportOfCode(-1),null);
});

test("sampling fields are kept but never become model inputs",()=>{
 const rows=[{features:{a:1},extended:{sample_airport_code:5,sample_run_day_index:28,sample_slot_code:1,wx_wind_speed_kt:4}}];
 assert.deepEqual(inputContract(rows,[...NOT_MODEL_INPUTS]).columns,["signed.a","extra.wx_wind_speed_kt"]);
});

test("the provider's departure estimate at assessment is kept as one word, never a time",async()=>{
 const {providerEstimate}=await import("../server/collection/fids.mjs");
 const base=Date.parse("2027-01-06T10:00:00Z");
 const row=(time,status)=>({status,departure:{revisedTime:time?{utc:time}:undefined}});
 assert.equal(providerEstimate(row("2027-01-06 10:15Z","Departed"),base),"PROVIDER_DEPARTED_LATE");
 assert.equal(providerEstimate(row("2027-01-06 10:14Z","En Route"),base),"PROVIDER_DEPARTED_NOT_LATE");
 assert.equal(providerEstimate(row("2027-01-06 09:00Z","Arrived"),base),"PROVIDER_DEPARTED_NOT_LATE");
 assert.equal(providerEstimate(row("2027-01-06 11:00Z","Expected"),base),"PROVIDER_PENDING_LATE");
 assert.equal(providerEstimate(row(null,"Departed"),base),"PROVIDER_ESTIMATE_ABSENT");
 assert.equal(providerEstimate(row("2027-01-06 11:00Z","Departed"),NaN),"PROVIDER_ESTIMATE_ABSENT");
 // Every word must fit the table's rule.
 for(const word of ["PROVIDER_DEPARTED_LATE","PROVIDER_PENDING_NOT_LATE","PROVIDER_ESTIMATE_ABSENT"])assert.match(word,/^[A-Z_]{1,64}$/);
});
