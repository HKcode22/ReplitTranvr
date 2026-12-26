// G11: independent witness verification for the prospective Cycle 2
// crossover seed. Pure signature verification -- no provider call, no
// database write, no seed generation and no draw/retry logic. This does
// not decide who may witness; it only proves whether a given Ed25519
// signature over the exact frozen seed/geometry/frame triple is valid and
// was made by a key distinct from any signer already named as a reviewer.
import {createHash, createPublicKey, verify} from "node:crypto";
const need=(v,c)=>{if(!v)throw Error("UV022_SEED_WITNESS_"+c)};
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const hash=x=>createHash("sha256").update(x).digest("hex");
const fp=k=>hash(k.export({format:"der",type:"spki"}));

export function canonicalSeedWitnessPreimage({seed,geometrySha256,frameSha256}){
 need(seed?.schema==="travnr.phase6b.cycle2.prospective-seed-proposal.v1"&&seed.status==="PROPOSED_NOT_INDEPENDENTLY_WITNESSED_NO_GO"&&sha(seed.frozenGeometrySha256)&&seed.frozenGeometrySha256===geometrySha256&&sha(seed.frameSha256)&&seed.frameSha256===frameSha256&&sha(seed.crossoverSeed)&&seed.selectedUsingOutcomeOrCost===false&&seed.paidGo===false&&typeof seed.method==="string"&&seed.method.length>0&&Number.isFinite(Date.parse(seed.asOfUtc)),"SEED_SHAPE");
 return Buffer.from(JSON.stringify({schema:"travnr.phase6b.cycle2.seed-witness-preimage.v1",frozenGeometrySha256:seed.frozenGeometrySha256,frameSha256:seed.frameSha256,crossoverSeed:seed.crossoverSeed,method:seed.method,asOfUtc:seed.asOfUtc,basisCommit:seed.basisCommit}),"utf8");
}

// Verifies one Ed25519 signature over the exact seed/geometry/frame triple.
// The witness's fingerprint must differ from every fingerprint in
// `excludedSignerFingerprints` (callers pass the post-review reviewer's
// fingerprint here, so the same key cannot witness its own seed).
export function verifyIndependentSeedWitness({seed,geometrySha256,frameSha256,witnessPublicKeyPem,witnessSignatureBase64,excludedSignerFingerprints}){
 need(Array.isArray(excludedSignerFingerprints)&&excludedSignerFingerprints.every(sha),"EXCLUDED_FINGERPRINTS");
 const preimage=canonicalSeedWitnessPreimage({seed,geometrySha256,frameSha256});
 const pub=createPublicKey(witnessPublicKeyPem);
 need(pub.asymmetricKeyType==="ed25519","WITNESS_KEY_TYPE");
 const witnessFingerprintSha256=fp(pub);
 need(!excludedSignerFingerprints.includes(witnessFingerprintSha256),"WITNESS_NOT_INDEPENDENT_SAME_KEY_AS_REVIEWER");
 need(typeof witnessSignatureBase64==="string"&&witnessSignatureBase64.length>=64&&witnessSignatureBase64.length<=200,"SIGNATURE_SHAPE");
 const sig=Buffer.from(witnessSignatureBase64,"base64");
 need(sig.length===64&&sig.toString("base64")===witnessSignatureBase64,"SIGNATURE_ENCODING");
 const valid=verify(null,preimage,pub,sig);
 need(valid===true,"SIGNATURE_INVALID");
 return Object.freeze({status:"SEED_WITNESS_SIGNATURE_VERIFIED_NO_GO",witnessFingerprintSha256,preimageSha256:hash(preimage),providerCalls:0,databaseWrites:0,paidGo:false});
}
