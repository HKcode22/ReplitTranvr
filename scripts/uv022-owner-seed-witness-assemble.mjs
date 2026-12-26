// G11: signs and self-verifies a real independent witness attestation for
// the Cycle 2 prospective crossover seed. Mechanical half only -- it never
// draws or picks a seed, never decides who may witness it, and never
// asserts independence beyond "this key differs from the named reviewer
// key(s)". Produces bytes only; installs nothing, calls no provider,
// writes no secret, no database write.
import {readFileSync} from "node:fs";
import {createHash, createPrivateKey, createPublicKey, sign} from "node:crypto";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {canonicalSeedWitnessPreimage, verifyIndependentSeedWitness} from "../server/collection/cycle2-seed-witness.mjs";
const need=(v,c)=>{if(!v)throw Error("UV022_SEED_WITNESS_ASSEMBLE_"+c)};
const sha=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x);

export function assembleSeedWitnessAttestation({witnessKeyPem,seed,geometrySha256,frameSha256,excludedSignerFingerprints}){
 need(typeof witnessKeyPem==="string"&&witnessKeyPem.includes("PRIVATE KEY"),"KEY_REQUIRED");
 const priv=createPrivateKey(witnessKeyPem);
 need(priv.asymmetricKeyType==="ed25519","KEY_TYPE");
 const pub=createPublicKey(priv);
 const witnessPublicKeyPem=pub.export({type:"spki",format:"pem"});
 const preimage=canonicalSeedWitnessPreimage({seed,geometrySha256,frameSha256});
 const signatureBase64=sign(null,preimage,priv).toString("base64");
 const result=verifyIndependentSeedWitness({seed,geometrySha256,frameSha256,witnessPublicKeyPem,witnessSignatureBase64:signatureBase64,excludedSignerFingerprints});
 return {wire:{seed,geometrySha256,frameSha256,witnessPublicKeyPem,signatureBase64},selfVerified:result};
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{
  need(process.argv.length===3,"USAGE_ONE_CONFIG_PATH");
  const cfg=JSON.parse(readFileSync(process.argv[2],"utf8"));
  need(typeof cfg.witnessKeyPem==="string"&&sha(cfg.geometrySha256)&&sha(cfg.frameSha256)&&Array.isArray(cfg.excludedSignerFingerprints)&&cfg.seed&&typeof cfg.seed==="object","CONFIG_SHAPE");
  const out=assembleSeedWitnessAttestation(cfg);
  console.log(JSON.stringify(out,null,2));
 }catch(e){console.error("UV022_SEED_WITNESS_ASSEMBLE_HOLD",e.message);process.exitCode=2}
}
