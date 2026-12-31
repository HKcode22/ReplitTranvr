import {readFileSync} from "node:fs";
import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {compareRoleRefresh,committedCycleManifests,committedCycleSourceEnds} from "../scripts/uv022-owner-identical-role-refresh.mjs";
const code="a".repeat(40),next="b".repeat(40),now=Date.parse("2026-12-25T00:00:00Z");
const mk=()=>{
 const roles=Object.fromEntries(["WITNESS",...Array.from({length:14},(_,i)=>"ROLE"+i)].map(name=>[name,{actor:name,functions:[{bodySha256:"d".repeat(64)}]}]));
 const old={schema:"v39.uv022.protected-role-plan.v1",reviewedCodeSha:code,roles,sourceLimits:{rightsNotAfterUtc:"2026-12-27T04:00:00.000Z"}};
 const fresh={...structuredClone(old),reviewedCodeSha:next},raw=Buffer.from(JSON.stringify(old)),accepted={code,planSha256:createHash("sha256").update(raw).digest("hex")};
 const e={schema:"uv022.role-plan-candidate-review-evidence.v1",releaseSha:next,reviewCandidateUsable:true,lanes:{all:true},providerCalls:0,databaseWrites:0,ownerApprovalGranted:false,independentCatalogReviewerApproval:false,secretValuesPrinted:false,sourceAccessNotAfter:old.sourceLimits.rightsNotAfterUtc,actorEvidence:Object.fromEntries(Object.keys(roles).map(k=>[k,{reviewCandidateUsable:true}]))};
 return {fresh,raw,accepted,e};
};
test("G17 only exact identical prior contracts can refresh code pin",()=>{
 const x=mk(),verify=(f=x.fresh,e=x.e,at=now)=>compareRoleRefresh(x.raw,Buffer.from(JSON.stringify(f)),e,next,x.accepted,at);
 assert.equal(verify().roles,15);assert.equal(verify().paidGo,false);
 const changed=structuredClone(x.fresh);changed.roles.WITNESS.functions[0].bodySha256="e".repeat(64);
 assert.throws(()=>verify(changed),/MATERIAL_CONTRACT_DRIFT/);
 assert.throws(()=>verify({...x.fresh,sourceLimits:{...x.fresh.sourceLimits,rightsNotAfterUtc:"2027-01-01T00:00:00.000Z"}}),/RIGHTS_REBASE_SCOPE/);
 assert.throws(()=>verify(x.fresh,{...x.e,providerCalls:1}),/EVIDENCE_SCOPE/);
 assert.throws(()=>verify(x.fresh,{...x.e,actorEvidence:{...x.e.actorEvidence,WITNESS:{reviewCandidateUsable:false}}}),/ACTOR_EVIDENCE/);
 assert.throws(()=>verify(x.fresh,x.e,Date.parse("2026-12-27T04:00:00Z")),/EXPIRED_EXISTING_SCOPE/);
 assert.throws(()=>compareRoleRefresh(x.raw,Buffer.from(JSON.stringify(x.fresh)),x.e,next,{...x.accepted,planSha256:"0".repeat(64)},now),/BASELINE_PIN/);
});
test("G17 owner identical refresh shell syntax",()=>assert.equal(spawnSync("bash",["-n","scripts/uv022-owner-identical-role-refresh.sh"]).status,0));

test("S275 the only permitted contract change is the exact pinned rights-end rebase (Cycle 1 end to Cycle 2 end)",()=>{
 const x=mk(),to="2027-02-14T06:00:00.000Z",from="2026-12-27T04:00:00.000Z";
 const accepted={...x.accepted,rightsRebase:{from,to}};
 const fresh={...x.fresh,sourceLimits:{...x.fresh.sourceLimits,rightsNotAfterUtc:to}},e={...x.e,sourceAccessNotAfter:to};
 const run=(f,ev,acc=accepted)=>compareRoleRefresh(x.raw,Buffer.from(JSON.stringify(f)),ev,next,acc,now);
 assert.equal(run(fresh,e).roles,15);
 // other end dates, no pin, or any other drift riding along are refused
 assert.throws(()=>run({...fresh,sourceLimits:{rightsNotAfterUtc:"2027-02-14T06:00:01.000Z"}},{...e,sourceAccessNotAfter:"2027-02-14T06:00:01.000Z"}),/RIGHTS_REBASE_SCOPE/);
 assert.throws(()=>run(fresh,e,x.accepted),/RIGHTS_REBASE_SCOPE/);
 const drift=structuredClone(fresh);drift.roles.WITNESS.functions[0].bodySha256="e".repeat(64);
 assert.throws(()=>run(drift,e),/MATERIAL_CONTRACT_DRIFT/);
});

test("a cycle change may move only the manifest digest, only to a committed cycle",()=>{
 const x=mk(),first="1".repeat(64),next2="2".repeat(64);
 const old=JSON.parse(x.raw);old.sourceLimits.manifestSha256=first;
 const raw=Buffer.from(JSON.stringify(old)),accepted={code,planSha256:createHash("sha256").update(raw).digest("hex"),cycleManifests:[next2]};
 const fresh={...x.fresh,sourceLimits:{...x.fresh.sourceLimits,manifestSha256:next2}};
 const run=(f,acc=accepted)=>compareRoleRefresh(raw,Buffer.from(JSON.stringify(f)),x.e,next,acc,now);
 assert.equal(run(fresh).roles,15);
 assert.throws(()=>run(fresh,{...accepted,cycleManifests:[]}),/MATERIAL_CONTRACT_DRIFT/);
 assert.throws(()=>run({...fresh,sourceLimits:{...fresh.sourceLimits,manifestSha256:"3".repeat(64)}}),/MATERIAL_CONTRACT_DRIFT/);
 assert.ok(committedCycleManifests(new URL("..",import.meta.url).pathname).includes(JSON.parse(readFileSync(new URL("../config/phase6b/cycle-02/stage-settings.json",import.meta.url))).signedManifestSha256));
});

test("source access must reach the cycle's own last service end, and may move only there",()=>{
 const x=mk(),manifest="2".repeat(64),end="2027-02-18T06:00:00.000Z";
 const old=JSON.parse(x.raw);old.sourceLimits.manifestSha256="1".repeat(64);
 const raw=Buffer.from(JSON.stringify(old)),oldEnd=old.sourceLimits.rightsNotAfterUtc;
 const accepted={code,planSha256:createHash("sha256").update(raw).digest("hex"),cycleManifests:[manifest],cycleSourceEnds:{[manifest]:end}};
 const run=(rightsNotAfterUtc,acc=accepted)=>compareRoleRefresh(raw,Buffer.from(JSON.stringify({...x.fresh,sourceLimits:{...x.fresh.sourceLimits,manifestSha256:manifest,rightsNotAfterUtc}})),{...x.e,sourceAccessNotAfter:rightsNotAfterUtc},next,acc,now);
 assert.equal(run(end).roles,15);
 assert.throws(()=>run(oldEnd),Date.parse(oldEnd)<Date.parse(end)?/SOURCE_ACCESS_ENDS_BEFORE_THE_CYCLE/:/RIGHTS_REBASE_SCOPE/);
 assert.throws(()=>run("2027-02-19T06:00:00.000Z"),/RIGHTS_REBASE_SCOPE/);
 assert.throws(()=>run(end,{...accepted,cycleSourceEnds:{}}),/RIGHTS_REBASE_SCOPE/);
 const ends=committedCycleSourceEnds(new URL("..",import.meta.url).pathname);
 const two=JSON.parse(readFileSync(new URL("../config/phase6b/cycle-02/stage-settings.json",import.meta.url)));
 const days=JSON.parse(readFileSync(new URL("../"+two.geometry,import.meta.url))).days;
 // Three days past the last service end, for the final day's outcomes.
 assert.equal(Date.parse(ends[two.signedManifestSha256]),Date.parse(days.at(-1).conservativeEndUtc)+72*3600000);
});

test("the source access period may change only to the committed setting",()=>{
 const x=mk(),before=JSON.parse(x.raw);before.sourceLimits.sourceAccessSeconds=3600;
 const raw=Buffer.from(JSON.stringify(before)),pinned={code,planSha256:createHash("sha256").update(raw).digest("hex")},accepted={...pinned,sourceAccessSeconds:82800};
 const run=(n,acc)=>compareRoleRefresh(raw,Buffer.from(JSON.stringify({...x.fresh,sourceLimits:{...x.fresh.sourceLimits,sourceAccessSeconds:n}})),x.e,next,acc,now);
 assert.equal(run(82800,accepted).roles,15);
 assert.throws(()=>run(82801,accepted),/MATERIAL_CONTRACT_DRIFT/);
 assert.throws(()=>run(82800,pinned),/MATERIAL_CONTRACT_DRIFT/);
});

test("the one reviewed function change is accepted, and no other fingerprint",()=>{
 const x=mk(),from="d".repeat(64),to="f".repeat(64);
 const accepted={...x.accepted,bodyRebase:{role:"ROLE0",from,to}};
 const run=(body,role="ROLE0",acc=accepted)=>{const f=structuredClone(x.fresh);f.roles[role].functions[0].bodySha256=body;
  return compareRoleRefresh(x.raw,Buffer.from(JSON.stringify(f)),x.e,next,acc,now)};
 assert.equal(run(to).roles,15);
 assert.throws(()=>run("e".repeat(64)),/MATERIAL_CONTRACT_DRIFT/);
 assert.throws(()=>run(to,"ROLE1"),/MATERIAL_CONTRACT_DRIFT/);
 assert.throws(()=>run(to,"ROLE0",x.accepted),/MATERIAL_CONTRACT_DRIFT/);
});
