// C009/S019/F026: one owner-side connection for optional NOAA and ADSB
// source acquisition under the EXISTING reviewed PRE supervisor.
// The owner supplies one-use admission, rights authentication and independent
// source readback. No new scheduler, database role, automatic paid scope,
// replay, automatic PRE approval or physical gate-out label.
import {createReviewedNoaaWeatherTick} from "../server/collection/noaa-weather-tick.mjs";
import {createReviewedAdsbOriginalTick} from "../server/collection/adsb-original.mjs";
import {bindReviewedPreSupplementalConnection} from "../server/collection/adsb-pre.mjs";
const need=(v,s)=>{if(!v)throw Error("UV022_SUPPLEMENTAL_"+s)};
const required=["intervalMs","readReviewedPlan","authenticateReviewedPlan",
 "admitOriginalOnce","persistExactOriginal","readBackExactOriginal"];
const allowed=[...required,"requestImpl"];
function port(x){
 need(x&&typeof x==="object"&&!Array.isArray(x)&&
  [Object.prototype,null].includes(Object.getPrototypeOf(x)),"PORT_SCOPE");
 const ds=Object.getOwnPropertyDescriptors(x),keys=Reflect.ownKeys(ds);
 need(keys.length>=required.length&&keys.length<=allowed.length&&
  keys.every(k=>typeof k==="string"&&allowed.includes(k)&&ds[k].enumerable===true&&
   Object.hasOwn(ds[k],"value"))&&required.every(k=>Object.hasOwn(ds,k)),"PORT_KEYS");
 const snapshot=Object.fromEntries(keys.map(k=>[k,ds[k].value]));
 need(Number.isSafeInteger(snapshot.intervalMs)&&snapshot.intervalMs>=100&&
  snapshot.intervalMs<=2147483647&&
  required.slice(1).every(k=>typeof snapshot[k]==="function")&&
  (!Object.hasOwn(snapshot,"requestImpl")||typeof snapshot.requestImpl==="function"),"PORT_CAPABILITY");
 return Object.freeze(snapshot);
}
// Return the exact optional input map accepted by the current protected
// one-wake role binder, plus the already-reviewed existing PRE reader port.
// No producer is constructed or run merely by binding the configuration.
export function bindUv022ReviewedSupplementalRuntime({
 weather,adsb,readReviewedSupplemental,reviewedSupplementalSources
}={}){
 need(weather!==undefined||adsb!==undefined||
  readReviewedSupplemental!==undefined||reviewedSupplementalSources!==undefined,"EMPTY");
 const inputs={};
 if(weather!==undefined){
  const cfg=port(weather);
  inputs.weather=Object.freeze({intervalMs:cfg.intervalMs,
   createTick:signal=>createReviewedNoaaWeatherTick({...cfg,signal})});
 }
 if(adsb!==undefined){
  const cfg=port(adsb);
  inputs.adsb=Object.freeze({intervalMs:cfg.intervalMs,
   createTick:signal=>createReviewedAdsbOriginalTick({...cfg,signal})});
 }
 const reader=bindReviewedPreSupplementalConnection({
  readReviewedSupplemental,reviewedSupplementalSources});
 return Object.freeze({inputs:Object.freeze(inputs),
  readReviewedSupplemental:reader,requiresIndependentRightsReview:true,
  releaseReady:false});
}
