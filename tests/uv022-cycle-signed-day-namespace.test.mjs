import {test} from "node:test";
import assert from "node:assert/strict";
import {scopeSignedDayEpochQuery as scope} from "../server/collection/signed-day.mjs";
const m="a".repeat(64),base="SELECT * FROM index_fixture WHERE run_day_index=$1 ORDER BY revision DESC LIMIT 1";
test("G11 exact C1/C2 index read uses cycle and manifest; legacy is unchanged",()=>{
 assert.deepEqual(scope(base,[1],{manifestSha256:m}),{sql:base,params:[1]});
 assert.deepEqual(scope(base,[1],{manifestSha256:m,cycleNamespace:2}),{sql:base.replace(" WHERE run_day_index=$1"," WHERE run_day_index=$1 AND cycle_namespace=$2 AND manifest_sha256=$3"),params:[1,2,m]});
 const prior=scope("SELECT * FROM index_fixture WHERE run_day_index=$1 AND revision=$2",[1,4],{manifestSha256:m,cycleNamespace:1});
 assert.match(prior.sql,/cycle_namespace=\$3 AND manifest_sha256=\$4/);
 assert.deepEqual(prior.params,[1,4,1,m]);
 const claim=scope("SELECT run_day_index FROM claim WHERE run_day_index=$1",[1],{manifestSha256:m,cycleNamespace:2},{claim:true});
 assert.deepEqual(claim.params,[1,2]);assert.doesNotMatch(claim.sql,/manifest_sha256/);
 for(const n of [0,3,"2",null])assert.throws(()=>scope(base,[1],{manifestSha256:m,cycleNamespace:n}),/CYCLE_NAMESPACE/);
});
