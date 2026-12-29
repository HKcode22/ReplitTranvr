import test from "node:test";
import assert from "node:assert/strict";
import {loadExtendedRegistry,boardFeatures,weatherFeatures,boundedFeatures,sizeClass} from "../server/collection/extended-features.mjs";
import {sortNotes} from "../scripts/uv022-notes-publish.mjs";
import {researchTableStatements,notesWriterGrants} from "../scripts/uv022-owner-research-tables.mjs";

const registry=loadExtendedRegistry();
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
 const no=sortNotes(text,{registry,approvedSha256:undefined}),yes=sortNotes(text,{registry,approvedSha256:registry.sha256});
 assert.deepEqual([no.features.length,no.labels.length,no.notApproved,no.refused],[0,1,1,2]);
 assert.deepEqual([yes.features.length,yes.features[0].features.status_code],[1,1]);
});
test("the new tables are a separate schema and the writer cannot read them back",()=>{
 assert.ok(researchTableStatements().every(s=>s.includes("uv022_research")));
 assert.ok(!notesWriterGrants().join(";").includes("GRANT SELECT ON"));
});
