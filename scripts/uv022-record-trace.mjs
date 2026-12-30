// Follows one kept record from the paid response to the dataset row and says
// which links are there. Read-only; prints no flight, airline or airport.
//   UV022_OWNER_DATABASE_URL="$DATABASE_URL" node scripts/uv022-record-trace.mjs
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {ownerDatabaseUrl} from "./uv022-owner-report-reader.mjs";
import {readDataset} from "./uv022-phase7b-dataset.mjs";

export const TRACE_SQL=Object.freeze({
 // Signed receipts are the proof that a record existed before its cutoff.
 receipts:"SELECT count(*)::int n FROM phase6_private.frozen_native_packet_v39 WHERE kind='PHASE7_SIGNED_REVIEW'",
 overdue:"SELECT count(*)::int n FROM phase6_private.frozen_native_packet_v39 WHERE retention_not_after_utc<clock_timestamp()"
});

/** The record followed: a labelled one if any, else the first development one. */
export function traceRecord(rows,{receipts,overdue}){
 const open=rows.filter(r=>!r.labelSealed),row=open.find(r=>r.label!==null&&r.extended)??open.find(r=>r.label!==null)??open[0];
 if(!row)return {status:"UV022_TRACE_NO_RECORD_YET"};
 const links={
  recordKept:true,
  signedInputsPresent:Object.values(row.features).filter(v=>v!==null).length,
  signedReceiptsHeld:receipts,
  extraInputsPresent:row.extended?Object.values(row.extended).filter(v=>v!==null).length:0,
  labelStatus:row.labelStatus,
  labelled:row.label!==null,
  privatePacketsPastRetention:overdue
 };
 const missing=[
  !links.signedReceiptsHeld&&"signed_receipt",!links.extraInputsPresent&&"extra_inputs",
  !links.labelled&&"label",overdue>0&&"source_deletion"
 ].filter(Boolean);
 return {status:missing.length?"UV022_TRACE_INCOMPLETE":"UV022_TRACE_COMPLETE",horizon:row.horizon,split:row.split,studyDay:row.studyDay,links,missing};
}

async function main(){
 const {default:pg}=await import("pg");
 const client=new pg.Client({connectionString:ownerDatabaseUrl(process.env.UV022_OWNER_DATABASE_URL),
  connectionTimeoutMillis:8000,query_timeout:60000,application_name:"uv022_record_trace"});
 await client.connect();
 try{
  await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  const {rows}=await readDataset(client);
  const n=async sql=>(await client.query(sql)).rows[0].n;
  const out=traceRecord(rows,{receipts:await n(TRACE_SQL.receipts),overdue:await n(TRACE_SQL.overdue)});
  await client.query("ROLLBACK");
  console.log(JSON.stringify(out,null,1));
 }finally{await client.end()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)
 main().catch(e=>{console.error(/^UV022_[A-Z0-9_]+$/.test(e?.message)?e.message:"UV022_TRACE_FAILED "+(e?.code??""));process.exitCode=1});
