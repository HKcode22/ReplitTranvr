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
  if(!permit||typeof permit!=="object"||!sha.test(permit.manifestSha256??"")||
     !uuid.test(permit.expectedSourcePopulationQueryId??"")||
     !sha.test(permit.expectedSourceResponseSha256??""))reject();
  // Same physical SOURCE identity with different original hashes is
  // unsafe, not permission to run the two apparent sources in parallel.
  const key=permit.manifestSha256+"|"+permit.expectedSourcePopulationQueryId.toLowerCase();
  const prev=bySource.get(key);
  if(prev!==undefined&&prev!==permit.expectedSourceResponseSha256)reject();
  bySource.set(key,permit.expectedSourceResponseSha256);
 }
 return [...bySource.keys()].sort();
}
export function createOriginalWaveCoordinator(){
 const tails=new Map();
 return Object.freeze({
  async withSourceOriginals(permits,work){
   // Reject unsigned/invalid identity before queuing or invoking any
   // irreversible Stage14 worker. The owner verifies every source permit.
   const keys=keysOf(permits);
   if(typeof work!=="function")reject();
   const pending=keys.map(k=>tails.get(k)).filter(Boolean);
   let settle;
   const own=new Promise(resolve=>{settle=resolve});
   for(const key of keys)tails.set(key,own);
   try{
    await Promise.all(pending);
    return await work();
   }finally{
    for(const key of keys)if(tails.get(key)===own)tails.delete(key);
    settle();
   }
  }
 });
}
