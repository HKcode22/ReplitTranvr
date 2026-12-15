import {test} from "node:test";
import assert from "node:assert/strict";
import {writeClaimedCanonicalPreInTransaction} from "../server/collection/packet.mjs";
import {policy,scope,h} from "./packet-fixture.mjs";
const base=scope("T-6h");
const claim={taskId:"1",owner:"fixture-worker",generation:"1",packetSha256:h("packet")};
function mock({isolation="serializable",ro="off",late=false,existing=false}={}){
 const calls=[],issued=Date.parse(base.issuedAtUtc);
 const at=new Date(late?Date.parse(base.cutoffUtc):issued+1);
 const client={query:async sql=>{
  calls.push(sql);
  if(sql.startsWith("SELECT current_setting"))return {rowCount:1,rows:[{isolation,ro,at,tx:new Date(issued-1)}]};
  if(sql.startsWith("SELECT pg_advisory"))return {rowCount:1,rows:[{}]};
  if(sql.startsWith("WITH admitted"))return {rowCount:1,rows:[{ok:true,at}]};
  if(sql.startsWith("SELECT id FROM"))return {rowCount:existing?1:0,rows:existing?[{id:1}]:[]};
  throw Error("UNEXPECTED_MUTATION");
 }};
 return {calls,client};
}
const execute=f=>writeClaimedCanonicalPreInTransaction(f.client,{claim,scope:{...base,flightInstanceId:"leg:fixture"},policy,features:[]});
test("F026/F048: incorrect transaction, read-only checkout or elapsed cutoff cannot create an admission receipt",async()=>{
 for(const x of [{isolation:"read committed"},{ro:"on"},{late:true}]){
  const f=mock(x);await assert.rejects(execute(f),/SAME_LIVE_TRANSACTION/);assert.equal(f.calls.length,1);
 }
});
test("F026/F048: existing immutable flight/horizon refuses a second PRE even if retimed",async()=>{
 const f=mock({existing:true});await assert.rejects(execute(f),/EXISTING_PRE_NO_OVERWRITE/);assert.equal(f.calls.length,4);assert.ok(!f.calls.some(q=>q.startsWith("INSERT")));
});
