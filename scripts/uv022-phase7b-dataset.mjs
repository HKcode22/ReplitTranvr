// The kept records and labels as one dataset for Phase 7B, with how often each
// input is present. Reads only derived records, never provider data, in a
// read-only transaction.
//   UV022_OWNER_DATABASE_URL="$DATABASE_URL" node scripts/uv022-phase7b-dataset.mjs <new-file.jsonl>
// Records carry no airport or airline, so counts are by horizon and split only.
// Held-out test labels and test input counts stay sealed, as the research audit
// keeps them.
import {writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {ownerDatabaseUrl} from "./uv022-owner-report-reader.mjs";
import {loadExtendedParts} from "../server/collection/extended-features.mjs";
import {readiness} from "./uv022-phase7b-inputs.mjs";
import {missingLabelReport} from "./uv022-phase7b-missing-labels.mjs";
import {UNVERIFIED,UNVERIFIED_SQL} from "./uv022-owner-mark-unverified.mjs";

const need=(v,c)=>{if(!v)throw Error("UV022_DATASET_"+c)};
export const DATASET_SQL=Object.freeze({
 fragments:"SELECT convert_from(packet_bytes,'UTF8') AS body FROM phase7_private.pre_fragment_v39",
 groups:"SELECT row_id::text AS row_id,group_id::text AS group_id FROM phase7_private.pre_fragment_v39",
 extended:"SELECT release_row_id::text AS row_id,features FROM uv022_research.extended_feature WHERE research_expiry_utc>clock_timestamp()",
 labelStatus:"SELECT group_id::text AS group_id,status FROM uv022_research.label_status WHERE research_expiry_utc>clock_timestamp()",
 bundles:"SELECT convert_from(payload_bytes,'UTF8') AS body FROM phase7_private.derived_release_bundle_v39"
});

/** One row per kept record. A bundle adds the label, and the record itself if its fragment is gone. */
// `registered` names every extra input the registry files define, so one that
// never arrived is counted as missing rather than left out of the report.
export function buildDataset({fragments,bundles,groups=[],extended=[],labelStatus=[],registered=[],unverified=[]}){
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
 // The extra inputs and the label notes, where those tables exist.
 const more=new Map(extended.map(x=>[x.row_id,x.features])),group=new Map(groups.map(x=>[x.row_id,x.group_id])),why=new Map();
 for(const bundle of bundles)for(const r of bundle.packet.rows)group.set(r.releaseRowId,bundle.packet.packetId);
 for(const x of labelStatus)why.set(x.group_id,[...(why.get(x.group_id)??[]),x.status].sort());
 const extendedNames=[...new Set([...registered,...extended.flatMap(x=>Object.keys(x.features))])].sort();
 for(const r of out){
  r.extended=more.get(r.releaseRowId)??null;
  r.labelStatus=r.labelSealed?null:why.get(group.get(r.releaseRowId))??null;
 }
 // A record never verified before its cutoff stays in the file, named, and out
 // of every count a model is built from.
 const bad=new Set([...unverified.map(x=>x.group_id),...labelStatus.filter(x=>x.status===UNVERIFIED).map(x=>x.group_id)]);
 for(const r of out)if(bad.has(group.get(r.releaseRowId))){r.excluded=UNVERIFIED;r.label=null}
 const usable=out.filter(r=>!r.excluded);
 const summary={excludedUnverified:out.length-usable.length,records:out.length,extendedInputs:extendedNames.length,
  recordsWithExtended:out.filter(r=>r.extended).length,
  extendedPresent:Object.fromEntries(extendedNames.map(n=>[n,out.filter(r=>!r.labelSealed&&r.extended?.[n]!==null&&r.extended?.[n]!==undefined).length])),
  byHorizon:{}};
 for(const r of usable){
  const h=summary.byHorizon[r.horizon]??={records:0,testRecords:0,developmentRecords:0,labelled:0,labelOnes:0,
   inputs:Object.fromEntries([...names].sort().map(n=>[n,{present:0,missing:0}])),
   extraInputs:Object.fromEntries(extendedNames.map(n=>[n,{present:0,missing:0}]))};
  h.records++;
  if(r.labelSealed){h.testRecords++;continue}
  h.developmentRecords++;
  if(r.label!==null){h.labelled++;h.labelOnes+=r.label}
  for(const n of names)h.inputs[n][r.features[n]===null||r.features[n]===undefined?"missing":"present"]++;
  for(const n of extendedNames)h.extraInputs[n][r.extended?.[n]===null||r.extended?.[n]===undefined?"missing":"present"]++;
 }
 summary.model=readiness(usable,registered);
 const missing=missingLabelReport(usable);
 summary.missingLabels=missing.report;
 for(const r of out)r.labelWeight=missing.weights.get(r.releaseRowId)??null;
 return {rows:out,summary};
}

/** A dataset release's own identity (Phase 7B section 4): what is in the file,
 * how it was split, which inputs and which code made it. */
export function datasetManifest({text,summary,rows,codeSha,createdAtUtc}){
 const sha=v=>createHash("sha256").update(v).digest("hex");
 const split=Object.fromEntries(["train","validation","test"].map(s=>[s,rows.filter(r=>r.split===s).length]));
 const manifest={schema:"uv022.dataset-release.v1",fileSha256:sha(text),records:rows.length,split,
  inputColumns:summary.model.inputColumns,inputContractSha256:summary.model.inputContractSha256,
  labelsSha256:sha(rows.filter(r=>r.label!==null).map(r=>r.releaseRowId+":"+r.label).join("\n")),
  testLabels:"SEALED",codeSha,createdAtUtc};
 return {releaseId:sha(JSON.stringify({...manifest,createdAtUtc:null})),...manifest};
}

export async function readDataset(client){
 const parse=async sql=>(await client.query(sql)).rows.map(r=>JSON.parse(r.body));
 const rows=async sql=>(await client.query(sql)).rows;
 const has=async table=>(await client.query("SELECT to_regclass($1) IS NOT NULL AS x",[table])).rows[0].x===true;
 const linked=await has("phase7_private.pre_source_link_v39")&&await has("clean.phase5_cd_pre_task_v39");
 return buildDataset({unverified:linked?await rows(UNVERIFIED_SQL):[],fragments:await parse(DATASET_SQL.fragments),bundles:await parse(DATASET_SQL.bundles),
  groups:await rows(DATASET_SQL.groups),
  extended:await has("uv022_research.extended_feature")?await rows(DATASET_SQL.extended):[],
  labelStatus:await has("uv022_research.label_status")?await rows(DATASET_SQL.labelStatus):[],
  registered:loadExtendedParts().flatMap(p=>p.features.map(f=>f.name))});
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
  const text=rows.map(r=>JSON.stringify(r)).join("\n")+(rows.length?"\n":"");
  writeFileSync(file,text,{flag:"wx",mode:0o600});
  let codeSha=null;
  try{codeSha=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim()}catch{/* not a checkout */}
  writeFileSync(file+".manifest.json",JSON.stringify(datasetManifest({text,summary,rows,codeSha,createdAtUtc:new Date().toISOString()}),null,1)+"\n",{flag:"wx",mode:0o600});
  console.log(JSON.stringify(summary,null,1));
 }finally{await client.end()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)
 main().catch(e=>{console.error(/^UV022_[A-Z0-9_]+$/.test(e?.message)?e.message:"UV022_DATASET_FAILED "+(e?.code??""));process.exitCode=1});
