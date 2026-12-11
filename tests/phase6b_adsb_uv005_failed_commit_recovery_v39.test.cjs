"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const {stateOf,newPassword}=require("../scripts/v39_phase6b_adsb_uv005_failed_commit_recovery_owner.cjs");
const roles=["writer","reader","expiry"].flatMap(x=>["phase6_adsb_"+x+"_v39","phase6_adsb_"+x+"_login_v39"]);
const tables=["adsb_live_scope_v39","adsb_live_expiry_receipt_v39"];
const functions=["admitted","commit","expire","finish","reserve","status","verify_commit","verify_finished","verify_reservation"].map(x=>"adsb_live_"+x+"_v39");
test("C008 only a completely absent V0128 catalog permits failed-commit recovery",()=>{
 assert.equal(stateOf([],[],[]),"ABSENT");
 assert.equal(stateOf(roles,tables,functions),"COMPLETE_NAMES_ONLY");
 for(const x of [[roles,[],[]],[[],tables,[]],[[],[],functions],[roles.slice(1),tables,functions],[roles,tables,[...functions,functions[0]]]])assert.equal(stateOf(...x),"MIXED_OR_UNEXPECTED");
 const s=fs.readFileSync("scripts/v39_phase6b_adsb_uv005_failed_commit_recovery_owner.cjs","utf8");
 assert.match(s,/if\(observed\.state!=="ABSENT"\)/);
 assert.ok(s.indexOf('stage="COMMIT_NEON_PLAINTEXT_SQL"')<s.indexOf('stage="ACTUAL_DISTINCT_ACTOR_READBACK"'));
 assert.ok(s.indexOf('stage="ACTUAL_DISTINCT_ACTOR_READBACK"')<s.indexOf('stage="EXACT_ORPHAN_SECRET_REPLACEMENT"'));
 assert.ok(!s.includes("SCRAM-SHA-256$"));
 assert.match(s,/hostname\.replace\(\/-pooler/);
 assert.ok(s.includes("PASSWORD '\"+password+\"'"));
 assert.match(newPassword(),/^[0-9a-f]{96}$/);assert.notEqual(newPassword(),newPassword());
});
