import test from "node:test";
import assert from "node:assert/strict";
import {loadPolicy,parsePolicy,licensedAllowed,planKeepsContents,licensedObservation} from "../server/collection/retention-policy.mjs";
import {loadExtendedParts} from "../server/collection/extended-features.mjs";
import {researchTableStatements} from "../scripts/uv022-owner-research-tables.mjs";
import {sortNotes,expireNotes} from "../scripts/uv022-notes-publish.mjs";

const policy=loadPolicy();
const extended=parsePolicy(Buffer.from(JSON.stringify({...policy,sha256:undefined,plan:{name:"X",extendedCaching:true,subscriptionEndUtc:"2027-06-01T00:00:00.000Z"}})));
const before=Date.parse("2027-01-01T00:00:00.000Z"),after=Date.parse("2027-07-01T00:00:00.000Z");

test("every input source and research table has a rights class",()=>{
 for(const part of loadExtendedParts())for(const f of part.features)assert.ok(policy.sources[f.source],"no class for "+f.source);
 for(const sql of researchTableStatements()){
  const m=/CREATE TABLE IF NOT EXISTS (\S+?)\(/.exec(sql);
  if(m)assert.ok(policy.tables[m[1]],"no class for "+m[1]);
 }
 assert.deepEqual(Object.entries(policy.tables).filter(([,c])=>c==="PROVIDER_CONTENTS").map(([t])=>t),["uv022_research.licensed_observation"]);
 for(const [name,s] of Object.entries(policy.sources))if(s.class==="INDEPENDENT")assert.ok(s.terms,"no terms for "+name);
});

test("the plan in force keeps no exact provider values",()=>{
 assert.equal(planKeepsContents(policy),false);
 assert.equal(licensedAllowed(policy,policy.sha256),false);
});

test("an extended plan needs the owner's approval and ends with the subscription",()=>{
 assert.equal(licensedAllowed(extended,extended.sha256,before),true);
 assert.equal(licensedAllowed(extended,policy.sha256,before),false);
 assert.equal(licensedAllowed(extended,undefined,before),false);
 assert.equal(licensedAllowed(extended,extended.sha256,after),false);
});

test("a licensed note is stored only when allowed",()=>{
 const note=JSON.stringify({kind:"licensed",releaseRowId:"11111111-1111-4111-8111-111111111111",horizon:"T-6h",
  researchExpiryUtc:"2028-01-01T00:00:00.000Z",policySha256:extended.sha256,observation:{origin_icao:"KBUF"}});
 const sort=extra=>sortNotes(note,{parts:loadExtendedParts(),approved:[],now:before,...extra});
 assert.equal(sort({policy:extended,licensedApproval:extended.sha256}).licensed.length,1);
 assert.equal(sort({policy:extended}).licensed.length,0);
 assert.equal(sort({}).licensed.length,0);
});

test("exact values are purged when the plan stops allowing them",async()=>{
 const run=async(p,now)=>{const seen=[];await expireNotes({query:async sql=>{seen.push(sql);return /to_regclass/.test(sql)?{rows:[{x:true}]}:{rowCount:0}}},p,now);
  return seen.find(s=>s.startsWith("DELETE FROM uv022_research.licensed_observation"))};
 assert.match(await run(extended,before),/WHERE research_expiry_utc/);
 assert.doesNotMatch(await run(extended,after),/WHERE/);
 assert.doesNotMatch(await run(policy,before),/WHERE/);
});

test("the observation takes only named values",()=>{
 const o=licensedObservation({number:"AB 1",status:"Expected",airline:{icao:"ABC",name:"Secret"},departure:{scheduledTime:{utc:"2027-01-06 01:00Z"},gate:"A1"},arrival:{},extra:"x"},
  {originIcao:"KBUF",destinationIcao:"bad"});
 assert.equal(o.scheduled_departure_utc,"2027-01-06T01:00:00.000Z");
 assert.equal(o.destination_icao,null);
 assert.ok(!JSON.stringify(o).includes("Secret"));
});
