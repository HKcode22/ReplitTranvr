// The kept records and labels as one dataset for Phase 7B, with how often each
// input is present. Reads only derived records, never provider data, in a
// read-only transaction.
//   UV022_OWNER_DATABASE_URL="$DATABASE_URL" node scripts/uv022-phase7b-dataset.mjs <new-file.jsonl>
// Records carry no airport or airline, so counts are by horizon and split only.
// Held-out test labels and test input counts stay sealed, as the research audit
// keeps them.
import {writeFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {ownerDatabaseUrl} from "./uv022-owner-report-reader.mjs";

const need=(v,c)=>{if(!v)throw Error("UV022_DATASET_"+c)};
export const DATASET_SQL=Object.freeze({
 fragments:"SELECT convert_from(packet_bytes,'UTF8') AS body FROM phase7_private.pre_fragment_v39",
 bundles:"SELECT convert_from(payload_bytes,'UTF8') AS body FROM phase7_private.derived_release_bundle_v39"
});

/** One row per kept record. A bundle adds the label, and the record itself if its fragment is gone. */
export function buildDataset({fragments,bundles}){
 const rows=new Map(),names=new Set();
 const add=r=>{
  need(typeof r?.releaseRowId==="string"&&["train","validation","test"].includes(r.split)&&r.featureBuckets,"RECORD_SHAPE");
  const features=JSON.stringify(Object.entries(r.featureBuckets).sort()),old=rows.get(r.releaseRowId);
  if(old){need(old.features===features&&old.split===r.split&&old.horizon===r.horizon,"RECORD_CONFLICT");return}
  Object.keys(r.featureBuckets).forEach(n=>names.add(n));
  rows.set(r.releaseRowId,{releaseRowId:r.releaseRowId,horizon:r.horizon,split:r.split,studyDay:r.cohortBucket+1,qualityFlags:r.qualityFlags,features,label:null});
 };
 for(const packet of fragments)for(const r of packet.rows)add(r);
 for(const bundle of bundles){
  // Cycle 2 writes schedule-revision bundles only. Another kind would hold
  // labels this export does not read, so it stops rather than leave them out.
  need(bundle.schema==="v39.phase7.conditional-schedule-derived-bundle.v1","BUNDLE_SCHEMA");
  // A bundle's copy of a record is marked as settled; the record is the same.
  for(const r of bundle.packet.rows)add({...r,qualityFlags:r.qualityFlags&~0x10000000});
  for(const t of bundle.conditional.rows){
   const row=rows.get(t.releaseRowId);
   need(row&&(t.value===0||t.value===1),"LABEL_SCOPE");
   need(row.label===null||row.label===t.value,"LABEL_CONFLICT");
   row.label=t.value;
  }
 }
 const out=[...rows.values()].sort((a,b)=>a.releaseRowId<b.releaseRowId?-1:1).map(r=>{
  const sealed=r.split==="test";
  return {...r,features:Object.fromEntries(JSON.parse(r.features)),label:sealed?null:r.label,labelSealed:sealed};
 });
 const summary={records:out.length,byHorizon:{}};
 for(const r of out){
  const h=summary.byHorizon[r.horizon]??={records:0,testRecords:0,developmentRecords:0,labelled:0,labelOnes:0,
   inputs:Object.fromEntries([...names].sort().map(n=>[n,{present:0,missing:0}]))};
  h.records++;
  if(r.labelSealed){h.testRecords++;continue}
  h.developmentRecords++;
  if(r.label!==null){h.labelled++;h.labelOnes+=r.label}
  for(const n of names)h.inputs[n][r.features[n]===null||r.features[n]===undefined?"missing":"present"]++;
 }
 return {rows:out,summary};
}

export async function readDataset(client){
 const parse=async sql=>(await client.query(sql)).rows.map(r=>JSON.parse(r.body));
 return buildDataset({fragments:await parse(DATASET_SQL.fragments),bundles:await parse(DATASET_SQL.bundles)});
}

async function main(){
 const file=process.argv[2];need(file,"OUTPUT_FILE_REQUIRED");
 const url=ownerDatabaseUrl(process.env.UV022_OWNER_DATABASE_URL);
 const {default:pg}=await import("pg");
 const client=new pg.Client({connectionString:url,connectionTimeoutMillis:8000,query_timeout:60000,application_name:"uv022_phase7b_dataset"});
 await client.connect();
 try{
  await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  const {rows,summary}=await readDataset(client);
  await client.query("ROLLBACK");
  // Never over an existing file.
  writeFileSync(file,rows.map(r=>JSON.stringify(r)).join("\n")+(rows.length?"\n":""),{flag:"wx",mode:0o600});
  console.log(JSON.stringify(summary,null,1));
 }finally{await client.end()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)
 main().catch(e=>{console.error(/^UV022_[A-Z0-9_]+$/.test(e?.message)?e.message:"UV022_DATASET_FAILED "+(e?.code??""));process.exitCode=1});
