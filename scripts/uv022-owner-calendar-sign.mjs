// G11: signs and self-verifies the exact unsigned Cycle 2 calendar draft
// digest. Mechanical half only -- it never builds, edits or approves the
// calendar's content, and never decides who may sign. Produces bytes
// only; installs nothing, calls no provider, writes no secret, no
// database write.
import {readFileSync} from "node:fs";
import {createPrivateKey, createPublicKey, sign} from "node:crypto";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {canonicalCalendarSignaturePreimage, verifyCalendarSignature} from "../server/collection/cycle2-calendar-signature.mjs";
const need=(v,c)=>{if(!v)throw Error("UV022_CALENDAR_SIGN_"+c)};
const sha=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x);

export function assembleCalendarSignature({signerKeyPem,calendarDraftSha256,manifestSha256,excludedSignerFingerprints}){
 need(typeof signerKeyPem==="string"&&signerKeyPem.includes("PRIVATE KEY"),"KEY_REQUIRED");
 const priv=createPrivateKey(signerKeyPem);
 need(priv.asymmetricKeyType==="ed25519","KEY_TYPE");
 const pub=createPublicKey(priv);
 const signerPublicKeyPem=pub.export({type:"spki",format:"pem"});
 const preimage=canonicalCalendarSignaturePreimage({calendarDraftSha256,manifestSha256});
 const signatureBase64=sign(null,preimage,priv).toString("base64");
 const result=verifyCalendarSignature({calendarDraftSha256,manifestSha256,signerPublicKeyPem,signatureBase64,excludedSignerFingerprints});
 return {wire:{calendarDraftSha256,manifestSha256,signerPublicKeyPem,signatureBase64},selfVerified:result};
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{
  need(process.argv.length===3,"USAGE_ONE_CONFIG_PATH");
  const cfg=JSON.parse(readFileSync(process.argv[2],"utf8"));
  need(typeof cfg.signerKeyPem==="string"&&sha(cfg.calendarDraftSha256)&&sha(cfg.manifestSha256)&&Array.isArray(cfg.excludedSignerFingerprints),"CONFIG_SHAPE");
  const out=assembleCalendarSignature(cfg);
  console.log(JSON.stringify(out,null,2));
 }catch(e){console.error("UV022_CALENDAR_SIGN_HOLD",e.message);process.exitCode=2}
}
