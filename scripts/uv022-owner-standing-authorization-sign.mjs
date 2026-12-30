// AUTO-1 one-time owner step: sign the STANDING AUTHORIZATION for successor cycles.
//   node scripts/uv022-owner-standing-authorization-sign.mjs <keyPemPath> [overridesJsonPath]
// The body is built from the repository itself (rights review digest, generator digest, stop rules digest),
// so nothing is pasted by hand. Prints the public wire (body, public key, signature) and self-verifies it.
// Private key is read from the given file only and never printed. No database, provider or network.
import {createHash,createPrivateKey,createPublicKey,sign} from "node:crypto";
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {standingPreimage,verifyStandingAuthorization,STANDING_SCHEMA} from "../server/collection/standing-authorization.mjs";
import {computeGeneratorSha256} from "./uv022-standing-generator-digest.mjs";
const h=p=>createHash("sha256").update(readFileSync(p)).digest("hex");
export function buildStandingBody(root=process.cwd(),now=Date.now(),o={}){
 const signed=new Date(now).toISOString();
 return {schema:STANDING_SCHEMA,signedAtUtc:signed,authorizedThroughUtc:new Date(now+365*86400000).toISOString(),
  firstCycleNumber:3,maxCycles:3,rightsReviewSha256:h(root+"/CURRENT_GOVERNANCE/REFERENCE/PROVIDER_RIGHTS_REVIEW.md"),
  rightsValidUntilUtc:new Date(now+365*86400000).toISOString(),perCycleUnitCap:45000,quotaFloorUnits:5000,
  generatorSha256:computeGeneratorSha256(root),maxGapHours:336,stopRulesSha256:h(root+"/CURRENT_GOVERNANCE/REFERENCE/STOP_APPROVAL_2026-11-22.md"),...o};
}
export function signStandingAuthorization({keyPem,body,excludedSignerFingerprints=[]}){
 const priv=createPrivateKey(keyPem),pub=createPublicKey(priv);
 const wire={body,signerPublicKeyPem:pub.export({type:"spki",format:"pem"}),signatureBase64:sign(null,standingPreimage(body),priv).toString("base64")};
 return {wire,selfVerified:verifyStandingAuthorization({...wire,excludedSignerFingerprints})};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const keyPem=readFileSync(process.argv[2],"utf8"),o=process.argv[3]?JSON.parse(readFileSync(process.argv[3],"utf8")):{};
 const r=signStandingAuthorization({keyPem,body:buildStandingBody(process.cwd(),Date.now(),o),excludedSignerFingerprints:["6d8ced21d7566cba8e3af96e3ab91ac5704dc5e85f90080d6cf33ed44007abb9"]});
 console.log(JSON.stringify(r,null,1));
}
