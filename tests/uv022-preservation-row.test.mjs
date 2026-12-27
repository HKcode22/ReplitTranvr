import {test} from "node:test";
import assert from "node:assert/strict";
import {preservationRow,inspectPreservationRow,installPreservationRow} from "../server/collection/preservation-row.mjs";
import {researchDigest} from "../server/collection/packet.mjs";
import {setup,h} from "./packet-fixture.mjs";

const b64=x=>Buffer.from(JSON.stringify(x)).toString("base64");
const rules=()=>{const s=setup();return {...s,reviewSha256:researchDigest(s.review)}};
const input=over=>{
 const stored=rules();
 return {storedPolicyBase64:b64(stored),manifestSha256:h("manifest"),firstStartUtc:"2026-12-31T00:00:00.000Z",
  lastStartUtc:"2027-01-30T00:00:00.000Z",publication:{validDaysBeforeFirstStart:10,validDaysAfterLastStart:7},...over};
};
const expiry=rules().review.researchExpiryUtc;
const soon={firstStartUtc:new Date(Date.parse(expiry)-20*86400000).toISOString(),lastStartUtc:new Date(Date.parse(expiry)-10*86400000).toISOString()};

test("the row is the cycle's review and field rules, over the cycle's own window",()=>{
 const row=preservationRow(input(soon)),stored=rules();
 assert.equal(row.manifest_sha256,h("manifest"));assert.equal(row.policy_review_sha256,stored.reviewSha256);
 assert.equal(row.contract_sha256,stored.review.contractSha256);assert.equal(row.mapping_hours,23);
 assert.equal(Date.parse(row.valid_from_utc),Date.parse(soon.firstStartUtc)-10*86400000);
 assert.equal(Date.parse(row.valid_until_utc),Date.parse(soon.lastStartUtc)+7*86400000);
 assert.deepEqual(row.feature_bucket_limits,{dep_delta:4,wind_band:3,state_band:4});
 assert.deepEqual(row.label_bucket_limits,{delay_band:3});
});

test("a review for another cycle, or research retention that ends too early, is refused",()=>{
 assert.throws(()=>preservationRow(input({...soon,manifestSha256:h("another")})),/REVIEW_IS_FOR_ANOTHER_CYCLE/);
 assert.throws(()=>preservationRow(input({firstStartUtc:expiry,lastStartUtc:expiry})),/RESEARCH_RETENTION_ENDS_BEFORE_THE_CYCLE/);
 const again={...rules().review,manifestSha256:h("cycle3")};
 assert.equal(preservationRow(input({...soon,manifestSha256:h("cycle3"),cycleReviewBase64:b64(again)})).policy_review_sha256,researchDigest(again));
});

const fake=rows=>{const sql=[];return {sql,query:async(text,values)=>{sql.push(text);
 if(text.startsWith("INSERT")){const had=rows.length>0;if(!had)rows.push(Object.fromEntries(text.slice(text.indexOf("(")+1,text.indexOf(")")).split(",")
  .map((c,i)=>[c,c.endsWith("_limits")?JSON.parse(values[i]):c.endsWith("_utc")?new Date(values[i]):values[i]])));return {rowCount:had?0:1,rows:[]}}
 return {rows,rowCount:rows.length}}}};

test("the row is added once and never overwritten",async()=>{
 const row=preservationRow(input(soon)),rows=[],db=fake(rows);
 assert.equal((await inspectPreservationRow(db,row)).status,"ABSENT");
 assert.deepEqual(await installPreservationRow(db,row),{status:"MATCH",inserted:true});
 assert.deepEqual(await installPreservationRow(db,row),{status:"MATCH",inserted:false});
 rows[0].mapping_hours=1;
 assert.deepEqual(await inspectPreservationRow(db,row),{status:"DIFFERENT",differs:["mapping_hours"]});
 await assert.rejects(installPreservationRow(db,row),/A_DIFFERENT_ROW_EXISTS/);
 assert.ok(!db.sql.some(s=>/UPDATE|DELETE/.test(s)));
});
