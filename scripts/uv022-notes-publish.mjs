// Stores the notes a job took while it worked. It runs after that job, with its
// own narrow login, so it cannot affect a record or a label. Extra features are
// stored only when the owner has approved the exact registry file. Prints
// counts only.
import {existsSync,readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {loadExtendedParts,joinRegistries,boundedFeatures} from "../server/collection/extended-features.mjs";
import {ownerDatabaseUrl} from "./uv022-owner-report-reader.mjs";

const uuid=x=>typeof x==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(x);
const clock=x=>typeof x==="string"&&Number.isFinite(Date.parse(x));

/** `parts` are the registry files; `approved` the digests the owner set. Only
 * the approved files' inputs are stored, under their joint digest. */
export function approvedRegistry(parts,approved){return joinRegistries(parts.filter(p=>approved.includes(p.sha256)))}

export function sortNotes(text,{parts,approved}){
 const written=joinRegistries(parts),registry=approvedRegistry(parts,approved);
 const features=new Map(),labels=new Map();let refused=0,notApproved=0;
 for(const line of text.split("\n").filter(Boolean)){
  let n;try{n=JSON.parse(line)}catch{refused++;continue}
  if(n.kind==="features"&&uuid(n.releaseRowId)&&["T-24h","T-6h","T-90m"].includes(n.horizon)&&clock(n.researchExpiryUtc)&&n.features){
   if(!registry||n.registrySha256!==written.sha256){notApproved++;continue}
   features.set(n.releaseRowId,{releaseRowId:n.releaseRowId,horizon:n.horizon,researchExpiryUtc:n.researchExpiryUtc,features:boundedFeatures(n.features,registry)});
  }else if(n.kind==="label"&&uuid(n.groupId)&&/^[A-Z_]{1,64}$/.test(n.status??"")&&clock(n.researchExpiryUtc))
   labels.set(n.groupId+"|"+n.status,{groupId:n.groupId,status:n.status,researchExpiryUtc:n.researchExpiryUtc});
  else refused++;
 }
 return {features:[...features.values()],labels:[...labels.values()],refused,notApproved,registry};
}

export async function storeNotes(client,notes){
 const {registry}=notes;
 let features=0,labels=0;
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
 let expired=0;
 for(const table of ["extended_feature","label_status"])
  expired+=(await client.query("DELETE FROM uv022_research."+table+" WHERE research_expiry_utc<=clock_timestamp()")).rowCount;
 return {features,labels,expired};
}

async function main(){
 const e=process.env,file=e.UV022_NOTES_FILE;
 if(!file||!existsSync(file)){console.log(JSON.stringify({status:"UV022_NOTES_NONE"}));return}
 if(!e.UV022_NOTES_DB){console.log(JSON.stringify({status:"UV022_NOTES_TABLES_NOT_INSTALLED"}));return}
 const notes=sortNotes(readFileSync(file,"utf8"),{parts:loadExtendedParts(),
  approved:[e.UV022_EXTENDED_APPROVED_SHA256,e.UV022_EXTENDED_APPROVED_SHA256_2]});
 const {default:pg}=await import("pg");
 const client=new pg.Client({connectionString:ownerDatabaseUrl(e.UV022_NOTES_DB),connectionTimeoutMillis:8000,query_timeout:20000,application_name:"uv022_notes"});
 await client.connect();
 try{console.log(JSON.stringify({status:"UV022_NOTES_STORED",...await storeNotes(client,notes),refused:notes.refused,notApproved:notes.notApproved}))}
 finally{await client.end()}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)
 // Reported, never failed: losing a note must not fail the job that kept the record.
 main().catch(e=>{console.log("::warning::UV022_NOTES_FAILED "+(/^[0-9A-Z]{5}$/.test(e?.code??"")?e.code:""))});
