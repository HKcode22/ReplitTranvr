// G11: pure Ed25519 signature verification over the exact unsigned
// calendar draft digest. No DB access, no provider call, no decision
// about who may sign -- it only proves whether a given signature over the
// exact calendar bytes is valid, optionally excluding named fingerprints.
import {createHash, createPublicKey, verify} from "node:crypto";
const need=(v,c)=>{if(!v)throw Error("UV022_CALENDAR_SIGNATURE_"+c)};
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const hash=x=>createHash("sha256").update(x).digest("hex");
const fp=k=>hash(k.export({format:"der",type:"spki"}));

export function canonicalCalendarSignaturePreimage({calendarDraftSha256,manifestSha256}){
 need(sha(calendarDraftSha256)&&sha(manifestSha256),"DIGEST_SHAPE");
 return Buffer.from(JSON.stringify({schema:"travnr.phase6b.cycle2.calendar-signature-preimage.v1",calendarDraftSha256,manifestSha256}),"utf8");
}

export function verifyCalendarSignature({calendarDraftSha256,manifestSha256,signerPublicKeyPem,signatureBase64,excludedSignerFingerprints=[]}){
 need(Array.isArray(excludedSignerFingerprints)&&excludedSignerFingerprints.every(sha),"EXCLUDED_FINGERPRINTS");
 const preimage=canonicalCalendarSignaturePreimage({calendarDraftSha256,manifestSha256});
 const pub=createPublicKey(signerPublicKeyPem);
 need(pub.asymmetricKeyType==="ed25519","SIGNER_KEY_TYPE");
 const signerFingerprintSha256=fp(pub);
 need(!excludedSignerFingerprints.includes(signerFingerprintSha256),"SIGNER_EXCLUDED");
 need(typeof signatureBase64==="string"&&signatureBase64.length>=64&&signatureBase64.length<=200,"SIGNATURE_SHAPE");
 const sig=Buffer.from(signatureBase64,"base64");
 need(sig.length===64&&sig.toString("base64")===signatureBase64,"SIGNATURE_ENCODING");
 need(verify(null,preimage,pub,sig)===true,"SIGNATURE_INVALID");
 return Object.freeze({status:"CALENDAR_SIGNATURE_VERIFIED_NO_GO",signerFingerprintSha256,preimageSha256:hash(preimage),providerCalls:0,databaseWrites:0,paidGo:false});
}
