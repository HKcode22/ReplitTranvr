// Shared read-only receipt projection AFTER an irreversible lane tick.
// Accessors, hidden fields, prototypes, symbols or hostile proxy traps do not
// execute and cannot turn independent peer work into a thrown failure.
export function snapshotWorkerReceipt(value){
 const blank=()=>Object.create(null),out=blank();
 try{
  if(!value||typeof value!=="object"||Array.isArray(value)||
     ![Object.prototype,null].includes(Object.getPrototypeOf(value)))return out;
  const desc=Object.getOwnPropertyDescriptors(value),keys=Reflect.ownKeys(desc);
  if(keys.length>128||keys.some(k=>typeof k!=="string"))return out;
  for(const key of keys){
   const d=desc[key];if(!d?.enumerable||!Object.hasOwn(d,"value")||
    ["__proto__","constructor","prototype"].includes(key))continue;
   if(["outcomes","unverifiedStages","non200HttpStatusCounts","recoveredNon200HttpStatusCounts"].includes(key)){
    try{
     const x=d.value;if(!x||typeof x!=="object"||Array.isArray(x)||
      ![Object.prototype,null].includes(Object.getPrototypeOf(x)))continue;
     const sub=Object.getOwnPropertyDescriptors(x),names=Reflect.ownKeys(sub);
     if(names.length>128||names.some(n=>typeof n!=="string"))continue;
     const clean=blank();
     for(const n of names){const v=sub[n];if(v?.enumerable&&Object.hasOwn(v,"value")&&
      !["__proto__","constructor","prototype"].includes(n))clean[n]=v.value}
     out[key]=clean;
    }catch{/* A diagnostic cannot defeat a committed peer. */}
   }else out[key]=d.value;
  }
 }catch{/* No arbitrary code execution during receipt inspection. */}
 return out;
}
