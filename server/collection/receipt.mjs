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
