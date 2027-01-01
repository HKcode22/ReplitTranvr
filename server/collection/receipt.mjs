// Fixed, non-sensitive roster reconciliation labels. Numeric counts in hosted
// logs can be masked by the existing protected 0/1 values; preserve the actual
// reader outcome without printing packet identities, raw errors or secrets.
const rosterReadCodes=Object.freeze({
 SIGNED_DAY_NOT_PUBLISHED:"DAY_INDEX_NOT_PUBLISHED",
 CLAIMED_SIGNED_DAY_INDEX_UNAVAILABLE_NO_REPLAY:"CLAIMED_DAY_INDEX_UNAVAILABLE_NO_REPLAY",
 SIGNED_DAY_INDEX_EXPIRED_NO_REPLAY:"DAY_INDEX_EXPIRED_NO_REPLAY",
 SIGNED_DAY_REVIEW_EXPIRED_NO_REPLAY:"DAY_REVIEW_EXPIRED_NO_REPLAY",
 LATER_DAY_READ_UNAVAILABLE:"ROSTER_READ_UNAVAILABLE"
});
const rosterCounterCodes=Object.freeze({rejected:"REJECTED_MEMBERS",heldShards:"HELD_SHARDS",conflictingMembers:"CONFLICTING_MEMBERS",unavailableDays:"UNAVAILABLE_DAY"});
const rosterCodeSet=new Set([...Object.values(rosterReadCodes),...Object.values(rosterCounterCodes),"HELD_DOMAIN","SHARD_CODES_TRUNCATED"]);
// SHARD_<code> says why a signed shard was held; the codes are fixed strings
// from the signed reader, never error text or record values.
const shardCode=/^SHARD_[A-Z0-9_]{1,40}$/;
export function validatedRosterReconciliationCodes(value){
 if(typeof value!=="string"||value.length>384||!value)return undefined;
 const codes=value.split("|");
 return codes.every(c=>rosterCodeSet.has(c)||shardCode.test(c))&&new Set(codes).size===codes.length&&codes.join("|")===[...codes].sort().join("|")?value:undefined;
}
export function mergeRosterReconciliationCodes(prior,selection){
 const codes=new Set((validatedRosterReconciliationCodes(prior)||"").split("|").filter(Boolean));
 for(const c of (validatedRosterReconciliationCodes(selection?.rosterReconciliationCodes)||"").split("|").filter(Boolean))codes.add(c);
 const status=Object.hasOwn(rosterReadCodes,selection?.status)?rosterReadCodes[selection.status]:null;
 if(status)codes.add(status);
 for(const [k,c] of Object.entries(rosterCounterCodes))if(Number.isSafeInteger(selection?.[k])&&selection[k]>0)codes.add(c);
 if(Array.isArray(selection?.heldDomains)&&selection.heldDomains.length)codes.add("HELD_DOMAIN");
 if(Array.isArray(selection?.heldShardCodes))for(const c of selection.heldShardCodes.slice(0,8))if(shardCode.test("SHARD_"+c))codes.add("SHARD_"+c);
 return boundRosterCodes(codes);
}
// The public receipt accepts at most 384 characters. Retain all fixed status
// and counter labels first; include an explicit marker if shard detail is lost.
function boundRosterCodes(codes){
 const sorted=[...codes].sort();
 if(sorted.join("|").length<=384)return sorted.join("|");
 const kept=sorted.filter(c=>rosterCodeSet.has(c));
 if(!kept.includes("SHARD_CODES_TRUNCATED"))kept.push("SHARD_CODES_TRUNCATED");
 for(const c of sorted.filter(c=>!rosterCodeSet.has(c)))if([...kept,c].join("|").length<=384)kept.push(c);
 return kept.sort().join("|");
}

// Copy the actual typed-array bytes without invoking a caller-owned
// Buffer.valueOf(), iterator or decoding method. Check the intrinsic byte
// length before allocating, and authenticate only the returned private copy.
const typedArrayByteLength=Object.getOwnPropertyDescriptor(
 Object.getPrototypeOf(Uint8Array.prototype),"byteLength").get;
export function copyBoundedSourceBytes(value,maxBytes){
 try{
  if(!Buffer.isBuffer(value)||!Number.isSafeInteger(maxBytes)||maxBytes<1)return null;
  const length=typedArrayByteLength.call(value);
  if(length<1||length>maxBytes)return null;
  return Buffer.from(new Uint8Array(value));
 }catch{return null}
}

// Shared post-mutation receipt projection: do not evaluate getters/Proxy.
// Malformed CRITICAL evidence, including outcomes, is a scoped no-replay
// hold, not silently dropped from an otherwise completed receipt.
// Only unverifiedStages is optional reviewer telemetry.
// A hidden diagnostic may be harmless, but hidden critical SOURCE/PRE/POST
// or retention evidence cannot make an unresolved mutation look completed.
const criticalWorkerEvidence=new Set([
 "status","lane","receiptId","hardOverdueBefore","outcomes","non200HttpStatusCounts","recoveredNon200HttpStatusCounts",
 "dueCount","hardOverdue","foreignHardOverdue","initialHardOverdue",
 "deadlineEvidenceHold","predeadlineUnproven","deletionStopUnresolved",
 "executionAdmissionHold","unacknowledgedOutcomes","unverified","rejected",
 "invalid","memberHeld","conflictingMembers","conflicts","unavailableDays",
 "heldShards","invalidPacing","verifiedWithoutQueueAck","pendingExactReadback",
 "pendingReadback","unstartedClaims","unresolvedSelections","unstartedPublications",
 "rosterRejected","rosterHeldShards","rosterConflictingMembers",
 "rosterHeldDomains","rosterUnavailableDays","providerCalls","databaseWrites",
 "prearmVerified","originalVerified","providerResponseObserved",
 "outcomeAcknowledged","httpStatus",
 "selected","processed","verified","removed","issued","published","insertAttempts"
]);
const criticalWorkerCounters=new Set(["dueCount","hardOverdue","foreignHardOverdue","unacknowledgedOutcomes","unverified","rejected","invalid","memberHeld","conflictingMembers","conflicts","unavailableDays","heldShards","invalidPacing","verifiedWithoutQueueAck","pendingExactReadback","pendingReadback","unstartedClaims","unresolvedSelections","unstartedPublications","rosterRejected","rosterHeldShards","rosterConflictingMembers","rosterHeldDomains","rosterUnavailableDays",
 // Primary SOURCE/PRE/POST/review/retention activity counters are scientific
 // custody evidence, not arbitrary optional telemetry. Invalid numbers must
 // never accompany a nominal COMPLETE/NO_DUE receipt into the owner report.
 "selected","processed","removed","issued","published","insertAttempts","batches","providerCalls","databaseWrites"]);
const criticalWorkerSuccessFlags=new Set(["prearmVerified","originalVerified","providerResponseObserved","outcomeAcknowledged"]);
const criticalWorkerFlags=new Set(["deadlineEvidenceHold","predeadlineUnproven","deletionStopUnresolved","executionAdmissionHold"]);
export function snapshotWorkerReceipt(value){
 const blank=()=>Object.create(null),invalid=()=>Object.freeze(Object.assign(blank(),{
  status:"LANE_RESULT_INVALID_NO_REPLAY"}));
 const out=blank();
 try{
  if(!value||typeof value!=="object"||Array.isArray(value)||
   ![Object.prototype,null].includes(Object.getPrototypeOf(value)))return invalid();
  const ds=Object.getOwnPropertyDescriptors(value),keys=Reflect.ownKeys(ds);
  if(keys.length>128||keys.some(k=>typeof k!=="string"))return invalid();
  for(const key of keys){
   const d=ds[key];
   if(!d?.enumerable){if(criticalWorkerEvidence.has(key))return invalid();continue;}
   if(["__proto__","constructor","prototype"].includes(key))return invalid();
   if(!Object.hasOwn(d,"value")){
    if(key!=="unverifiedStages")return invalid();
    continue;
   }
   // null is the genuine sentinel for no observed deletion attempt.
   if(key==="initialHardOverdue"&&d.value!==null&&
    (!Number.isSafeInteger(d.value)||d.value<0))return invalid();
   if(criticalWorkerCounters.has(key)&&(!Number.isSafeInteger(d.value)||d.value<0))return invalid();
   if(criticalWorkerFlags.has(key)&&typeof d.value!=="boolean")return invalid();
   // A selected/processed/verified discrepancy can masquerade as green if
   // an untrusted adapter returns a string, negative number or NaN. Per-peer
   // verified is boolean; aggregate verified is a nonnegative integer.
   if(key==="verified"&&typeof d.value!=="boolean"&&
      (!Number.isSafeInteger(d.value)||d.value<0))return invalid();
   if(criticalWorkerSuccessFlags.has(key)&&typeof d.value!=="boolean")return invalid();
   if(["outcomes","unverifiedStages","non200HttpStatusCounts","recoveredNon200HttpStatusCounts"].includes(key)){
    const optional=key==="unverifiedStages",source=d.value;
    try{
     if(!source||typeof source!=="object"||Array.isArray(source)||
      ![Object.prototype,null].includes(Object.getPrototypeOf(source))){
      if(!optional)return invalid();continue;
     }
     const members=Object.getOwnPropertyDescriptors(source),names=Reflect.ownKeys(members);
     if(names.length>(optional?32:64)||names.some(n=>typeof n!=="string")){
      if(!optional)return invalid();continue;
     }
     let bad=false;const copied=blank();
     for(const name of names){
      const v=members[name];
      if(!v?.enumerable){if(!optional)bad=true;continue;}
      if(!Object.hasOwn(v,"value")||
       ["__proto__","constructor","prototype"].includes(name)){
       if(!optional)bad=true;
       continue;
      }
      if(!optional&&(!Number.isSafeInteger(v.value)||v.value<0||
       (key==="outcomes"?!/^[A-Z][A-Z0-9_]{0,95}$/.test(name):
        !/^[1-5][0-9]{2}$/.test(name)||name==="200"))){
       bad=true;continue;
      }
      copied[name]=v.value;
     }
     if(bad){if(!optional)return invalid();continue;}
     out[key]=Object.freeze(copied);
    }catch{if(!optional)return invalid()}
   }else out[key]=d.value;
  }
  // A single PRE/POST member can return verified:true; an aggregated
  // scheduled selection with selected/processed counts cannot. Do not let
  // a forged boolean bypass the aggregate count-bound invariants below.
  if(typeof out.verified==="boolean"&&
     (Number.isSafeInteger(out.selected)||Number.isSafeInteger(out.processed)))return invalid();
  // Only compare counts whose semantics have the same per-wake grain.
  // Aggregated validated PRE/POST counts cannot exceed selected/processed.
  if(Number.isSafeInteger(out.selected)&&Number.isSafeInteger(out.processed)&&out.processed>out.selected)return invalid();
  if(Number.isSafeInteger(out.processed)&&Number.isSafeInteger(out.verified)&&out.verified>out.processed)return invalid();
  return Object.freeze(out);
 }catch{return invalid()}
}


// This is ONLY the final redacted operator report, never a scientific,
// rights, reservation, deletion or private-retention admission receipt.
// Ordinary untrusted extra histogram keys are filtered by summarizeRuntimeResult;
// getters, proxies, and malformed status descriptors cannot execute here.
export function snapshotReportTelemetry(value){
 const blank=()=>Object.create(null),invalid=()=>Object.assign(blank(),{
  status:"LANE_RESULT_INVALID_NO_REPLAY"});
 if(value===null||value===undefined)return blank();
 try{
  if(typeof value!=="object"||Array.isArray(value)||
   ![Object.prototype,null].includes(Object.getPrototypeOf(value)))return invalid();
  const desc=Object.getOwnPropertyDescriptors(value),names=Reflect.ownKeys(desc);
  if(names.length>128||names.some(n=>typeof n!=="string"))return invalid();
  const result=blank();
  for(const key of names){
   const d=desc[key];
   if(!d?.enumerable||["__proto__","constructor","prototype"].includes(key))continue;
   if(!Object.hasOwn(d,"value")){
    if(key!=="unverifiedStages")return invalid();
    continue;
   }
   if(["outcomes","non200HttpStatusCounts","recoveredNon200HttpStatusCounts","unverifiedStages"].includes(key)){
    const optional=key==="unverifiedStages";
    try{
     const x=d.value;
     if(!x||typeof x!=="object"||Array.isArray(x)||
      ![Object.prototype,null].includes(Object.getPrototypeOf(x))){
      if(!optional)return invalid();continue;
     }
     const sub=Object.getOwnPropertyDescriptors(x),fields=Reflect.ownKeys(sub);
     if(fields.length>128||fields.some(n=>typeof n!=="string")){
      if(!optional)return invalid();continue;
     }
     const copy=blank();let malformed=false;
     for(const name of fields){
      const v=sub[name];if(!v?.enumerable)continue;
      if(!Object.hasOwn(v,"value")){
       if(!optional)malformed=true;
       continue;
      }
      if(["__proto__","constructor","prototype"].includes(name))continue;
      copy[name]=v.value;
     }
     if(malformed){if(!optional)return invalid();continue;}
     result[key]=copy;
    }catch{if(!optional)return invalid();}
   }else result[key]=d.value;
  }
  return result;
 }catch{return invalid()}
}

// Optional NOAA/ADS-B custody acknowledgment is informational: only the
// distinct restricted original readback establishes durable preservation.
// An untrusted writer ACK getter must not be invoked after a COMMIT attempt.
export function snapshotOriginalCommitAcknowledged(raw){
 try{
  if(!raw||typeof raw!=="object"||Array.isArray(raw)||
     ![Object.prototype,null].includes(Object.getPrototypeOf(raw)))return false;
  const d=Object.getOwnPropertyDescriptors(raw),keys=Reflect.ownKeys(d);
  if(!keys.length||keys.length>16||keys.some(k=>typeof k!=="string"||
     ["__proto__","constructor","prototype"].includes(k)||
     !d[k]?.enumerable||!Object.hasOwn(d[k],"value")))return false;
  return d.committed?.value===true;
 }catch{return false}
}

// Restricted mutation acknowledgements are post-attempt evidence. Never
// execute accessor/proxy status or packet-id properties after a database
// command may have committed. Malformed is UNKNOWN_NO_REPLAY; do not retry.
export function snapshotMutationAck(value){
 try{
  if(!value||typeof value!=="object"||Array.isArray(value)||
   ![Object.prototype,null].includes(Object.getPrototypeOf(value)))return null;
  const ds=Object.getOwnPropertyDescriptors(value),keys=Reflect.ownKeys(ds);
  if(keys.length>64||keys.some(k=>typeof k!=="string"||
    !ds[k].enumerable||!Object.hasOwn(ds[k],"value")))return null;
  const status=ds.status?.value;
  if(typeof status!=="string"||!/^[A-Z][A-Z0-9_]{0,95}$/.test(status))return null;
  const packetId=ds.packetId?.value;
  if(packetId!==undefined&&packetId!==null&&typeof packetId!=="string")return null;
  return Object.freeze({status,packetId});
 }catch{return null}
}

// Source-scoped optional PRE handoff. These are already independently
// authenticated review callbacks; this code cannot grant rights or sign a
// feature proof. Snapshot once so Proxy getters and mutable controls cannot
// substitute a different flight or approval after an asynchronous read.
const supplementalPlain=x=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&
 [Object.prototype,null].includes(Object.getPrototypeOf(x));
export function snapshotReviewedSupplementalReceipt(raw){
 try{
  if(!supplementalPlain(raw))return null;
  const d=Object.getOwnPropertyDescriptors(raw),keys=Reflect.ownKeys(d);
  if(!keys.length||keys.length>40||keys.some(k=>typeof k!=="string"||
    ["__proto__","constructor","prototype"].includes(k)||
    d[k].enumerable!==true||!Object.hasOwn(d[k],"value")))return null;
  // Source payloads must be parsed from the same private bytes that are
  // hashed. A caller-owned Buffer may override toString or share memory.
  const byteFields=new Set(["responseBytes","positionBytes","historyBytes"]);
  const entries=keys.map(k=>{
   const v=d[k].value;
   if(byteFields.has(k)&&Buffer.isBuffer(v)){
    const bytes=copyBoundedSourceBytes(v,1000000);
    if(!bytes)throw Error("SUPPLEMENTAL_BYTES_LIMIT");
    return [k,bytes];
   }
   return [k,v];
  });
  return Object.freeze(Object.fromEntries(entries));
 }catch{return null}
}

const supplementalOffsets=Object.freeze({"T-24h":86400000,"T-6h":21600000,"T-90m":5400000});
// A horizon-scoped signed PRE must consume only evidence reviewed for that
// same horizon and immutable native-T cutoff. Optional invalid peers remain
// missing; this comparator is not a new source-rights or signer authority.
// Old explicitly unscoped synthetic readers keep their existing contract.
export function reviewedSupplementalHorizonMatches(scope,receipt){
 try{
  const h=scope?.horizon,c=scope?.cutoffUtc;
  if(h===undefined&&c===undefined)return true;
  if(!Object.hasOwn(supplementalOffsets,h)||typeof c!=="string"||
    receipt?.horizon!==h||receipt?.cutoffUtc!==c)return false;
  const native=Date.parse(scope.selectedNativeTUtc),cutoff=Date.parse(c),
   issued=Date.parse(receipt.predictionIssueUtc);
  return [native,cutoff,issued].every(Number.isFinite)&&
   new Date(native).toISOString()===scope.selectedNativeTUtc&&
   new Date(cutoff).toISOString()===c&&
   new Date(issued).toISOString()===receipt.predictionIssueUtc&&
   native-cutoff===supplementalOffsets[h]&&issued<cutoff;
 }catch{return false}
}

export function snapshotReviewedSupplementalScope(claim,permit){
 try{
  if(!supplementalPlain(claim)||!supplementalPlain(permit))return null;
  const out={};
  for(const key of ["flightInstanceId","selectedNativeTUtc","manifestSha256","rightsSha256","horizon","cutoffUtc"]){
   const d=Object.getOwnPropertyDescriptor(claim,key);
   if(d===undefined&&["horizon","cutoffUtc"].includes(key))continue;
   if(!d||d.enumerable!==true||!Object.hasOwn(d,"value"))return null;
   out[key]=d.value;
  }
  const station=Object.getOwnPropertyDescriptor(permit,"airportIcao");
  if(!station||station.enumerable!==true||!Object.hasOwn(station,"value"))return null;
  out.airportIcao=station.value;
  if(typeof out.flightInstanceId!=="string"||!out.flightInstanceId||
   typeof out.selectedNativeTUtc!=="string"||
   typeof out.manifestSha256!=="string"||typeof out.rightsSha256!=="string"||
   typeof out.airportIcao!=="string")return null;
  return Object.freeze(out);
 }catch{return null}
}

// A protected route archive can contain independently signed good POST
// routes alongside a malformed/missing peer. Snapshot the *entire selected
// page* before any asynchronous reservation, producer or recovery I/O.
// Never invoke array iterators, getters, hidden metadata or Proxy reads.
// Source identity and signed approval still belong to detachedBinding;
// this merely freezes the review page and locally counts invalid entries.
export function snapshotReviewedPostRouteRows(raw,limit){
 try{
  if(!Array.isArray(raw)||Object.getPrototypeOf(raw)!==Array.prototype||
   !Number.isSafeInteger(limit)||limit<1||limit>96)return null;
  const length=Object.getOwnPropertyDescriptor(raw,"length")?.value;
  if(!Number.isSafeInteger(length)||length<0||length>limit)return null;
  // A valid restricted archive may return fewer signed routes than the
  // reviewed selector chose. Preserve the missing/expired/invalid count as
  // bounded non-enumerable read-only evidence, never a replacement route.
  // A caller-provided accessor cannot forge empty work or run code.
  const missingDescriptor=Object.getOwnPropertyDescriptor(raw,"unverifiedRoutes");
  if(missingDescriptor!==undefined&&(
    missingDescriptor.enumerable!==false||
    !Object.hasOwn(missingDescriptor,"value")||
    !Number.isSafeInteger(missingDescriptor.value)||
    missingDescriptor.value<0||missingDescriptor.value>limit-length))return null;
  const unverifiedRoutes=missingDescriptor?.value??0;
  const snapshot=(x,depth,state)=>{
   if(++state.nodes>2048||depth>16)throw Error("POST_ROUTE_SNAPSHOT_LIMIT");
   if(x===null||x===undefined||typeof x==="string"&&x.length<=262144||
    typeof x==="boolean"||typeof x==="number"&&Number.isFinite(x))return x;
   if(!x||typeof x!=="object")throw Error("POST_ROUTE_SNAPSHOT_TYPE");
   const array=Array.isArray(x),proto=Object.getPrototypeOf(x);
   if(!(array?proto===Array.prototype:[Object.prototype,null].includes(proto))||
    state.stack.has(x))throw Error("POST_ROUTE_SNAPSHOT_OBJECT");
   const d=Object.getOwnPropertyDescriptors(x),keys=Reflect.ownKeys(d);
   if(keys.length>256)throw Error("POST_ROUTE_SNAPSHOT_KEYS");
   state.stack.add(x);
   try{
    if(array){
     const n=d.length?.value;
     if(!Number.isSafeInteger(n)||n<0||n>255||keys.length!==n+1)
      throw Error("POST_ROUTE_SNAPSHOT_ARRAY");
     const a=[];
     for(let i=0;i<n;i++){
      const item=d[String(i)];
      if(!item?.enumerable||!Object.hasOwn(item,"value"))
       throw Error("POST_ROUTE_SNAPSHOT_ARRAY");
      a.push(snapshot(item.value,depth+1,state));
     }
     return Object.freeze(a);
    }
    const out=Object.create(null);
    for(const key of keys){
     const v=d[key];
     if(typeof key!=="string"||["__proto__","constructor","prototype"].includes(key)||
      !v?.enumerable||!Object.hasOwn(v,"value"))
      throw Error("POST_ROUTE_SNAPSHOT_OBJECT");
     out[key]=snapshot(v.value,depth+1,state);
    }
    return Object.freeze(out);
   }finally{state.stack.delete(x)}
  };
  const entries=[];let rejected=0;
  for(let i=0;i<length;i++){
   try{
    const slot=Object.getOwnPropertyDescriptor(raw,String(i));
    if(!slot?.enumerable||!Object.hasOwn(slot,"value"))throw Error("POST_ROUTE_SLOT");
    const entry=slot.value;
    if(!entry||typeof entry!=="object"||Array.isArray(entry)||
     ![Object.prototype,null].includes(Object.getPrototypeOf(entry)))
     throw Error("POST_ROUTE_ENTRY");
    const d=Object.getOwnPropertyDescriptors(entry),names=Reflect.ownKeys(d);
    if(names.length!==2||!["input","trust"].every(k=>
     d[k]?.enumerable===true&&Object.hasOwn(d[k],"value")))
     throw Error("POST_ROUTE_ENTRY_SCOPE");
    const state={nodes:0,stack:new Set()};
    entries.push(Object.freeze({input:snapshot(d.input.value,0,state),
     trust:snapshot(d.trust.value,0,state)}));
   }catch{rejected++}
  }
  return Object.freeze({selected:length+unverifiedRoutes,rejected,
   unverifiedRoutes,entries:Object.freeze(entries)});
 }catch{return null}
}

// The optional read adapter is NOT an authority to cancel an authenticated
// base FIDS PRE. Inspect only exact own array slots, never an iterator,
// .filter override, index accessor or Proxy get. A bad optional peer stays
// local missingness and cannot erase separately good reviewed siblings.
// The existing independent field-proof check still decides admissibility.
export function captureReviewedPreSupplementalRows(raw,fieldNames){
 const unavailable=()=>Object.freeze({receipts:Object.freeze([]),unavailable:1,
  unavailableSources:1});
 try{
  if(!Array.isArray(raw)||Object.getPrototypeOf(raw)!==Array.prototype||
   !Array.isArray(fieldNames)||fieldNames.length>16||
   !fieldNames.every(name=>typeof name==="string"))return unavailable();
  const count=Object.getOwnPropertyDescriptor(raw,"length")?.value;
  if(!Number.isSafeInteger(count)||count<0||count>48)return unavailable();
  const allowed=new Set(fieldNames),receipts=[];let malformedPeer=0,sourceFailures=0;
  const meta=Object.getOwnPropertyDescriptor(raw,"unavailableSources");
  if(meta){
   // The existing combined METAR + TAF + ADS-B + HISTORY reader can
   // record four distinct unavailable optional source families. Retain
   // its bounded count without treating this untrusted diagnostic as
   // independent scientific approval or rejecting the healthy siblings.
   if(!Object.hasOwn(meta,"value")||(!Number.isSafeInteger(meta.value)||meta.value<0||meta.value>4))
    sourceFailures=1;
   else sourceFailures=meta.value;
  }
  for(let i=0;i<count;i++){
   try{
    const slot=Object.getOwnPropertyDescriptor(raw,String(i));
    if(!slot?.enumerable||!Object.hasOwn(slot,"value")){malformedPeer=1;continue}
    const receipt=snapshotReviewedSupplementalReceipt(slot.value);
    if(!receipt){malformedPeer=1;continue}
    if(!allowed.has(receipt.field))continue;
    // Clone separately, so one malformed peer never drops the others
    // or provides mutable nested evidence across a later SOURCE read.
    receipts.push(Object.freeze(structuredClone(receipt)));
   }catch{malformedPeer=1}
  }
  // Keep the original member-level Boolean count for historical reports,
  // plus the separate bounded source-failure census. Never leak a source
  // identity, raw bytes, or an arbitrary untrusted source counter.
  const unavailableSources=Math.min(4,sourceFailures+malformedPeer);
  return Object.freeze({receipts:Object.freeze(receipts),
   unavailable:unavailableSources>0?1:0,unavailableSources});
 }catch{return unavailable()}
}
