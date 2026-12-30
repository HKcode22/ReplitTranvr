// Stores the notes a job took while it worked. It runs after that job, with its
// own narrow login, so it cannot affect a record or a label. Extra features are
// stored only when the owner has approved the exact registry file. Prints
// counts only.
import {existsSync,readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {loadExtendedParts,joinRegistries,boundedFeatures,historyFeatures,groupHistoryFeatures,changeFeatures,HISTORY_SOURCE} from "../server/collection/extended-features.mjs";
import {ownerDatabaseUrl} from "./uv022-owner-report-reader.mjs";
import {loadPolicy,licensedAllowed,planKeepsContents} from "../server/collection/retention-policy.mjs";

const uuid=x=>typeof x==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(x);
const clock=x=>typeof x==="string"&&Number.isFinite(Date.parse(x));

/** `parts` are the registry files; `approved` the digests the owner set. Only
 * the approved files' inputs are stored, under their joint digest. */
export function approvedRegistry(parts,approved){return joinRegistries(parts.filter(p=>approved.includes(p.sha256)))}

export function sortNotes(text,{parts,approved,policy=loadPolicy(),licensedApproval=undefined,now=Date.now()}){
 const exact=new Map();
 const written=joinRegistries(parts),registry=approvedRegistry(parts,approved);
 const features=new Map(),labels=new Map(),boards=new Map();let refused=0,notApproved=0;
 const history=Boolean(registry?.features.some(f=>f.source===HISTORY_SOURCE));
 const tracked=Boolean(registry?.features.some(f=>f.name==="status_changed"));
 const mark=v=>typeof v==="string"&&/^[a-f0-9]{16}$/.test(v)?v:null;
 const whole=x=>Number.isSafeInteger(x)&&x>=0&&x<=10000;
 for(const line of text.split("\n").filter(Boolean)){
  let n;try{n=JSON.parse(line)}catch{refused++;continue}
  if(n.kind==="licensed"&&uuid(n.releaseRowId)&&["T-24h","T-6h","T-90m"].includes(n.horizon)&&clock(n.researchExpiryUtc)&&n.observation&&typeof n.observation==="object"){
   // Checked again where it is stored: the plan and the approval must still hold.
   if(!licensedAllowed(policy,licensedApproval,now)||n.policySha256!==policy.sha256){notApproved++;continue}
   exact.set(n.releaseRowId,{releaseRowId:n.releaseRowId,horizon:n.horizon,researchExpiryUtc:n.researchExpiryUtc,policySha256:policy.sha256,observation:n.observation});
  }else if(n.kind==="features"&&uuid(n.releaseRowId)&&["T-24h","T-6h","T-90m"].includes(n.horizon)&&clock(n.researchExpiryUtc)&&n.features){
   if(!registry||n.registrySha256!==written.sha256){notApproved++;continue}
   features.set(n.releaseRowId,{releaseRowId:n.releaseRowId,horizon:n.horizon,researchExpiryUtc:n.researchExpiryUtc,features:boundedFeatures(n.features,registry),
    // Used to find the airport's history, never stored with the record.
    ...(history&&/^[A-Z]{4}$/.test(n.origin??"")&&clock(n.anchorUtc)?{origin:n.origin,anchorUtc:n.anchorUtc,
     ...(/^[A-Z0-9]{3}$/.test(n.airline??"")?{airline:n.airline}:{}),...(/^[A-Z]{4}$/.test(n.destination??"")?{destination:n.destination}:{})}:{}),
    ...(tracked&&clock(n.anchorUtc)&&/^[a-f0-9]{64}$/.test(n.flight??"")?{track:{flight:n.flight,observedAtUtc:n.anchorUtc,
     marks:{gate:mark(n.marks?.gate),terminal:mark(n.marks?.terminal),aircraft:mark(n.marks?.aircraft)}}}:{})});
  }else if(n.kind==="board"&&/^[A-Z]{4}$/.test(n.airport??"")&&[n.windowStartUtc,n.windowEndUtc,n.observedAtUtc].every(clock)&&
    [n.departures,n.revised,n.late,n.cancelled].every(whole)&&n.departures>0&&n.late<=n.revised&&n.revised<=n.departures&&n.cancelled<=n.departures){
   if(history)boards.set(n.airport+"|"+n.windowStartUtc+"|"+n.observedAtUtc,n);
  }else if(n.kind==="label"&&uuid(n.groupId)&&/^[A-Z_]{1,64}$/.test(n.status??"")&&clock(n.researchExpiryUtc))
   labels.set(n.groupId+"|"+n.status,{groupId:n.groupId,status:n.status,researchExpiryUtc:n.researchExpiryUtc});
  else refused++;
 }
 return {features:[...features.values()],labels:[...labels.values()],boards:[...boards.values()],licensed:[...exact.values()],refused,notApproved,registry};
}

// Compares each flight with its own earlier reading, then keeps this one for
// two days. A fault leaves the change inputs missing and loses nothing else.
async function flightChanges(client,notes){
 const out={changesFilled:0};
 const list=notes.features.filter(f=>f.track).sort((a,b)=>Date.parse(a.track.observedAtUtc)-Date.parse(b.track.observedAtUtc));
 if(!list.length)return out;
 try{
  if((await client.query("SELECT to_regclass('uv022_research.flight_observation') IS NOT NULL AS x")).rows?.[0]?.x!==true)return out;
  for(const f of list){
   const values={departure_revision_step:f.features.departure_revision_step,arrival_revision_step:f.features.arrival_revision_step,
    status_code:f.features.status_code,...f.track.marks};
   const [earlier]=(await client.query("SELECT observed_at_utc,observed FROM uv022_research.flight_observation WHERE flight_sha256=$1 AND observed_at_utc<$2::timestamptz ORDER BY observed_at_utc DESC LIMIT 1",
    [f.track.flight,f.track.observedAtUtc])).rows;
   if(earlier){
    const more=changeFeatures({observedAtUtc:new Date(earlier.observed_at_utc).toISOString(),values:earlier.observed},{observedAtUtc:f.track.observedAtUtc,values});
    if(Object.keys(more).length){f.features=boundedFeatures({...f.features,...more},notes.registry);out.changesFilled++}
   }
   await client.query("INSERT INTO uv022_research.flight_observation(flight_sha256,horizon,observed_at_utc,observed,delete_after_utc) VALUES($1,$2,$3::timestamptz,$4::jsonb,$3::timestamptz+interval '48 hours') ON CONFLICT DO NOTHING",
    [f.track.flight,f.horizon,f.track.observedAtUtc,JSON.stringify(values)]);
  }
 }catch(e){out.changesFailed=/^[0-9A-Z]{5}$/.test(e?.code??"")?e.code:"UNKNOWN"}
 return out;
}

// Airport counts are kept and read here. A fault leaves the history inputs
// missing and never loses the other notes.
async function airportHistory(client,notes){
 const out={boards:0,historyFilled:0};
 if(!notes.registry?.features.some(f=>f.source===HISTORY_SOURCE))return out;
 try{
  // Rows last as long as the research they serve; nothing is invented.
  const known=[...notes.features,...notes.labels].map(x=>x.researchExpiryUtc).sort((a,b)=>Date.parse(a)-Date.parse(b)).at(-1)??
   (await client.query("SELECT greatest((SELECT max(research_expiry_utc) FROM uv022_research.extended_feature),(SELECT max(research_expiry_utc) FROM uv022_research.label_status)) AS x")).rows[0]?.x;
  if(known)for(const b of notes.boards??[])out.boards+=(await client.query(
   "INSERT INTO uv022_research.board_summary(airport_icao,window_start_utc,window_end_utc,observed_at_utc,departures,revised,late,cancelled,research_expiry_utc) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT DO NOTHING",
   [b.airport,b.windowStartUtc,b.windowEndUtc,b.observedAtUtc,b.departures,b.revised,b.late,b.cancelled,known])).rowCount;
  // Airline and route counts need their own table; without it those inputs stay missing.
  const groups=(await client.query("SELECT to_regclass('uv022_research.board_group_summary') IS NOT NULL AS x")).rows?.[0]?.x===true;
  if(known&&groups)for(const b of notes.boards??[])for(const g of b.groups??[])await client.query(
   "INSERT INTO uv022_research.board_group_summary(airport_icao,group_kind,group_code,window_start_utc,window_end_utc,observed_at_utc,departures,revised,late,cancelled,research_expiry_utc) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT DO NOTHING",
   [b.airport,g.kind,g.code,b.windowStartUtc,b.windowEndUtc,b.observedAtUtc,g.departures,g.revised,g.late,g.cancelled,known]);
  for(const f of notes.features.filter(x=>x.origin)){
   if(groups)for(const [prefix,kind,code] of [["airline","AIRLINE",f.airline],["route","DESTINATION",f.destination]]){
    if(!code)continue;
    const own=(await client.query(
     "SELECT DISTINCT ON (window_start_utc) window_start_utc,window_end_utc,observed_at_utc,departures,revised,late,cancelled FROM uv022_research.board_group_summary "+
     "WHERE airport_icao=$1 AND group_kind=$2 AND group_code=$3 AND window_end_utc<=$4::timestamptz AND observed_at_utc<=$4::timestamptz AND window_end_utc>$4::timestamptz-interval '7 days' "+
     "ORDER BY window_start_utc,observed_at_utc DESC",[f.origin,kind,code,f.anchorUtc])).rows;
    const more=groupHistoryFeatures(prefix,own.map(r=>({windowEndUtc:new Date(r.window_end_utc).toISOString(),observedAtUtc:new Date(r.observed_at_utc).toISOString(),
     departures:r.departures,revised:r.revised,late:r.late,cancelled:r.cancelled})),Date.parse(f.anchorUtc));
    if(Object.keys(more).length)f.features=boundedFeatures({...f.features,...more},notes.registry);
   }
   // The same airline across every airport read.
   if(groups&&f.airline){
    const all=(await client.query(
     "SELECT DISTINCT ON (airport_icao,window_start_utc) window_end_utc,observed_at_utc,departures,revised,late,cancelled FROM uv022_research.board_group_summary "+
     "WHERE group_kind='AIRLINE' AND group_code=$1 AND window_end_utc<=$2::timestamptz AND observed_at_utc<=$2::timestamptz AND window_end_utc>$2::timestamptz-interval '7 days' "+
     "ORDER BY airport_icao,window_start_utc,observed_at_utc DESC",[f.airline,f.anchorUtc])).rows;
    const more=groupHistoryFeatures("carrier_network",all.map(r=>({windowEndUtc:new Date(r.window_end_utc).toISOString(),observedAtUtc:new Date(r.observed_at_utc).toISOString(),
     departures:r.departures,revised:r.revised,late:r.late,cancelled:r.cancelled})),Date.parse(f.anchorUtc));
    if(Object.keys(more).length)f.features=boundedFeatures({...f.features,...more},notes.registry);
   }
   const {rows}=await client.query(
    "SELECT DISTINCT ON (window_start_utc) window_start_utc,window_end_utc,observed_at_utc,departures,revised,late,cancelled FROM uv022_research.board_summary "+
    "WHERE airport_icao=$1 AND window_end_utc<=$2::timestamptz AND observed_at_utc<=$2::timestamptz AND window_end_utc>$2::timestamptz-interval '30 days' "+
    "ORDER BY window_start_utc,observed_at_utc DESC",[f.origin,f.anchorUtc]);
   const found=historyFeatures(rows.map(r=>({windowEndUtc:new Date(r.window_end_utc).toISOString(),observedAtUtc:new Date(r.observed_at_utc).toISOString(),
    departures:r.departures,revised:r.revised,late:r.late,cancelled:r.cancelled})),Date.parse(f.anchorUtc));
   if(!Object.keys(found).length)continue;
   f.features=boundedFeatures({...f.features,...found},notes.registry);out.historyFilled++;
  }
  await client.query("DELETE FROM uv022_research.board_summary WHERE research_expiry_utc<=clock_timestamp()");
  if(groups)await client.query("DELETE FROM uv022_research.board_group_summary WHERE research_expiry_utc<=clock_timestamp()");
 }catch(e){out.historyFailed=/^[0-9A-Z]{5}$/.test(e?.code??"")?e.code:"UNKNOWN"}
 return out;
}

export async function storeNotes(client,notes){
 const {registry}=notes;
 let features=0,labels=0;
 const history={...await airportHistory(client,notes),...await flightChanges(client,notes)};
 if(notes.features.length){
  await client.query("INSERT INTO uv022_research.feature_registry(sha256,version,definition) VALUES($1,$2,$3::jsonb) ON CONFLICT DO NOTHING",
   [registry.sha256,registry.version,JSON.stringify({features:registry.features})]);
  for(const f of notes.features)features+=(await client.query(
   "INSERT INTO uv022_research.extended_feature(release_row_id,horizon,registry_sha256,research_expiry_utc,features) VALUES($1,$2,$3,$4,$5::jsonb) ON CONFLICT DO NOTHING",
   [f.releaseRowId,f.horizon,registry.sha256,f.researchExpiryUtc,JSON.stringify(f.features)])).rowCount;
 }
 for(const l of notes.labels)labels+=(await client.query(
  "INSERT INTO uv022_research.label_status(group_id,status,research_expiry_utc) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
  [l.groupId,l.status,l.researchExpiryUtc])).rowCount;
 let licensed=0;
 for(const x of notes.licensed??[])licensed+=(await client.query(
  "INSERT INTO uv022_research.licensed_observation(release_row_id,horizon,policy_sha256,research_expiry_utc,observation) VALUES($1,$2,$3,$4,$5::jsonb) ON CONFLICT DO NOTHING",
  [x.releaseRowId,x.horizon,x.policySha256,x.researchExpiryUtc,JSON.stringify(x.observation)])).rowCount;
 return {features,labels,licensed,expired:await expireNotes(client),...history};
}

/** Removes extra inputs and label notes past their research end date, and
 * every exact provider value once the plan stops allowing it to be kept. */
export async function expireNotes(client,policy=loadPolicy(),now=Date.now()){
 let expired=0;
 if((await client.query("SELECT to_regclass('uv022_research.flight_observation') IS NOT NULL AS x")).rows?.[0]?.x===true)
  await client.query("DELETE FROM uv022_research.flight_observation WHERE delete_after_utc<=clock_timestamp()");
 // The table exists only after the owner has run the research tables command again.
 if((await client.query("SELECT to_regclass('uv022_research.licensed_observation') IS NOT NULL AS x")).rows?.[0]?.x===true)
  expired+=(await client.query("DELETE FROM uv022_research.licensed_observation"+
   (planKeepsContents(policy,now)?" WHERE research_expiry_utc<=clock_timestamp()":""))).rowCount;
 if((await client.query("SELECT to_regclass('uv022_research.coverage_summary') IS NOT NULL AS x")).rows?.[0]?.x===true)
  await client.query("DELETE FROM uv022_research.coverage_summary WHERE research_expiry_utc<=clock_timestamp()");
 for(const table of ["extended_feature","label_status"])
  expired+=(await client.query("DELETE FROM uv022_research."+table+" WHERE research_expiry_utc<=clock_timestamp()")).rowCount;
 return expired;
}

/** Proves the writer login can write every table. Everything is rolled back. */
export async function checkWriter(client){
 const id="00000000-0000-4000-8000-000000000000",sha="0".repeat(64),when="2099-01-01T00:00:00.000Z";
 await client.query("BEGIN");
 try{
  await client.query("SET LOCAL statement_timeout='12000ms'");
  await storeNotes(client,{registry:{sha256:sha,version:1,features:[{name:"writer_check",source:HISTORY_SOURCE}]},
   features:[{releaseRowId:id,horizon:"T-6h",researchExpiryUtc:when,features:{}}],
   labels:[{groupId:id,status:"WRITER_CHECK",researchExpiryUtc:when}],
   boards:[{airport:"ZZZZ",windowStartUtc:when,windowEndUtc:when,observedAtUtc:when,departures:1,revised:0,late:0,cancelled:0}]});
  await client.query("SELECT 1 FROM uv022_research.board_summary LIMIT 1");
  // The history tables are skipped silently when absent, so name them here.
  // The licensed table is left out: it stays off until a plan allows it.
  const found=await client.query("SELECT t,coalesce(has_table_privilege(to_regclass(t),'INSERT'),false) ok FROM unnest($1::text[]) t",
   [["uv022_research.board_group_summary","uv022_research.flight_observation","uv022_research.coverage_summary"]]);
  const missing=found.rows.filter(r=>!r.ok).map(r=>r.t);
  if(missing.length)return {status:"UV022_NOTES_WRITER_TABLES_MISSING",missing};
 }finally{await client.query("ROLLBACK")}
 return {status:"UV022_NOTES_WRITER_OK_ROLLED_BACK"};
}

export async function writerClient(url){
 const {default:pg}=await import("pg");
 const client=new pg.Client({connectionString:ownerDatabaseUrl(url),connectionTimeoutMillis:8000,query_timeout:20000,application_name:"uv022_notes"});
 await client.connect();
 return client;
}

// An annotation shows on the run without failing the job that kept the record.
const alarm=text=>console.log("::error title=UV022 research notes::"+text);

async function main(){
 const e=process.env,file=e.UV022_NOTES_FILE;
 if(!file||!existsSync(file)){
  // Expiry must not wait for new notes: after the last cycle none are taken.
  if(!e.UV022_NOTES_DB){console.log(JSON.stringify({status:"UV022_NOTES_NONE"}));return}
  const idle=await writerClient(e.UV022_NOTES_DB);
  try{console.log(JSON.stringify({status:"UV022_NOTES_NONE",expired:await expireNotes(idle)}))}finally{await idle.end()}
  return;
 }
 if(!e.UV022_NOTES_DB){alarm("Notes were taken but no writer login is configured.");console.log(JSON.stringify({status:"UV022_NOTES_TABLES_NOT_INSTALLED"}));return}
 const notes=sortNotes(readFileSync(file,"utf8"),{parts:loadExtendedParts(),
  licensedApproval:e.UV022_LICENSED_APPROVED_SHA256,
  approved:[e.UV022_EXTENDED_APPROVED_SHA256,e.UV022_EXTENDED_APPROVED_SHA256_2,e.UV022_HISTORY_APPROVED_SHA256,e.UV022_REFERENCE_APPROVED_SHA256,e.UV022_FAA_APPROVED_SHA256,e.UV022_EXTENDED_APPROVED_SHA256_3,e.UV022_DESTINATION_APPROVED_SHA256]});
 const client=await writerClient(e.UV022_NOTES_DB);
 try{
  const out=await storeNotes(client,notes);
  if(out.historyFailed)alarm("Airport history was not stored: "+out.historyFailed);
  if(notes.notApproved||notes.refused)alarm("Notes left out: "+notes.notApproved+" not approved, "+notes.refused+" unreadable.");
  console.log(JSON.stringify({status:"UV022_NOTES_STORED",...out,refused:notes.refused,notApproved:notes.notApproved}));
 }finally{await client.end()}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)
 // Reported, never failed: losing a note must not fail the job that kept the record.
 main().catch(e=>{alarm("UV022_NOTES_FAILED "+(/^[0-9A-Z]{5}$/.test(e?.code??"")?e.code:""))});
