// Stores the 24-hour packets the collector already knows how to read, enroll
// and witness. Runs inside the 6 and 90-minute record job, only for a cycle
// whose signed policy turns 24-hour records on. No provider call and no PRE
// write.
import {buildT24Packet,buildT24Shard} from "./t24-producer.mjs";
import {selectLaterCandidates,allReferences,readDayHead,readDayCoverage,readT24Registries,dbNow,safeCode} from "./later-producer.mjs";
import {readProductionPrePermitCandidates} from "./production.mjs";

const PAGE=96,DAY_MS=86400000,CONDITIONAL="CONDITIONAL_QUERY_FILTERED_SERVICE";
const INSERT="INSERT INTO phase6_private.frozen_native_packet_v39(logical_path,run_day_index,shard_index,kind,content_sha256,reviewed_code_sha,manifest_sha256,rights_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,payload_bytes,review_wire_bytes) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)";
const iso=ms=>new Date(ms).toISOString();

/** A shard's packets and its signed list, in one transaction. */
export async function insertT24Shard({publisherPool,shard,runDayIndex,shardIndex,trust,reviewedAtUtc,retentionUtc}){
 const c=await publisherPool.connect();let open=false;
 try{
  await c.query("BEGIN ISOLATION LEVEL SERIALIZABLE READ WRITE");open=true;
  await c.query("SET LOCAL statement_timeout='30000ms'");await c.query("SET LOCAL lock_timeout='3000ms'");
  const rows=[...shard.packets.map(p=>[p,"T24_PRE_PACKET",null]),[shard.registry,"T24_PRE_DAY_REGISTRY",shard.wire]];
  for(const [r,kind,wire] of rows){
   const q=await c.query(INSERT,[r.path,runDayIndex,shardIndex,kind,r.sha256,trust.reviewedCodeSha,trust.manifestSha256,
    trust.rightsSha256,shard.wireSha256,reviewedAtUtc,retentionUtc,r.bytes,wire]);
   if(q.rowCount!==1)throw Error("UV022_T24_INSERT_NOT_CONFIRMED");
  }
  await c.query("COMMIT");open=false;
 }finally{
  if(open)await c.query("ROLLBACK").catch(()=>{});
  c.release(true);
 }
}

/** Publishes every flight that can still get an honest 24-hour record and has none. */
export async function publishT24Packets({pools,trust,sourceReadTrust,facts,codeSha,builderSha256,builderFrozenAtUtc,
 laterKey,policySha256Daily,assertCommissioned,signal}){
 const report={sourceResponses:0,published:0,shards:0,unreadable:0,failedShards:0,failures:{},
  skipped:{otherHorizon:0,alreadyPublished:0,tooLateForProof:0,outsideCycle:0,protocolMismatch:0,sourceTooOld:0}};
 if(!facts.t24Records)return report;
 const count=e=>{const k=safeCode(e);report.failures[k]=(report.failures[k]??0)+1};
 const days=new Map(),groups=new Map();
 for(const ref of await allReferences({sourcePool:pools.source,sourceReadTrust,assertCommissioned,signal})){
  if(signal.aborted)break;
  report.sourceResponses++;
  try{
   let day=days.get(ref.runDayIndex);
   if(!day){
    const head=await readDayHead({readerPool:pools.reader,trust,runDayIndex:ref.runDayIndex});
    day={head,coverage:head.status==="LIVE"?await readDayCoverage({readerPool:pools.reader,head}):null};
    if(day.coverage){
     const registries=await readT24Registries({readerPool:pools.reader,trust,runDayIndex:ref.runDayIndex});
     day.taken=new Set(registries.flatMap(r=>r.entries.map(e=>e.flightInstanceId+"|T-24h")));
     day.lastShard=registries.reduce((n,r)=>Math.max(n,r.shardIndex),0);
    }
    days.set(ref.runDayIndex,day);
   }
   const sourceRoute=day.coverage?.byQuery.get(ref.queryDigestSha256);
   if(!sourceRoute)continue;
   let after=null;
   for(let page=0;page<64&&!signal.aborted;page++){
    const got=await readProductionPrePermitCandidates({pool:pools.source,sourceReadTrust,reference:ref,limit:PAGE,afterFlightInstanceId:after,assertCommissioned,signal});
    if(got.status!=="PRE_PERMIT_CANDIDATES_PRIVATE_NO_GO")break;
    const {selected,skipped}=selectLaterCandidates({offsets:{"T-24h":DAY_MS},facts,taken:day.taken,nowMs:Date.parse(got.observedAtUtc),
     candidates:got.privateCandidates.filter(c=>c.candidateIdentityTier===CONDITIONAL)});
    for(const k of Object.keys(skipped))report.skipped[k]+=skipped[k];
    if(selected.length){
     const key=ref.runDayIndex+"|"+sourceRoute.filePath;
     const group=groups.get(key)??{runDayIndex:ref.runDayIndex,sourceRoute,items:[]};
     for(const candidate of selected)group.items.push({sourceExpiresAtUtc:candidate.sourceExpiresAtUtc,
      cutoff:Date.parse(candidate.cutoffUtc),
      ...buildT24Packet({candidate,facts,codeSha,builderSha256,builderFrozenAtUtc,witnessDocumentSha256:facts.t24WitnessDocumentSha256})});
     groups.set(key,group);
    }
    if(!got.hasMore)break;
    after=got.privateNextCursor;
   }
  }catch(e){report.unreadable++;count(e)}
 }
 for(const group of groups.values()){
  for(let i=0;i<group.items.length&&!signal.aborted;i+=PAGE){
   try{
    const day=days.get(group.runDayIndex),reviewed=await dbNow(pools.publisher);
    const items=group.items.slice(i,i+PAGE);
    // The list may not outlive its sources, the signed limit or the policy.
    const expiry=Math.min(reviewed+facts.maximumPrivateRetentionHours*3600000,Date.parse(facts.validUntilUtc),
     ...items.map(x=>Date.parse(x.sourceExpiresAtUtc)));
    // A flight whose cutoff the list cannot cover is left out, not the whole list.
    const covered=items.filter(x=>x.cutoff<expiry-1000);
    if(!covered.length)continue;
    const valid=Math.min(expiry,Math.max(...covered.map(x=>x.cutoff))+60000);
    const shardIndex=day.lastShard+1;
    const shard=buildT24Shard({items:covered,facts,sourceRoute:group.sourceRoute,runDayIndex:group.runDayIndex,shardIndex,trust,
     policySha256:policySha256Daily,reviewedAtUtc:iso(reviewed),validUntilUtc:iso(valid),retentionNotAfterUtc:iso(expiry),
     sourceExpiresAtUtc:iso(expiry),reviewerKeyPem:laterKey.export({type:"pkcs8",format:"pem"})});
    await insertT24Shard({publisherPool:pools.publisher,shard,runDayIndex:group.runDayIndex,shardIndex,trust,
     reviewedAtUtc:iso(reviewed),retentionUtc:iso(expiry)});
    day.lastShard=shardIndex;report.shards++;report.published+=shard.packets.length;
   }catch(e){report.failedShards++;count(e)}
  }
 }
 return report;
}

export const t24RecordsOk=r=>!r.failedShards&&!r.unreadable;
