// Real separate Node OS process sharing only the existing disposable PG16.
// IPC controls this CI fixture only; NEVER a runtime worker or provider.
import pg from "pg";
import {withPgOriginalSourceFence} from "../server/collection/original-lanes.mjs";
const URL="postgresql://phase5_fids_pre_writer_cd_ciuser01:ci-only@localhost:5432/neondb?sslmode=disable";
if(process.env.UV022_SOURCE_FENCE_PG16_FIXTURE!=="1"||
 process.env.P5_CD_CI_WRITER_URL!==URL||
 process.env.GITHUB_ACTIONS!=="true"||process.env.V39_PHASE6_PROCESS_ARMED!=="0"||
 process.env.ADB_AUTO_COLLECT!=="0"||process.env.AERODATABOX_API_KEY||
 process.env.RAPIDAPI_KEY||process.env.AERODATABOX_WEBHOOK_SECRET||
 typeof process.send!=="function")throw Error("CI_SOURCE_FENCE_CHILD_REQUIRES_DISARMED_PG16");
const mode=process.argv[2];
if(!["HOLD","BUSY","OTHER"].includes(mode))throw Error("CI_SOURCE_FENCE_CHILD_UNKNOWN_MODE");
const pool=new pg.Pool({connectionString:URL,max:1,connectionTimeoutMillis:4000});
const n=mode==="OTHER"?2:1;
const permit={manifestSha256:"a".repeat(64),
 expectedSourcePopulationQueryId:"c23e4567-e89b-42d3-a456-"+String(n).padStart(12,"0"),
 expectedSourceResponseSha256:"b".repeat(64)};
let release=null;
process.on("message",m=>{if(m?.type==="RELEASE"&&release)release()});
process.on("disconnect",()=>release?.());
// A parent may terminate a failed fixture while an IPC message is pending.
// Observe send errors instead of allowing an unhandled EPIPE to escape.
const send=message=>new Promise(resolve=>{
 if(!process.connected){resolve(false);return;}
 try{process.send(message,error=>resolve(!error))}catch{resolve(false)}
});
try{
 const result=await withPgOriginalSourceFence({
  connect:()=>pool.connect(),permits:[permit],stop:()=>false
 },async()=>{
  if(mode==="BUSY")throw Error("CI_SAME_SOURCE_WAS_WRITTEN_WHILE_LOCKED");
  if(mode==="HOLD"){
   const gate=new Promise(resolve=>{release=resolve});
   if(!await send({type:"ENTERED"}))release();
   await gate;
  }
  return mode;
 });
 if(result.status==="BUSY_BEFORE_CALLBACK_NO_WRITE")
  await send({type:"BUSY",attempted:result.writeAttempted});
 else await send({type:"FINISHED",status:result.status,value:result.value});
}catch(e){
 await send({type:"ERROR",code:e?.message==="CI_SAME_SOURCE_WAS_WRITTEN_WHILE_LOCKED"?"DUPLICATE_SOURCE":"UNEXPECTED_CHILD_EXCEPTION"});
 process.exitCode=2;
}finally{
 release?.();
 await pool.end();
 if(process.connected)process.disconnect();
}
