import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {inspectCycleTwoFrame} from "../scripts/uv022-cycle2-frame-readonly.mjs";
const geometry=JSON.parse(readFileSync(new URL("../config/phase6b/cycle-02/unsigned-date-geometry.json",import.meta.url),"utf8")),hash=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex"),expectedGeometrySha256=hash(geometry);
function fixture({missing=false,duplicate=false,clockDrift=false,hashDrift=false}={}){
 const queries=[],h=hash("fixture"),sites=new Map();
 for(const d of geometry.days.filter(x=>x.crossoverPeriod===1))for(const [slot,icao] of Object.entries(d.airportsIfKnown))sites.set(icao,{icao,tier:slot.startsWith("MID_")?"MID":slot,region:"TEST",in_frame:true,tier_verified:true,pre_eligible:true,post_eligible:true});
 const rows=[...sites.values()];if(missing)rows.pop();if(duplicate)rows.push(rows[0]);
 let released=0;
 const out=x=>({rows:x,rowCount:x.length});
 const c={query:async(sql,args)=>{queries.push(sql);if(sql.startsWith("BEGIN")||sql.startsWith("SET")||sql==="ROLLBACK")return out([]);
 if(sql.startsWith("SELECT current_database"))return out([{name:"neondb",version:160009,replica:false,ro:clockDrift?"off":"on",snapshot:new Date("2026-12-25T00:00:00.000Z")}]);
 if(sql.includes("adb_sampling_frame_registry"))return out([{active_frame_version:"fixture",frame_hash:h,traffic_reference_hash:h,region_mapping_hash:h,tier_hash:h}]);
 if(sql.startsWith("SELECT COUNT"))return out([{total:31,mismatched:hashDrift?1:0,eligible:30}]);
 if(sql.startsWith("SELECT tier,region"))return out([{tier:"HUB",region:"TEST",eligible:10},{tier:"MID",region:"TEST",eligible:10},{tier:"REGIONAL",region:"TEST",eligible:10}]);
 if(sql.startsWith("SELECT icao")){assert.equal(args.length,3);return out(rows)}
 throw Error("unexpected SQL")},release:kill=>{assert.equal(kill,true);released++}};
 return {pool:{connect:async()=>c},queries,released:()=>released};
}
test("G11 exact current paired frame read-only snapshot reports eligibility not authority",async()=>{
 const f=fixture(),r=await inspectCycleTwoFrame({pool:f.pool,geometry,expectedGeometrySha256});
 assert.equal(r.status,"CYCLE2_FRAME_PAIR_ELIGIBILITY_MATCH_REVIEW_REQUIRED");assert.equal(r.pairedEligible,20);assert.equal(r.ordinaryAirportSelectionsCreated,0);assert.equal(r.calendarSigned,false);assert.equal(r.paidGo,false);assert.equal(r.databaseWrites,0);
 assert(f.queries.every(s=>/^(BEGIN|SET LOCAL|SELECT|ROLLBACK)/.test(s)));assert.equal(f.queries.at(-1),"ROLLBACK");assert.equal(f.released(),1);
});
test("G11 missing, ambiguous, hash mismatch and wrong DB read-only state cannot certify frame",async()=>{
 for(const o of [{missing:true},{duplicate:true},{hashDrift:true}]){const f=fixture(o),r=await inspectCycleTwoFrame({pool:f.pool,geometry,expectedGeometrySha256});assert.equal(r.status,"CYCLE2_FRAME_HOLD_NOT_AUTHORIZED");assert.equal(f.released(),1)}
 const f=fixture({clockDrift:true});await assert.rejects(inspectCycleTwoFrame({pool:f.pool,geometry,expectedGeometrySha256}),/DATABASE_SCOPE/);assert.equal(f.queries.at(-1),"ROLLBACK");
 const no=fixture();await assert.rejects(inspectCycleTwoFrame({pool:no.pool,geometry,expectedGeometrySha256:hash("wrong")}),/GEOMETRY_PIN/);assert.equal(no.queries.length,0);
});
