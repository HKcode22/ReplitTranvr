import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {register} from "tsx/esm/api";

// The stage step runs under tsx, as in the workflow.
register();

const root=resolve(fileURLToPath(new URL("..",import.meta.url)));
const read=p=>JSON.parse(readFileSync(resolve(root,p),"utf8"));
const digest=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");

// Keys, frame reading and seed record here are test values only.
test("one owner run signs a postponed calendar that the stage step accepts",async t=>{
 // The stage runs on this branch only; that job has main's older stage checker.
 if(import.meta.url.includes("/.uv022-main/"))return t.skip("complete-main overlay: no staging package");
 const {makeKeys,findKeys,fingerprint,recalendar,signedSettings}=await import("../scripts/uv022-owner-recalendar.mjs");
 const {verifyCalendarApproval}=await import("../server/collection/cycle-switch.mjs");
 const {buildStage}=await import("../scripts/uv022-cycle-stage.mjs");
 const settings=read("config/phase6b/cycle-02/stage-settings.json");
 const geometry=read("config/phase6b/cycle-02/date-geometry-2027-01-06.json");
 const frame={...read("checkpoints-progress/2026-12-25/S223_CYCLE2_OWNER_FRAME_READBACK.json"),geometrySha256:digest(geometry)};
 const seed={...read("config/phase6b/cycle-02/prospective-seed-REVIEW_ONLY.json"),frozenGeometrySha256:digest(geometry),frameSha256:frame.frameSha256,asOfUtc:"2026-12-29T12:00:00.000Z"};
 frame.observedAtUtc="2026-12-29T11:00:00.000Z";
 const dir=mkdtempSync(join(tmpdir(),"uv022-recalendar-"));
 try{
  writeFileSync(join(dir,"frame.json"),JSON.stringify(frame));writeFileSync(join(dir,"seed.json"),JSON.stringify(seed));
  const made=makeKeys(join(dir,"keys"));
  assert.equal(findKeys([dir]).size,2);
  assert.throws(()=>makeKeys(join(dir,"keys")),/KEY_FILE_EXISTS/);
  const next={geometry:"config/phase6b/cycle-02/date-geometry-2027-01-06.json",frame:join(dir,"frame.json"),seed:join(dir,"seed.json")};
  const result=recalendar({root,settings:{...settings,next},witnessKeyPem:made["cycle-seed-witness"],signerKeyPem:made["cycle-calendar-signer"]});
  assert.ok(!JSON.stringify(result).includes("PRIVATE"));
  assert.notEqual(result.manifestSha256,settings.signedManifestSha256);
  assert.ok(Date.parse(result.firstRequestUtc)>=Date.parse("2027-01-04T08:00:00.000Z"),result.firstRequestUtc);
  writeFileSync(join(dir,"witness.json"),JSON.stringify({seed,witness:result.witness}));
  const updated=signedSettings({root,settings:{...settings,next},result,witnessPath:join(dir,"witness.json")});
  assert.equal(updated.next,undefined);
  const stage=buildStage({root,settings:updated,codeSha40:"a".repeat(40)});
  assert.equal(stage.costSha256,updated.signedCostSha256);
  assert.equal(stage.input.calendarDays[0].startUtc,"2027-01-06T00:00:00.000Z");
  const approved=verifyCalendarApproval(result.calendarSignature,stage.input,updated.calendarSignerFingerprintSha256);
  assert.equal(approved.signerFingerprintSha256,fingerprint(made["cycle-calendar-signer"]));
 }finally{rmSync(dir,{recursive:true,force:true})}
});

test("a key is found by what the file holds, not by its name",async()=>{
 const {mkdtempSync,writeFileSync,rmSync}=await import("node:fs"),{tmpdir}=await import("node:os"),{join}=await import("node:path");
 const {generateKeyPairSync}=await import("node:crypto"),{findKeys,fingerprint}=await import("../scripts/uv022-owner-recalendar.mjs");
 const d=mkdtempSync(join(tmpdir(),"uv022-find-"));
 try{
  const [a,b]=[0,1].map(()=>generateKeyPairSync("ed25519").privateKey.export({type:"pkcs8",format:"pem"}));
  writeFileSync(join(d,"witness"),a);writeFileSync(join(d,"cfg.json"),JSON.stringify({witnessKeyPem:b}));
  const found=findKeys([d]);
  assert.ok(found.has(fingerprint(a)));assert.ok(found.has(fingerprint(b)));
 }finally{rmSync(d,{recursive:true,force:true})}
});
