// The owner's own look at what is stored: can each saved record be traced to
// the AeroDataBox response it came from, do its extra inputs recompute from
// those bytes, how full is every input, and what is older than this cycle.
// Read-only transaction. Prints counts and input names, never provider values.
//   node scripts/uv022-owner-data-audit.mjs        (reads DATABASE_URL)
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
import {boardFeatures,airportFeatures,updateAgeFeatures,readingAgeFeatures,boundedFeatures,loadExtendedParts,joinRegistries} from "../server/collection/extended-features.mjs";

const sha=b=>createHash("sha256").update(b).digest("hex");
const time=v=>v===null||v===undefined?NaN:new Date(String(v).replace(" ","T")).getTime();
const flightNumber=x=>{const m=typeof x==="string"?x.trim().match(/^([A-Z0-9]{2})[ \t]*([0-9]{1,4})$/i):null;return m?m[1].toUpperCase()+(m[2].replace(/^0+/,"")||"0"):null};

// One row per saved record, with everything it should be traceable to.
export const CHAIN_SQL=`SELECT f.row_id::text AS row_id,f.horizon,
 (convert_from(f.packet_bytes,'UTF8')::jsonb)->'rows'->0->>'releaseRowId' AS release_row_id,
 s.id IS NOT NULL AS linked,t.manifest_sha256,t.state,t.verified_receipt_sha256 IS NOT NULL AS receipt,
 t.prediction_cutoff_utc AS cutoff,t.source_response_sha256,
 q.response_hash,q.available_at,q.raw_payload->'originalDecodedEntityBodyEvidence'->>'bodyBase64' AS body,
 b.decoded_original_body_sha256 AS body_sha,a.reservation_sha256 IS NOT NULL AS paid,
 m.dep_airport_icao AS origin,m.arr_airport_icao AS destination,m.flight_number,m.dep_scheduled_utc,
 x.features
FROM phase7_private.pre_fragment_v39 f
LEFT JOIN LATERAL (SELECT snapshot_id FROM phase7_private.pre_source_link_v39 l WHERE l.row_id=f.row_id LIMIT 1) l ON true
LEFT JOIN clean.flight_snapshots s ON s.id=l.snapshot_id
LEFT JOIN LATERAL (SELECT * FROM clean.phase5_cd_pre_task_v39 t WHERE t.flight_instance_id=s.flight_instance_id AND t.horizon=s.horizon LIMIT 1) t ON true
LEFT JOIN clean.fids_query_response q ON q.population_query_id::text=t.source_population_query_id::text AND q.response_hash=t.source_response_sha256
LEFT JOIN LATERAL (SELECT * FROM clean.phase5_fids_original_binding_v39 b WHERE b.population_query_id::text=t.source_population_query_id::text AND b.response_hash=t.source_response_sha256 AND b.manifest_sha256=t.manifest_sha256 LIMIT 1) b ON true
LEFT JOIN LATERAL (SELECT reservation_sha256 FROM clean.phase5_fids_physical_attempt_v39 a WHERE a.reservation_sha256=b.reservation_sha256 LIMIT 1) a ON true
LEFT JOIN LATERAL (SELECT * FROM clean.flight_population m WHERE m.population_query_id::text=t.source_population_query_id::text AND m.canonical_flight_instance_id=t.flight_instance_id AND m.population_role='requested_airport_primary' LIMIT 1) m ON true
LEFT JOIN uv022_research.extended_feature x ON x.release_row_id::text=(convert_from(f.packet_bytes,'UTF8')::jsonb)->'rows'->0->>'releaseRowId'`;

/** Rebuilds what can be rebuilt from the stored response for one record. */
export function recompute(row,registry){
 if(!row.body||!row.body_sha)return {status:"NO_STORED_RESPONSE"};
 const bytes=Buffer.from(row.body,"base64");
 if(sha(bytes)!==row.body_sha)return {status:"STORED_BYTES_DIFFER_FROM_RECEIPT"};
 let departures;try{departures=JSON.parse(bytes.toString("utf8")).departures}catch{return {status:"UNREADABLE_BODY"}}
 const rows=(departures??[]).filter(r=>r&&typeof r==="object");
 const own=rows.filter(r=>time(r.departure?.scheduledTime?.utc)===time(new Date(row.dep_scheduled_utc).toISOString())&&
  r.arrival?.airport?.icao===row.destination&&flightNumber(r.number)===row.flight_number&&r.codeshareStatus!=="IsCodeshared"&&r.codeshareStatus!==2);
 if(own.length!==1)return {status:"FLIGHT_NOT_FOUND_IN_RESPONSE"};
 const self=own[0],seen=new Date(row.available_at).getTime();
 // The same functions the collector uses.
 const again=boundedFeatures({...boardFeatures(rows,self,row.origin),...airportFeatures(row.origin,row.destination),
  ...updateAgeFeatures(self,seen),...readingAgeFeatures(new Date(row.cutoff).getTime(),seen)},registry);
 // Worked out here from the raw fields, without the collector's code.
 const has=v=>typeof v==="string"&&v.trim()?1:0,hour=/[T ](\d\d):/.exec(self.departure?.scheduledTime?.local??"");
 const independent={departure_runway_assigned:has(self.departure?.runway),gate_assigned:has(self.departure?.gate),
  terminal_assigned:has(self.departure?.terminal),departure_hour_local:hour?Number(hour[1]):null};
 // Which raw fields AeroDataBox sent for this flight, to explain empty inputs.
 const d=self.departure??{},a=self.arrival??{};
 const sent={lastUpdatedUtc:self.lastUpdatedUtc,departure_predictedTime:d.predictedTime,arrival_predictedTime:a.predictedTime,
  departure_revisedTime:d.revisedTime,departure_revised_differs_from_schedule:d.revisedTime&&time(d.revisedTime.utc)!==time(d.scheduledTime?.utc),
  departure_gate:d.gate,departure_runway:d.runway,aircraft_registration_or_modeS:self.aircraft?.reg||self.aircraft?.modeS,aircraft_model:self.aircraft?.model};
 return {status:"REBUILT",again,independent,sent};
}

export function compare(rows,registry){
 const chain={records:0,linked_to_source_flight:0,task_verified_on_time:0,response_stored:0,paid_request_recorded:0,bytes_match_receipt:0,flight_found_in_response:0,extra_inputs_stored:0};
 const rebuild={values_compared:0,equal:0,different:0,independent_compared:0,independent_equal:0},different=new Map(),problems=new Map(),sent={};
 for(const row of rows){
  chain.records++;
  if(row.linked)chain.linked_to_source_flight++;
  if(row.state==="VERIFIED_ON_TIME"&&row.receipt)chain.task_verified_on_time++;
  if(row.body)chain.response_stored++;
  if(row.paid)chain.paid_request_recorded++;
  if(row.features)chain.extra_inputs_stored++;
  if(!row.linked)continue;
  const out=recompute(row,registry);
  if(out.status!=="REBUILT"){problems.set(out.status,(problems.get(out.status)??0)+1);if(out.status==="FLIGHT_NOT_FOUND_IN_RESPONSE")chain.bytes_match_receipt++;continue}
  chain.bytes_match_receipt++;chain.flight_found_in_response++;
  for(const [name,v] of Object.entries(out.sent))sent[name]=(sent[name]??0)+(v?1:0);
  if(!row.features)continue;
  for(const [name,value] of Object.entries(out.again)){
   // Only inputs this response can give; weather and history come from elsewhere.
   if(value===null)continue;
   rebuild.values_compared++;
   if(row.features[name]===value)rebuild.equal++;else{rebuild.different++;different.set(name,(different.get(name)??0)+1)}
  }
  for(const [name,value] of Object.entries(out.independent)){
   rebuild.independent_compared++;
   if((row.features[name]??null)===value)rebuild.independent_equal++;else different.set(name,(different.get(name)??0)+1);
  }
 }
 return {sent,chain,rebuild,different:Object.fromEntries(different),problems:Object.fromEntries(problems)};
}

/** How full each input is. A zero is a value; empty means not known. */
export function census(rows,registry){
 const kept=rows.filter(r=>r.features);
 return registry.features.map(f=>{
  const values=kept.map(r=>r.features[f.name]).filter(v=>typeof v==="number");
  return {input:f.name,source:f.source,filled:values.length,of:kept.length,distinct:new Set(values).size,
   min:values.length?Math.min(...values):null,max:values.length?Math.max(...values):null};
 });
}

export async function audit(client){
 await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
 try{
  await client.query("SET LOCAL statement_timeout='60000ms'");
  const rows=(await client.query(CHAIN_SQL)).rows;
  const active=(await client.query("SELECT manifest_sha256 FROM clean.adb_phase6_authorization WHERE singleton_key=true AND enabled")).rows[0]?.manifest_sha256;
  const registry=joinRegistries(loadExtendedParts());
  const now=rows.filter(r=>r.manifest_sha256===active&&active),older=new Map();
  for(const r of rows.filter(r=>!now.includes(r))){
   const key=r.horizon+(r.linked?" link kept":" link removed, source cannot be re-read");
   older.set(key,(older.get(key)??0)+1);
  }
  return {thisCycle:compare(now,registry),older:Object.fromEntries(older),census:census(now,registry)};
 }finally{await client.query("ROLLBACK")}
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const {default:pg}=await import("pg");
 // The same address psql "$DATABASE_URL" uses. Nothing below can write.
 if(!process.env.DATABASE_URL){console.error("Set DATABASE_URL first.");process.exit(1)}
 const client=new pg.Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:10000});
 try{
  await client.connect();
  const out=await audit(client);
  console.log("\n1. This cycle's saved records, traced back");console.table(out.thisCycle.chain);
  console.log("2. Extra inputs rebuilt from the stored AeroDataBox bytes");console.table(out.thisCycle.rebuild);
  if(Object.keys(out.thisCycle.different).length)console.log("Inputs that differ (count of records):",out.thisCycle.different);
  if(Object.keys(out.thisCycle.problems).length)console.log("Records that could not be rebuilt:",out.thisCycle.problems);
  console.log("Records whose AeroDataBox flight carried each raw field");console.table(out.thisCycle.sent);
  console.log("3. Saved records from before this cycle");console.table(out.older);
  console.log("4. Every extra input in this cycle");
  for(const c of out.census)console.log([c.input,c.source,c.filled+"/"+c.of,"distinct "+c.distinct,c.filled?c.min+" to "+c.max:"empty"].join("  |  "));
  console.log("UV022_OWNER_DATA_AUDIT_DONE");
 }catch(e){console.error("UV022_OWNER_DATA_AUDIT_FAILED",/^([0-9A-Z]{5}|E[A-Z]{3,20})$/.test(e?.code??"")?e.code:/^UV022_[A-Z0-9_]+$/.test(e?.message??"")?e.message:"UNKNOWN");process.exitCode=1}
 finally{await client.end().catch(()=>{})}
}
