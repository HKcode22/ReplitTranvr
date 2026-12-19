import {createProductionRetentionTick} from "../server/collection/production.mjs";
// Exercise the real primary proof producer with a disarmed, in-memory reader.
export async function verifiedPrimaryIdle(){
 const reader={connect:async()=>({release:()=>{},query:async sql=>{
  if(sql.startsWith("BEGIN")||sql.startsWith("SET LOCAL")||sql==="ROLLBACK")return {rowCount:1,rows:[{}]};
  if(sql.startsWith("SELECT current_database"))return {rowCount:1,rows:[{
   db:"neondb",role:"phase5_retention_reader_prod20261114",login:"phase5_retention_reader_prod20261114",
   ver:160000,ro:"on",rolsuper:false,rolcreaterole:false,rolbypassrls:false,rolcreatedb:false
  }]};
  if(sql.includes("status_v39"))return {rowCount:1,rows:[{v:{
   schema:"v39.phase5.primary-fids-expiry-status.v1",observedAtUtc:"2026-12-15T02:00:00.000Z",
   providerCalls:0,databaseWrites:0,phase6PaidGo:false,eligibleOriginals:0,hardDueOriginals:0,
   liveOriginals:0,unboundLiveOriginals:0,completeRetentionDeploymentVerified:false,
   backupOrPitrVerified:false,markedExpiredPayloadPresent:0,unlinkedUnexpiredPopulation:0,
   unexpiredPopulationWithoutLiveOriginal:0,deletionStopUnresolved:false
  }}]};
  throw Error("unexpected fixture query");
 }})};
 const writer={connect:async()=>{throw Error("idle fixture must not delete")}};
 return createProductionRetentionTick({lane:"primary",writer,reader,limit:32,maxBatches:8,assertCommissioned:async()=>true})();
}
