// Bounded signed scientific review handoff; existing protected actor
// is responsible for source proof, review signatures, and immutable publisher.
// No new authority, paid GET, scheduler, queue or storage contract.
import {canonicalResearchBytes,researchDigest} from "./packet.mjs";
import {DETACHED_PRE_WALK} from "./detached-pre-walk.mjs";
const need=(v,c)=>{if(!v)throw Error("UV022_SIGNED_REVIEW_"+c)};
const count=(x,limit)=>Number.isSafeInteger(x)&&x>=0&&x<=limit;
// Signed issuer and publisher callbacks cross independent role/transaction
// boundaries. Read each receipt exactly once through OWN data descriptors;
// a getter or mutated return object cannot change the status after an await.
const plain=x=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&
 [Object.prototype,null].includes(Object.getPrototypeOf(x));
function ownFields(raw,limit=32){
 try{
  if(!plain(raw))return null;
  const descriptors=Object.getOwnPropertyDescriptors(raw),keys=Reflect.ownKeys(descriptors);
  if(keys.length>limit||keys.some(k=>typeof k!=="string"||
   ["__proto__","prototype","constructor"].includes(k)||
   !Object.hasOwn(descriptors[k],"value")||
   (k!=="privateWires"&&descriptors[k].enumerable!==true)))return null;
  return descriptors;
 }catch{return null}
}
function snapshotSignedIssuer(raw){
 const fields=ownFields(raw);
 if(!fields)return null;
 const receipt=Object.fromEntries(Object.entries(fields)
  .filter(([name])=>name!=="privateWires").map(([name,d])=>[name,d.value]));
 const privateField=fields.privateWires;
 if(privateField?.enumerable===false){
  try{
   const a=privateField.value;
   if(Array.isArray(a)&&a.length<=96){
    const ds=Object.getOwnPropertyDescriptors(a),ks=Reflect.ownKeys(ds);
    if(ks.length===a.length+1&&ks.every(k=>k==="length"||
     typeof k==="string"&&/^(0|[1-9][0-9]*)$/.test(k)&&
     Number(k)<a.length&&ds[k].enumerable===true&&Object.hasOwn(ds[k],"value"))){
     Object.defineProperty(receipt,"privateWires",{
      value:Object.freeze(Array.from({length:a.length},(_,i)=>ds[String(i)].value)),
      enumerable:false
     });
    }
   }
  }catch{/* Invalid private handoff is not an empty issuer page. */}
 }
 return Object.freeze(receipt);
}
export function snapshotPublisherAck(raw){
 const d=ownFields(raw);
 if(!d||typeof d.status?.value!=="string"||
  !/^[A-Z][A-Z0-9_]{0,95}$/.test(d.status.value)||
  !["verified","insertAttempted","commitAcknowledged"].every(k=>
   typeof d[k]?.value==="boolean"))return null;
 return Object.freeze({status:d.status.value,verified:d.verified.value,
  insertAttempted:d.insertAttempted.value,
  commitAcknowledged:d.commitAcknowledged.value});
}
// The handoff carries only already signed, bounded JSON objects. Clone and
// freeze the actual evidence BEFORE first publication, so a peer cannot
// retarget an independent later publication or turn a duplicate into a
// false mismatch while the first async INSERT/COMMIT is executing.
function snapshotPrivateWire(candidate){
 try{
  const value=JSON.parse(canonicalResearchBytes(candidate));
  const freeze=x=>{
   if(x&&typeof x==="object"){for(const v of Object.values(x))freeze(v);Object.freeze(x)}
   return x;
  };
  return freeze(value);
 }catch{return null}
}
// Share one descriptor-only status sanitizer between issuer handoff and
// bounded reporting. No accessor evaluation, arbitrary field names or raw
// reviewed wires may escape into a supervisor receipt.
export function sanitizeReviewStageCounts(x,max=Number.MAX_SAFE_INTEGER){
 try{
  if(!Number.isSafeInteger(max)||max<0||!x||typeof x!=="object"||Array.isArray(x)||
   ![Object.prototype,null].includes(Object.getPrototypeOf(x)))return undefined;
  const fields=Object.getOwnPropertyDescriptors(x),entries=[];
  for(const [name,d] of Object.entries(fields)){
   if(!/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(name)||!d.enumerable||
    !Object.hasOwn(d,"value")||!Number.isSafeInteger(d.value)||d.value<0)continue;
   entries.push([name,d.value]);
   if(entries.length===16)break;
  }
  if(entries.reduce((sum,[,count])=>sum+count,0)>max)return undefined;
  return entries.length?Object.freeze(Object.fromEntries(entries)):undefined;
 }catch{return undefined}
}
// Recognized issuer holds contain useful bounded selection evidence, but never authorize publication.
const heldIssuerStatuses=Object.freeze({
 PRE_ATTESTATION:new Set(["DETACHED_PRE_ATTESTATION_HOLD","DETACHED_PRE_ATTESTATION_COMMISSIONING_UNAVAILABLE","DETACHED_PRE_ATTESTATION_SELECTION_UNAVAILABLE"]),
 POST_REVIEW:new Set(["DETACHED_POST_SWEEP_HOLD","DETACHED_POST_SWEEP_SELECTION_UNAVAILABLE"])
});
const specs=Object.freeze({
 PRE_ATTESTATION:{issuer:"DETACHED_PRE_ATTESTATION_BATCH_NO_GO",publisher:"DETACHED_PRE_ATTESTATION",complete:"PRE_ATTESTATION_PUBLISHED_VERIFIED"},
 POST_REVIEW:{issuer:"DETACHED_POST_SETTLEMENT_REVIEW_BATCH_NO_GO",publisher:"DETACHED_SETTLEMENT_REVIEW",complete:"POST_REVIEW_PUBLISHED_VERIFIED"}
});
// S200: examineLimit bounds the counts (selected, alreadyVerified, unverified,
// notDue) and limit bounds the signed wires. The two are separate because a
// PRE batch may examine up to the reviewed walk bound while issuing at most 96.
// Omitting examineLimit keeps the single bound, so POST review is unchanged.
export function createProtectedSignedReviewTick({kind,issue,publish,limit,examineLimit,signal}){
 need(Object.hasOwn(specs,kind)&&typeof issue==="function"&&typeof publish==="function"&&Number.isSafeInteger(limit)&&limit>=1&&limit<=96&&typeof signal?.aborted==="boolean"&&
  (examineLimit===undefined||(kind==="PRE_ATTESTATION"&&Number.isSafeInteger(examineLimit)&&examineLimit>=limit&&examineLimit<=DETACHED_PRE_WALK.examineLimit)),"CONFIG");
 const examine=examineLimit??limit;
 const spec=specs[kind];let running=false;
 return async()=>{
  need(!running,"OVERLAP");running=true;
  const out={selected:0,issued:0,published:0,duplicate:0,insertAttempts:0,verifiedInserts:0,unverified:0,rejected:0,alreadyVerified:0,notDue:0,unresolvedSelections:0,unstartedPublications:0,providerCalls:0,scientificPreVerified:false,physicalGateOutVerified:false};
  let unverifiedStages;
  const finish=status=>Object.freeze({status,...out,...(unverifiedStages?{unverifiedStages}:{})});
  try{
   if(signal.aborted)return finish("SIGNED_REVIEW_STOPPED");
   let issued;
   try{issued=snapshotSignedIssuer(await issue())}catch{return finish("SIGNED_REVIEW_ISSUER_UNAVAILABLE")}
   if(!issued||!(issued.status===spec.issuer||heldIssuerStatuses[kind].has(issued.status))||!count(issued.selected,examine)||!count(issued.issued,limit)||issued.issued>issued.selected||
    !count(issued.unverified,examine)||issued.issued+issued.unverified>issued.selected||issued.providerCalls!==0||issued.databaseWrites!==0)
    return finish("SIGNED_REVIEW_ISSUER_UNVERIFIED");
   // S201: a PRE batch states whether every eligible shard was read. A held shard
   // cannot coexist with complete coverage, and the field is never assumed.
   if(kind==="PRE_ATTESTATION"&&(typeof issued.coverageComplete!=="boolean"||!count(issued.heldShards,DETACHED_PRE_WALK.pageLimit)||(issued.heldShards>0&&issued.coverageComplete)))
    return finish("SIGNED_REVIEW_ISSUER_UNVERIFIED");
   const already=issued.alreadyVerified??0,notDue=issued.notDue??0;
   if(!count(already,examine)||!count(notDue,examine)||issued.issued+issued.unverified+already+notDue>issued.selected)
    return finish("SIGNED_REVIEW_ISSUER_UNVERIFIED");
   out.selected=issued.selected;out.issued=issued.issued;out.unverified=issued.unverified;out.alreadyVerified=already;out.notDue=notDue;
   out.unresolvedSelections=out.selected-out.issued-out.unverified-out.alreadyVerified-out.notDue;
   out.unstartedPublications=out.issued;
   unverifiedStages=sanitizeReviewStageCounts(issued.unverifiedStages,issued.unverified);
   if(signal.aborted)return finish("SIGNED_REVIEW_STOPPED");
   if(issued.status!==spec.issuer)return finish("SIGNED_REVIEW_ISSUER_UNVERIFIED");
   const wires=issued.privateWires;
   if(!Array.isArray(wires)||wires.length!==issued.issued)return finish("SIGNED_REVIEW_PRIVATE_WIRES_UNVERIFIED_NO_REPLAY");
   // NO_DUE_WORK needs complete coverage. Incomplete coverage with nothing issued is partial.
   if(!issued.issued)return finish(out.unverified===0&&out.selected===out.alreadyVerified+out.notDue&&issued.coverageComplete!==false?"NO_DUE_WORK":"SIGNED_REVIEW_ISSUER_PARTIAL");
   const entries=new Map(),conflicts=new Set();
   for(const rawItem of wires){
    const item=snapshotPrivateWire(rawItem);
    if(!item||typeof item!=="object"||Array.isArray(item)||!item.reference||typeof item.reference!=="object"||
     !item.wire||typeof item.wire!=="object"||(kind==="PRE_ATTESTATION"&&(!item.member||typeof item.member!=="object"))){
     out.rejected++;continue;
    }
    let key;try{key=researchDigest(item.reference)}catch{out.rejected++;continue}
    if(conflicts.has(key)){out.rejected++;continue}
    const prior=entries.get(key);
    if(prior){
     // An identical signed artifact is one publication, not two independent
     // writes. Different wire or member evidence for the same review path
     // remains a hard conflict; never choose the first matching signer.
     let exact=false;
     try{exact=researchDigest(prior.item.wire)===researchDigest(item.wire)&&
      (kind!=="PRE_ATTESTATION"||researchDigest(prior.item.member)===researchDigest(item.member));}
     catch{/* Noncanonical proof is not evidence of equality. */}
     if(exact){prior.copies++;continue}
     entries.delete(key);conflicts.add(key);out.rejected+=prior.copies+1;continue;
    }
    entries.set(key,{item,copies:1});
   }
   // Rejected/conflicting signed entries are accounted for separately.
   out.unstartedPublications-=out.rejected;
   // No second writer call after unknown INSERT/COMMIT; the existing
   // publisher and later reconciliation are authoritative.
   for(const {item,copies} of entries.values()){
    if(signal.aborted)break;
    // Once the callback starts, this is attempted work even if its ACK is
    // lost. Do not classify it as an unstarted publication or replay it.
    out.unstartedPublications-=copies;
    let r;try{r=snapshotPublisherAck(await publish(item))}
    catch{out.unverified+=copies;continue}
    if(r?.insertAttempted===true)out.insertAttempts++;
    // A readback-verified publisher has exactly three lawful outcomes:
    // acknowledged COMMIT, an already-stored exact path, or a recovered
    // uncertain COMMIT. Never turn a contradictory write/ACK into success.
    const committed=r?.status===spec.publisher+"_COMMITTED_VERIFIED"&&
      r.insertAttempted===true&&r.commitAcknowledged===true;
    const existing=r?.status===spec.publisher+"_ALREADY_VERIFIED"&&
      r.insertAttempted===false&&r.commitAcknowledged===false;
    const reconciled=r?.status===spec.publisher+"_RECONCILED_VERIFIED"&&
      r.insertAttempted===true&&r.commitAcknowledged===false;
    if(r?.verified===true&&(committed||existing||reconciled)){
     out.published++;out.duplicate+=copies-1;
     if(committed||reconciled)out.verifiedInserts++;
    }else out.unverified+=copies;
   }
   // Cancellation during a publisher call can race an irreversible INSERT
   // or COMMIT. Preserve every observed ACK and unknown write, and do not
   // mislabel a partial committed batch as a clean stopped lane. Cancellation
   // before any publication attempt is still a normal scoped stop.
   if(signal.aborted)return finish(out.published||out.unverified||out.rejected||out.insertAttempts?
    "SIGNED_REVIEW_PARTIAL_NO_REPLAY":"SIGNED_REVIEW_STOPPED");
   return finish(out.published+out.duplicate===out.issued&&out.unverified===0&&out.rejected===0&&out.selected===out.issued+out.alreadyVerified+out.notDue&&(issued.heldShards??0)===0?
    spec.complete:"SIGNED_REVIEW_PARTIAL_NO_REPLAY");
  }finally{running=false}
 };
}

// Existing protected archive publisher: one mutation and one independent
// exact readback, even when the original COMMIT acknowledgement was lost.
// The caller retains the signed-format verifier and restricted transaction;
// no replacement signature, provider request, or second INSERT is allowed.
export async function completeProtectedSignedArchivePublication({expected,write,readback,unknownCommitMessage,readbackDriftMessage}){
 need(typeof write==="function"&&typeof readback==="function"&&typeof unknownCommitMessage==="string"&&unknownCommitMessage.length>0&&typeof readbackDriftMessage==="string"&&readbackDriftMessage.length>0,"ARCHIVE_PUBLICATION_SCOPE");
 const identity=canonicalResearchBytes(expected);
 let unknown=null;
 try{await write()}catch(e){
  if(e?.message!==unknownCommitMessage)throw e;
  unknown=e;
 }
 try{
  const actual=await readback();
  if(canonicalResearchBytes(actual)!==identity)throw Error(readbackDriftMessage);
 }catch(e){throw unknown??e}
 return Object.freeze({commitAcknowledged:unknown===null,independentlyReadBack:true});
}
