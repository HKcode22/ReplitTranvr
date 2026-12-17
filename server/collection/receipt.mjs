// Shared post-mutation receipt projection: do not evaluate getters/Proxy.
// Malformed CRITICAL evidence, including outcomes, is a scoped no-replay
// hold, not silently dropped from an otherwise completed receipt.
// Only unverifiedStages is optional reviewer telemetry.
export function snapshotWorkerReceipt(value){
 const blank=()=>Object.create(null),invalid=()=>Object.assign(blank(),{
  status:"LANE_RESULT_INVALID_NO_REPLAY"});
 const out=blank();
 try{
  if(!value||typeof value!=="object"||Array.isArray(value)||
   ![Object.prototype,null].includes(Object.getPrototypeOf(value)))return invalid();
  const ds=Object.getOwnPropertyDescriptors(value),keys=Reflect.ownKeys(ds);
  if(keys.length>128||keys.some(k=>typeof k!=="string"))return invalid();
  for(const key of keys){
   const d=ds[key];if(!d?.enumerable)continue;
   if(["__proto__","constructor","prototype"].includes(key))return invalid();
   if(!Object.hasOwn(d,"value")){
    if(key!=="unverifiedStages")return invalid();
    continue;
   }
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
      if(!v?.enumerable)continue;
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
     out[key]=copied;
    }catch{if(!optional)return invalid()}
   }else out[key]=d.value;
  }
  return out;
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
  return Object.freeze(Object.fromEntries(keys.map(k=>[k,d[k].value])));
 }catch{return null}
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
