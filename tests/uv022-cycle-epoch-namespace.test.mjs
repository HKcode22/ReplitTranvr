import {test} from "node:test";
import assert from "node:assert/strict";
import {buildCycleEpochNamespaceCandidate} from "../scripts/uv022-cycle-epoch-namespace.mjs";
test("G11 private epoch DDL keeps C1 claims, scopes C2 and never embeds payload identity in permanent claims",()=>{
 const s=buildCycleEpochNamespaceCandidate("a".repeat(64),"b".repeat(64)).join("\n");
 assert.match(s,/ACCESS EXCLUSIVE MODE NOWAIT/);
 assert.match(s,/PRIMARY KEY \(cycle_namespace,run_day_index\)/);
 assert.match(s,/PRIMARY KEY \(cycle_namespace,run_day_index,revision\)/);
 assert.match(s,/cycle_namespace=NEW.cycle_namespace AND run_day_index=NEW.run_day_index/);
 assert.match(s,/INSERT INTO phase6_private.signed_run_day_epoch_claim_v39\(cycle_namespace,run_day_index\)/);
 assert.equal((s.match(/ALTER COLUMN cycle_namespace DROP DEFAULT/g)||[]).length,2);
 assert.doesNotMatch(s,/DROP TABLE|TRUNCATE|CASCADE|DISABLE TRIGGER|DELETE FROM|GRANT |COMMIT/);
});
test("G11 private epoch compiler refuses same, missing, invalid and injection manifest pins",()=>{
 const h="a".repeat(64);
 for(const b of [h,null,"x","' OR 1=1 --",{}, "A".repeat(64)])assert.throws(()=>buildCycleEpochNamespaceCandidate(h,b),/DISTINCT_REVIEWED_MANIFESTS/);
});
