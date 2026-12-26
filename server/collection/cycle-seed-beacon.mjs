// AUTO-1: per-cycle crossover seed from a public randomness beacon (drand default chain), replacing the
// per-cycle independent-witness signature. The round is fixed by a rule applied to the geometry freeze time,
// strictly AFTER the freeze plus a lead, so the randomness did not exist when the geometry was frozen and
// nobody (owner included) can choose or bias it. Pure and offline: network access is injected.
// Integrity checks without BLS: >=2 independent relays must return the identical round, signature and
// randomness, and randomness must equal sha256(signature) (the default chain's definition).
import {createHash} from "node:crypto";
export const DRAND_DEFAULT_CHAIN=Object.freeze({
 chainHash:"8990e7a9aaed2ffed73dbd7092123d6f289930540d7651336225dc172e51b2ce",
 genesisTimeSeconds:1595431050,periodSeconds:30,
 relays:Object.freeze(["https://api.drand.sh","https://drand.cloudflare.com"])
});
const need=(v,c)=>{if(!v)throw Error("UV022_CYCLE_SEED_BEACON_"+c)};
const hex=(x,n)=>typeof x==="string"&&new RegExp("^[0-9a-f]{"+n+"}$").test(x);
const sha256=b=>createHash("sha256").update(b).digest("hex");
export const roundTimeMs=(round,c=DRAND_DEFAULT_CHAIN)=>(c.genesisTimeSeconds+(round-1)*c.periodSeconds)*1000;
/** First round published at or after `utcMs`. */
export function firstRoundAtOrAfter(utcMs,c=DRAND_DEFAULT_CHAIN){
 need(Number.isFinite(utcMs)&&utcMs>=c.genesisTimeSeconds*1000,"TIME");
 return Math.ceil((utcMs/1000-c.genesisTimeSeconds)/c.periodSeconds)+1;
}
/** Round that did not exist at geometry-freeze time: first round at or after freeze + lead. */
export function selectSeedRound({freezeUtc,leadSeconds=600},c=DRAND_DEFAULT_CHAIN){
 const t=Date.parse(freezeUtc);
 need(typeof freezeUtc==="string"&&new Date(t).toISOString()===freezeUtc&&Number.isInteger(leadSeconds)&&leadSeconds>=300&&leadSeconds<=86400,"FREEZE_OR_LEAD");
 return firstRoundAtOrAfter(t+leadSeconds*1000,c);
}
/** All responses must be the same, well-formed beacon value for the requested round. */
export function verifyBeaconAgreement({round,responses,minRelays=2}){
 need(Number.isSafeInteger(round)&&round>0&&Array.isArray(responses)&&responses.length>=minRelays,"AGREEMENT_INPUT");
 need(new Set(responses.map(r=>r?.relay)).size===responses.length,"RELAYS_NOT_DISTINCT");
 const first=responses[0];
 for(const r of responses){
  need(r&&r.round===round&&hex(r.randomness,64)&&hex(r.signature,96),"RESPONSE_SHAPE");
  need(sha256(Buffer.from(r.signature,"hex"))===r.randomness,"RANDOMNESS_NOT_SHA256_OF_SIGNATURE");
  need(r.randomness===first.randomness&&r.signature===first.signature,"RELAYS_DISAGREE");
 }
 return Object.freeze({round,randomness:first.randomness,signature:first.signature,relays:responses.map(r=>r.relay)});
}
/** Deterministic cycle seed bound to the frozen geometry, owner frame, chain and round. */
export function deriveCycleSeed({geometrySha256,frameSha256,agreed},c=DRAND_DEFAULT_CHAIN){
 need(hex(geometrySha256,64)&&hex(frameSha256,64)&&agreed&&hex(agreed.randomness,64)&&Number.isSafeInteger(agreed.round),"SEED_INPUT");
 const preimage=JSON.stringify({schema:"travnr.uv022.cycle-seed.beacon.v1",geometrySha256,frameSha256,chainHash:c.chainHash,round:agreed.round,randomness:agreed.randomness});
 return Object.freeze({crossoverSeed:sha256(preimage),round:agreed.round,chainHash:c.chainHash,preimageSha256:sha256(Buffer.from(preimage)),method:"PUBLIC_BEACON_ROUND_AFTER_FREEZE"});
}
/** Fetch with an injected fetchJson(url) and verify cross-relay agreement. No fallback to a single relay. */
export async function fetchAgreedBeacon({round,fetchJson,chain=DRAND_DEFAULT_CHAIN,nowMs=Date.now()}){
 need(typeof fetchJson==="function"&&roundTimeMs(round,chain)<=nowMs,"ROUND_NOT_YET_PUBLISHED");
 const responses=[];
 for(const relay of chain.relays){
  const j=await fetchJson(relay+"/"+chain.chainHash+"/public/"+round);
  responses.push({relay,round:j?.round,randomness:j?.randomness,signature:j?.signature});
 }
 return verifyBeaconAgreement({round,responses});
}
