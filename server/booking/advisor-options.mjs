// Display only the exact operator-entered alternatives accepted for THIS
// rules check. No GDS lookup, availability, fare authority or booking action.
export function advisorRebookingOptions(result,requested,{boardOptionIds=new Set()}={}){
 if(!Array.isArray(result?.options)||!Array.isArray(requested))throw Error('PILOT_ADVISOR_OPTIONS_INVALID');
 const map=new Map(),duplicates=new Set();
 for(const [i,o] of requested.entries()){
   const id=o.id??'O'+(i+1);
   if(map.has(id)||duplicates.has(id)){map.delete(id);duplicates.add(id);}
   else map.set(id,o);
 }
 const count=new Map();
 for(const o of result.options)count.set(o.optionId,(count.get(o.optionId)??0)+1);
 return result.options.flatMap(o=>{
   const original=map.get(o.optionId);
   if(!original||duplicates.has(o.optionId)||count.get(o.optionId)!==1)return [];
   return [{
    optionId:o.optionId,source:boardOptionIds.has(o.optionId)?'DEPARTURES_BOARD_SCHEDULE_NOT_VERIFIED':'ADVISOR_ENTERED_GDS_NOT_VERIFIED',inventoryVerified:false,priceVerified:false,
    bookable:false,actionAuthorized:false,verdict:'agent_must_verify',
    segments:original.segments.map(s=>({carrier:s.carrier,flightNumber:s.flightNumber,date:s.date,origin:s.origin,dest:s.dest,
      departureLocal:s.departureLocal,arrivalLocal:s.arrivalLocal,...(s.cabin?{cabin:s.cabin}:{})})),
    enteredPriceUsd:original.priceUsd??null,enteredSeatCount:original.seatsAvailable??null,
    headline:o.headline,checks:[...o.policyFlags.map(f=>f.message),...o.agentChecks]
   }];
 });
}
