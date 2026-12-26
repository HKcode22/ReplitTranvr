// G11: exact prospective paired-site eligibility against the existing
// original active sampling frame; temporary owner shell only. No paid IO,
// signing, draw, source contents, DB writes, new role or persistent process.
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
const need=(x,c)=>{if(!x)throw Error("UV022_C2_FRAME_"+c)};
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const slots=["HUB","MID_A","MID_B","REGIONAL"];
const one=r=>{need(r?.rowCount===1&&r.rows?.length===1,"EXACT_ROW");return r.rows[0]};
const digest=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
function pairedSites(geometry,expectedGeometrySha256){
 need(geometry?.schema==="travnr.phase6b.cycle2.original-date-geometry-review-candidate.v1"&&geometry.status==="PROPOSED_NOT_SIGNED_NOT_APPROVED_NO_GO"&&sha(expectedGeometrySha256)&&digest(geometry)===expectedGeometrySha256&&Array.isArray(geometry.days)&&geometry.days.length===31,"GEOMETRY_PIN");
 const out=[],pairs=new Map();
 for(const [i,g] of geometry.days.entries()){
  need(g.runDayIndex===i+1,"DAY_ORDER");
  if(g.pairId===null){need(g.airportsIfKnown===null&&g.crossoverPeriod===null,"ORDINARY_SELECTION");continue}
  need(/^pair-[1-5]$/.test(g.pairId)&&[1,2].includes(g.crossoverPeriod)&&g.airportsIfKnown&&Object.keys(g.airportsIfKnown).length===4&&slots.every(s=>/^[A-Z]{4}$/.test(g.airportsIfKnown[s]??""))&&new Set(slots.map(s=>g.airportsIfKnown[s])).size===4,"PAIR_SCOPE");
  if(g.crossoverPeriod===1){need(!pairs.has(g.pairId),"PAIR_DUPLICATE");pairs.set(g.pairId,{airports:g.airportsIfKnown,replayed:false});for(const slot of slots)out.push({pairId:g.pairId,slot,icao:g.airportsIfKnown[slot]})}
  else {const old=pairs.get(g.pairId);need(old&&!old.replayed&&slots.every(s=>old.airports[s]===g.airportsIfKnown[s]),"PAIR_REPLAY");old.replayed=true}
 }
 need(pairs.size===5&&out.length===20&&[...pairs.values()].every(x=>x.replayed),"PAIR_COUNT");
 return out;
}
export async function inspectCycleTwoFrame({pool,geometry,expectedGeometrySha256}){
 const sites=pairedSites(geometry,expectedGeometrySha256);
 need(typeof pool?.connect==="function","POOL");
 const c=await pool.connect();let began=false,terminal=false;
 try{
  began=true;await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await c.query("SET LOCAL statement_timeout='12000ms'; SET LOCAL lock_timeout='1500ms'");
  const db=one(await c.query("SELECT current_database() name,current_setting('server_version_num')::int version,pg_is_in_recovery() replica,current_setting('transaction_read_only') ro,clock_timestamp() snapshot"));
  need(db.name==="neondb"&&db.version>=160000&&db.version<170000&&db.replica===false&&db.ro==="on"&&db.snapshot instanceof Date&&Number.isFinite(db.snapshot.getTime()),"DATABASE_SCOPE");
  const reg=await c.query("SELECT active_frame_version,frame_hash,traffic_reference_hash,region_mapping_hash,tier_hash FROM clean.adb_sampling_frame_registry WHERE registry_key='ACTIVE' LIMIT 2");
  const report={status:"CYCLE2_FRAME_HOLD_NOT_AUTHORIZED",observedAtUtc:db.snapshot.toISOString(),geometrySha256:expectedGeometrySha256,frameVersion:null,frameSha256:null,metadata:null,frameCounts:null,eligibleRegionCounts:[],pairedSlots:20,pairedEligible:0,pairedUnresolved:[],distinctPairedHubSites:new Set(sites.filter(x=>x.slot==="HUB").map(x=>x.icao)).size,ordinaryAirportSelectionsCreated:0,independentSeedWitnessVerified:false,providerRightsVerified:false,budgetApproved:false,calendarSigned:false,paidGo:false,providerCalls:0,databaseWrites:0};
  if(reg.rowCount===1&&reg.rows?.length===1){
   const r=reg.rows[0];
   need(typeof r.active_frame_version==="string"&&r.active_frame_version.length>0&&r.active_frame_version.length<=200&&sha(r.frame_hash),"FRAME_IDENTITY");
   const args=[r.active_frame_version,r.frame_hash];report.frameVersion=r.active_frame_version;report.frameSha256=r.frame_hash;
   report.metadata={trafficReferenceSha256:r.traffic_reference_hash,regionMappingSha256:r.region_mapping_hash,tierSha256:r.tier_hash};
   const counts=one(await c.query("SELECT COUNT(*)::int total,COUNT(*) FILTER(WHERE frame_hash IS DISTINCT FROM $2)::int mismatched,COUNT(*) FILTER(WHERE frame_hash=$2 AND in_frame AND tier_verified AND pre_eligible AND post_eligible AND region IS NOT NULL)::int eligible FROM clean.adb_sampling_frame WHERE frame_version=$1",args));
   need([counts.total,counts.mismatched,counts.eligible].every(x=>Number.isSafeInteger(x)&&x>=0)&&counts.mismatched<=counts.total&&counts.eligible<=counts.total-counts.mismatched,"FRAME_COUNTS");
   report.frameCounts=counts;
   const region=await c.query("SELECT tier,region,COUNT(*)::int eligible FROM clean.adb_sampling_frame WHERE frame_version=$1 AND frame_hash=$2 AND in_frame AND tier_verified AND pre_eligible AND post_eligible AND region IS NOT NULL GROUP BY tier,region ORDER BY tier,region",args);
   need(region.rowCount===region.rows?.length&&region.rows.length<=120&&region.rows.every(x=>["HUB","MID","REGIONAL"].includes(x.tier)&&typeof x.region==="string"&&x.region.length>0&&x.region.length<=80&&Number.isSafeInteger(x.eligible)&&x.eligible>0)&&region.rows.reduce((n,x)=>n+x.eligible,0)===counts.eligible,"REGION_COUNTS");
   report.eligibleRegionCounts=region.rows;
   const icaos=[...new Set(sites.map(s=>s.icao))];
   const got=await c.query("SELECT icao,tier,region,in_frame,tier_verified,pre_eligible,post_eligible FROM clean.adb_sampling_frame WHERE frame_version=$1 AND frame_hash=$2 AND icao=ANY($3::text[]) LIMIT 41",[...args,icaos]);
   need(got.rowCount===got.rows?.length&&got.rows.length<=40&&got.rows.every(x=>icaos.includes(x.icao)),"PAIR_FRAME_CARDINALITY");
   for(const site of sites){
    const rows=got.rows.filter(x=>x.icao===site.icao),tier=site.slot.startsWith("MID_")?"MID":site.slot;
    const row=rows[0],valid=rows.length===1&&row.tier===tier&&typeof row.region==="string"&&row.region.length>0&&row.region.length<=80&&[row.in_frame,row.tier_verified,row.pre_eligible,row.post_eligible].every(x=>x===true);
    if(valid)report.pairedEligible++;else report.pairedUnresolved.push({...site,reason:rows.length===0?"MISSING":rows.length>1?"AMBIGUOUS":"NOT_DUAL_ELIGIBLE_OR_TIER"});
   }
   const totals=Object.fromEntries(["HUB","MID","REGIONAL"].map(t=>[t,region.rows.filter(x=>x.tier===t).reduce((n,x)=>n+x.eligible,0)]));
   if(counts.total>0&&counts.mismatched===0&&Object.values(report.metadata).every(sha)&&report.pairedEligible===20&&totals.HUB>=5&&totals.MID>=2&&totals.REGIONAL>=1)report.status="CYCLE2_FRAME_PAIR_ELIGIBILITY_MATCH_REVIEW_REQUIRED";
  }else need(reg.rowCount===reg.rows?.length&&reg.rows.length<=2,"REGISTRY_CARDINALITY");
  terminal=true;await c.query("ROLLBACK");
  return Object.freeze(report);
 }finally{try{if(began&&!terminal)await c.query("ROLLBACK")}finally{c.release(true)}}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 let pool;
 try{
  need(process.argv.length===5&&process.argv[2]==="--once"&&process.env.GITHUB_ACTIONS!=="true"&&typeof process.env.DATABASE_URL==="string"&&process.env.DATABASE_URL.length>0,"OWNER_TEMPORARY_SHELL");
  const geometry=JSON.parse(readFileSync(process.argv[3],"utf8")),expectedGeometrySha256=process.argv[4];
  // Verify geometry before opening a database connection.
  pairedSites(geometry,expectedGeometrySha256);
  const {default:pg}=await import("pg");pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:1,connectionTimeoutMillis:10000,application_name:"uv022_c2_frame_readonly"});
  const report=await inspectCycleTwoFrame({pool,geometry,expectedGeometrySha256});
  console.log(JSON.stringify(report));process.exitCode=report.status==="CYCLE2_FRAME_PAIR_ELIGIBILITY_MATCH_REVIEW_REQUIRED"?0:2;
 }catch{console.error("UV022_C2_FRAME_HELD_NO_PROVIDER_NO_DB_WRITES");process.exitCode=2}
 finally{if(pool)await pool.end()}
}
