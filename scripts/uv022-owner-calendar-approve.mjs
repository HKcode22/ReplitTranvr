// Owner step: sign one cycle's calendar for the switch-on step. Both digests and
// the expected signer come from that cycle's settings file, so nothing is typed
// by hand. The private key is read from the given file and never printed.
//   node scripts/uv022-owner-calendar-approve.mjs <stage-settings.json> <private-key.pem>
// Prints one base64 line (public: digests, public key, signature) to paste into
// the workflow's calendar_signature box.
import {createHash,createPublicKey} from "node:crypto";
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {assembleCalendarSignature} from "./uv022-owner-calendar-sign.mjs";

const need=(v,c)=>{if(!v)throw Error("UV022_CALENDAR_APPROVE_"+c)};

export function approveCalendar({settings,signerKeyPem}){
 need(/^[0-9a-f]{64}$/.test(settings?.signedCalendarSha256??"")&&/^[0-9a-f]{64}$/.test(settings.signedManifestSha256??""),"SETTINGS_WITHOUT_DIGESTS");
 const signer=createHash("sha256").update(createPublicKey(signerKeyPem).export({type:"spki",format:"der"})).digest("hex");
 need(signer===settings.calendarSignerFingerprintSha256,"THIS_KEY_IS_"+signer+"_NOT_THE_ONE_IN_SETTINGS");
 const out=assembleCalendarSignature({signerKeyPem,calendarDraftSha256:settings.signedCalendarSha256,
  manifestSha256:settings.signedManifestSha256,excludedSignerFingerprints:[]});
 return Buffer.from(JSON.stringify({wire:out.wire})).toString("base64");
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{
  need(process.argv.length===4,"USAGE_SETTINGS_AND_KEY_FILE");
  console.log(approveCalendar({settings:JSON.parse(readFileSync(process.argv[2],"utf8")),signerKeyPem:readFileSync(process.argv[3],"utf8")}));
 }catch(e){console.error(/^UV022_[A-Za-z0-9_]+$/.test(e.message)?e.message:"UV022_CALENDAR_APPROVE_FAILED "+(e.code??""));process.exitCode=2}
}
