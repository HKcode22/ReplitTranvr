import {createHash} from "node:crypto";
/** C+D bounded PRE overlap control for an existing four-shard GitHub process.
 * FIDS source identity comes exclusively from authenticated signed PRE
 * permits. No DB read, queue, extra worker, paid GET or retry.
 * Cross-GitHub coordination is NOT provided by this in-process primitive.
 */
const sha=/^[0-9a-f]{64}$/;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const reject=()=>{throw Error("UV022_ORIGINAL_WAVE_UNAUTHENTICATED_SOURCE")};
function keysOf(permits){
 if(!Array.isArray(permits)||permits.length<1||permits.length>96)reject();
 const bySource=new Map();
 for(const permit of permits){
  if(!permit||typeof permit!=="object")reject();
  const own=Object.getOwnPropertyDescriptors(permit);
  const field=name=>own[name]?.enumerable&&Object.hasOwn(own[name],"value")?own[name].value:undefined;
  const manifest=field("manifestSha256"),source=field("expectedSourcePopulationQueryId"),response=field("expectedSourceResponseSha256");
  if(typeof manifest!=="string"||!sha.test(manifest)||typeof source!=="string"||!uuid.test(source)||
     typeof response!=="string"||!sha.test(response))reject();
  // Same physical SOURCE identity with different original hashes is
  // unsafe, not permission to run the two apparent sources in parallel.
  const key=manifest+"|"+source.toLowerCase();
  const prev=bySource.get(key);
  if(prev!==undefined&&prev!==response)reject();
  bySource.set(key,response);
 }
 return [...bySource.entries()].sort(([a],[b])=>a.localeCompare(b));
}
export function createOriginalWaveCoordinator(){
 const tails=new Map(),pinned=new Map();
 return Object.freeze({
  async withSourceOriginals(permits,work){
   // Reject unsigned/invalid identity before queuing or invoking any
   // irreversible Stage14 worker. The owner verifies every source permit.
   const entries=keysOf(permits);
   if(typeof work!=="function")reject();
   // Every independently signed shard in this native process must name
   // the same immutable source hash for a single population GUID. A
   // divergent SHA cannot enter the V0087 claim/WRITE_STARTED boundary.
   // The existing four bounded shards have at most 384 signed permits.
   const newIds=entries.filter(([key])=>!pinned.has(key));
   if(pinned.size+newIds.length>384||
      entries.some(([key,hash])=>pinned.has(key)&&pinned.get(key)!==hash))reject();
   for(const [key,hash] of entries)pinned.set(key,hash);
   const keys=entries.map(([key])=>key);
   // Acquire in canonical order. Never reserve other independent source
   // identities while still awaiting an earlier busy source: doing so
   // would needlessly block a separate eligible shard whose original
   // is actually free. Canonical order rules out lock cycles.
   const owned=[];
   try{
    for(const key of keys){
     const previous=tails.get(key);
     let settle;
     const own=new Promise(resolve=>{settle=resolve});
     tails.set(key,own);
     owned.push({key,own,settle});
     if(previous)await previous;
    }
    // The original source is reviewed BEFORE the asynchronous wait.
    // Never allow a caller-mutated permit to silently retarget the actual
    // Stage14 write once an unrelated prior same-source owner releases.
    const current=keysOf(permits);
    if(current.length!==entries.length||current.some(([key,hash],i)=>
       key!==entries[i][0]||hash!==entries[i][1]))reject();
    return await work();
   }finally{
    for(const {key,own,settle} of owned.reverse()){
     if(tails.get(key)===own)tails.delete(key);
     settle();
    }
   }
  }
 });
}

/** Stable, bounded interleaving of ALREADY authenticated T24 packets.
 * The four native workers may otherwise all wait behind one source while
 * a disjoint source has an eligible original. No new due work is created.
 */
export function spreadSignedOriginalPackets(packets,permitFor,cutoffFor){
 if(!Array.isArray(packets)||packets.length<1||packets.length>384||
    typeof permitFor!=="function"||typeof cutoffFor!=="function")reject();
 // Native T24 registry already sorts by earliest immutable cutoff.
 // Source interleaving must NEVER advance later-cutoff signed packets.
 const buckets=new Map(),pinned=new Map();let prior=-Infinity;
 for(const packet of packets){
  const cutoff=cutoffFor(packet);
  if(!Number.isSafeInteger(cutoff)||cutoff<0||cutoff<prior)reject();
  prior=cutoff;
  const [[key,hash]]=keysOf([permitFor(packet)]);
  if(pinned.has(key)&&pinned.get(key)!==hash)reject();
  pinned.set(key,hash);
  let bySource=buckets.get(cutoff);
  if(!bySource){bySource=new Map();buckets.set(cutoff,bySource);}
  const peers=bySource.get(key);
  if(peers)peers.push(packet);
  else bySource.set(key,[packet]);
 }
 const out=[];
 for(const bySource of buckets.values()){
  const groups=[...bySource.values()],total=groups.reduce((n,x)=>n+x.length,0);
  let emitted=0;
  while(emitted<total)
   for(const g of groups)if(g.length){out.push(g.shift());emitted++;}
 }
 return out;
}

/** Optional existing-PG16 cross-process source fence.
 * One protected restricted role session holds a standard PG advisory lock
 * while the callback runs on the caller's existing PRE path. Some callers
 * acquire the lock before a queue claim; others already hold an exact lease.
 * A busy result guarantees only that this callback did not run and no PRE
 * write was attempted here. The caller reports its own claim state.
 * It creates no SQL schema, role, scheduler, provider call or task, and
 * cannot make a live GO/admission decision. The caller must be a separately
 * reviewed native source/PRE owner.
 */
const fenceKey=key=>{
 const bytes=createHash("sha256").update("TRAVNR_CD_SOURCE_PRE_V39\\0"+key,"utf8").digest();
 return [bytes.readInt32BE(0),bytes.readInt32BE(4)];
};
export async function withPgOriginalSourceFence({connect,permits,stop},work){
 const keys=keysOf(permits);
 if(keys.length>96||typeof connect!=="function"||typeof work!=="function"||
    typeof stop!=="function")reject();
 if(stop())return Object.freeze({status:"STOPPED_BEFORE_SOURCE_FENCE",writeAttempted:false});
 const session=await connect(),held=[];
 if(typeof session?.query!=="function"||typeof session?.release!=="function"){
  try{session?.release?.(true)}catch{}
  reject();
 }
 try{
  for(const [key] of keys){
   if(stop())return Object.freeze({status:"STOPPED_BEFORE_SOURCE_FENCE",writeAttempted:false});
   const [a,b]=fenceKey(key);
   const q=await session.query("SELECT pg_try_advisory_lock($1::integer,$2::integer) AS acquired",[a,b]);
   if(q?.rowCount!==1||q.rows?.length!==1||typeof q.rows[0]?.acquired!=="boolean")reject();
   if(!q.rows[0].acquired)return Object.freeze({status:"BUSY_BEFORE_CALLBACK_NO_WRITE",writeAttempted:false});
   held.push([a,b]);
  }
  const still=keysOf(permits);
  if(still.length!==keys.length||still.some(([key,hash],i)=>
     key!==keys[i][0]||hash!==keys[i][1]))reject();
  if(stop())return Object.freeze({status:"STOPPED_BEFORE_SOURCE_FENCE",writeAttempted:false});
  return Object.freeze({status:"SOURCE_FENCE_VERIFIED_CALLBACK_FINISHED",value:await work()});
 }finally{
  // The native Stage28 adapter forcibly destroys checked-out sessions on
  // release, even when COMMIT/readback is uncertain. Do not reuse a session
  // that may still retain a backend advisory lock. Never retry work.
  for(const [a,b] of held.reverse()){
   try{await session.query("SELECT pg_advisory_unlock($1::integer,$2::integer)",[a,b])}catch{/* forced session destruction releases locks */}
  }
  session.release(true);
 }
}
