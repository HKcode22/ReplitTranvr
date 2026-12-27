import assert from "node:assert/strict";
import test from "node:test";
import {createHash,generateKeyPairSync} from "node:crypto";
import {approveCalendar} from "../scripts/uv022-owner-calendar-approve.mjs";
import {verifyCalendarApproval} from "../server/collection/cycle-switch.mjs";

const {privateKey,publicKey}=generateKeyPairSync("ed25519");
const signerKeyPem=privateKey.export({type:"pkcs8",format:"pem"});
const fingerprint=createHash("sha256").update(publicKey.export({type:"spki",format:"der"})).digest("hex");
const settings={signedCalendarSha256:"a".repeat(64),signedManifestSha256:"b".repeat(64),calendarSignerFingerprintSha256:fingerprint};
const input={calendarSha256:settings.signedCalendarSha256,manifestSha256:settings.signedManifestSha256};

test("the owner approval line is accepted by the switch-on check",()=>{
 const line=approveCalendar({settings,signerKeyPem});
 assert.equal(verifyCalendarApproval(line,input,fingerprint).signerFingerprintSha256,fingerprint);
 assert.ok(!Buffer.from(line,"base64").toString("utf8").includes("PRIVATE"));
 assert.throws(()=>verifyCalendarApproval(line,{...input,manifestSha256:"c".repeat(64)},fingerprint),/SIGNATURE_IS_FOR_ANOTHER_CALENDAR/);
});

test("another key, or settings without digests, is refused",()=>{
 const other=generateKeyPairSync("ed25519").privateKey.export({type:"pkcs8",format:"pem"});
 assert.throws(()=>approveCalendar({settings,signerKeyPem:other}),/NOT_THE_ONE_IN_SETTINGS/);
 assert.throws(()=>approveCalendar({settings:{...settings,signedCalendarSha256:undefined},signerKeyPem}),/SETTINGS_WITHOUT_DIGESTS/);
});
