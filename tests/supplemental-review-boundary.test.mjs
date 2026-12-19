import {test} from "node:test";
import assert from "node:assert/strict";
import {createReviewedNoaaMetarSupplementalReader} from "../server/collection/noaa-metar.mjs";
import {createReviewedNoaaTafSupplementalReader} from "../server/collection/noaa-taf.mjs";
import {createReviewedAdsbSupplementalReader} from "../server/collection/adsb-pre.mjs";
import {createReviewedHistoricSupplementalReader} from "../server/collection/historic-pre.mjs";
import {snapshotReviewedSupplementalScope} from "../server/collection/receipt.mjs";
const native="2026-12-20T12:00:00.000Z",cutoff="2026-12-20T06:00:00.000Z";
const claim=()=>({flightInstanceId:"leg:origin-100",selectedNativeTUtc:native,
 manifestSha256:"a".repeat(64),rightsSha256:"b".repeat(64),
 horizon:"T-6h",cutoffUtc:cutoff});
const permit=()=>({airportIcao:"WSSS"});
const receipt=()=>({memberKey:"leg:origin-100",selectedNativeTUtc:native,
 originIcao:"WSSS",manifestSha256:"a".repeat(64),
 rightsSha256:"b".repeat(64),independentlyAuthenticated:false,
 horizon:"T-6h",cutoffUtc:cutoff});
const cases=[
 ["METAR",fn=>createReviewedNoaaMetarSupplementalReader({readReviewedMetar:fn}),"origin_metar_wind_kt"],
 ["TAF",fn=>createReviewedNoaaTafSupplementalReader({readReviewedTaf:fn}),"origin_taf_flight_category"],
 ["ADSB",fn=>createReviewedAdsbSupplementalReader({readReviewedAdsb:fn}),"prior_aircraft_adsb_not_ground_reported"],
 ["HISTORY",fn=>createReviewedHistoricSupplementalReader({readReviewedHistory:fn}),"airport_congestion_1h"]
];
test("F026/F048: four optional PRE source readers refuse spoofed reviewed rights before feature compilation",async()=>{
 for(const [name,make,field] of cases){
  let gets=0;
  const proxy=new Proxy(receipt(),{get(target,key,receiver){
   if(key==="independentlyAuthenticated"){gets++;return true}
   return Reflect.get(target,key,receiver);
  }});
  const fn=make(async()=>proxy);
  await assert.rejects(fn({claim:claim(),permit:permit(),fieldNames:[field],
   signal:new AbortController().signal}),/RECEIPT_BINDING/,name);
  assert.equal(gets,0,name);
 }
});
test("F026/F048/S014: hidden, accessor and inherited supplemental source controls do not execute",async()=>{
 for(const [name,make,field] of cases){
  let got=0;const accessor=receipt();
  Object.defineProperty(accessor,"independentlyAuthenticated",
   {enumerable:true,get(){got++;return true}});
  const hidden=receipt();Object.defineProperty(hidden,"unsafeSource",{value:"raw",enumerable:false});
  const inherited=Object.assign(Object.create({bypass:true}),receipt());
  for(const invalid of [accessor,hidden,inherited]){
   await assert.rejects(make(async()=>invalid)({claim:claim(),permit:permit(),
    fieldNames:[field],signal:new AbortController().signal}),/RECEIPT_BINDING/,name);
  }
  assert.equal(got,0,name);
 }
});
test("F026/F048: asynchronous reviewer cannot retarget a reviewed PRE source claim",async()=>{
 for(const [name,make,field] of cases){
  const c=claim(),mutated={...receipt(),memberKey:"leg:foreign-200",independentlyAuthenticated:true};
  const fn=make(async()=>{c.flightInstanceId="leg:foreign-200";return mutated});
  await assert.rejects(fn({claim:c,permit:permit(),fieldNames:[field],
   signal:new AbortController().signal}),/RECEIPT_BINDING/,name);
 }
});
test("F026/S012: optional scope freezes original identity but never invents a comparison horizon",()=>{
 const c=claim(),scoped=snapshotReviewedSupplementalScope(c,permit());
 assert.ok(Object.isFrozen(scoped));c.flightInstanceId="leg:foreign-200";
 assert.equal(scoped.flightInstanceId,"leg:origin-100");
 delete c.horizon;delete c.cutoffUtc;
 const noComparator=snapshotReviewedSupplementalScope(c,permit());
 assert.equal(Object.hasOwn(noComparator,"horizon"),false);
 assert.equal(Object.hasOwn(noComparator,"cutoffUtc"),false);
 let calls=0;Object.defineProperty(c,"manifestSha256",
  {enumerable:true,get(){calls++;return "a".repeat(64)}});
 assert.equal(snapshotReviewedSupplementalScope(c,permit()),null);
 assert.equal(calls,0);
});
