// The watch's two fill counts against a real database: every kept record is in
// the denominator, with or without an extension row, and once only.
// Creates and drops its own database beside UV022_TEST_DATABASE_URL.
import assert from "node:assert/strict";
import pg from "pg";
import {readFeatureFill,readSourceFill,assessSourceFill} from "../scripts/uv022-collection-yield.mjs";

const url=process.env.UV022_TEST_DATABASE_URL;
assert.ok(url,"UV022_TEST_DATABASE_URL is not set");
const admin=new pg.Client({connectionString:url});await admin.connect();
const NAME="uv022_fill_counts_probe",own=new URL(url);own.pathname="/"+NAME;
await admin.query("CREATE DATABASE "+NAME);
const client=new pg.Client({connectionString:own.href});
try{
 await client.connect();
 await client.query("CREATE SCHEMA phase7_private");
 await client.query("CREATE SCHEMA uv022_research");
 await client.query("CREATE TABLE phase7_private.pre_fragment_v39(row_id int,packet_bytes bytea)");
 await client.query("CREATE TABLE phase7_private.pre_source_link_v39(row_id int,expires_at_utc timestamptz)");
 await client.query("CREATE TABLE uv022_research.extended_feature(release_row_id text,features jsonb)");
 // Nothing kept yet: the counts are zero of zero, not unreadable.
 assert.deepEqual(await readSourceFill(client,{noaa:["wind"]}),{noaa:{records:0,held:0}});
 const packet=(id,wind)=>JSON.stringify({rows:[{releaseRowId:id,featureBuckets:{wind_band:wind}}]});
 for(const [row,id,wind,live] of [[1,"a","LOW",true],[2,"b",null,true],[3,"c",null,true],[4,"gone","LOW",false]]){
  await client.query("INSERT INTO phase7_private.pre_fragment_v39 VALUES($1,convert_to($2,'UTF8'))",[row,packet(id,wind)]);
  await client.query("INSERT INTO phase7_private.pre_source_link_v39 VALUES($1,now()+$2::interval)",[row,live?"1 day":"-1 day"]);
 }
 // A second live link must not count a record twice.
 await client.query("INSERT INTO phase7_private.pre_source_link_v39 VALUES(1,now()+interval '2 days')");
 // a: present, twice. b: a row whose value is null. c: no row at all.
 for(const [id,value] of [["a",5],["a",6],["b",null],["gone",7]])
  await client.query("INSERT INTO uv022_research.extended_feature VALUES($1,$2)",[id,JSON.stringify({wind:value})]);
 const sources=await readSourceFill(client,{noaa:["wind"]});
 assert.deepEqual(sources,{noaa:{records:3,held:1}});
 assert.equal(assessSourceFill(sources,{minimumRecords:3,minimumShare:{noaa:0.5}})[0].problem,"INPUT_SOURCE_STOPPED");
 assert.deepEqual(await readFeatureFill(client,["wind_band","never_written"]),
  {never_written:{records:3,held:0},wind_band:{records:3,held:1}});
 console.log(JSON.stringify({status:"UV022_FILL_COUNTS_PG_PASS"}));
}finally{await client.end().catch(()=>{});await admin.query("DROP DATABASE "+NAME);await admin.end()}
