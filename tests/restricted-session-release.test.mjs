import {test} from "node:test";
import assert from "node:assert/strict";
import {authorizeRestrictedRoleClientReuse,bindRestrictedRoleClientRelease} from "../server/collection/roles.mjs";
import {discardedTransaction} from "../server/collection/production.mjs";

test("S022: confirmed direct-role transactions can reuse the restricted session",()=>{
 const releases=[],client={release:reason=>releases.push(["first",reason])};
 const guarded=bindRestrictedRoleClientRelease(client,true);
 guarded.release();
 assert.deepEqual(releases,[["first",true]],"direct-role sessions remain destroy-by-default");
 client.release=reason=>releases.push(["second",reason]);
 bindRestrictedRoleClientRelease(client,true);
 authorizeRestrictedRoleClientReuse(client);
 guarded.release();
 assert.deepEqual(releases,[["first",true],["second",undefined]],"each checkout uses pg-pool's current release callback");
 client.release=reason=>releases.push(["third",reason]);
 bindRestrictedRoleClientRelease(client,true);
 guarded.release(true);
 assert.deepEqual(releases,[["first",true],["second",undefined],["third",true]]);
});

test("S022: switched roles are always destroyed even after acknowledged transactions",()=>{
 const releases=[],client={release:reason=>releases.push(reason)};
 bindRestrictedRoleClientRelease(client,false).release();
 assert.deepEqual(releases,[true]);
});

function transactionFixture({beginError=false,commitError=false,rollbackError=false,directRole=false}={}){
 const calls=[],releases=[];
 const client={
  query:async sql=>{
   calls.push(sql);
   if(sql==="BEGIN"&&beginError)throw Error("lost BEGIN acknowledgement");
   if(sql==="COMMIT"&&commitError)throw Error("lost COMMIT acknowledgement");
   if(sql==="ROLLBACK"&&rollbackError)throw Error("lost ROLLBACK acknowledgement");
   return {rowCount:0,rows:[]};
  },
  release:reason=>releases.push(reason)
 };
 if(directRole)bindRestrictedRoleClientRelease(client,true);
 return {pool:{connect:async()=>client},calls,releases};
}

test("confirmed COMMIT and rollback return a clean transaction to the pool",async()=>{
 const committed=transactionFixture({directRole:true});
 assert.equal(await discardedTransaction(committed.pool,"BEGIN",false,async()=>"committed"),"committed");
 assert.deepEqual(committed.calls,["BEGIN","COMMIT"]);
 assert.deepEqual(committed.releases,[undefined]);

 const rolledBack=transactionFixture({directRole:true});
 await assert.rejects(discardedTransaction(rolledBack.pool,"BEGIN",false,async()=>{throw Error("work failed")}),/work failed/);
 assert.deepEqual(rolledBack.calls,["BEGIN","ROLLBACK"]);
 assert.deepEqual(rolledBack.releases,[undefined]);

 const unmarked=transactionFixture();
 await discardedTransaction(unmarked.pool,"BEGIN",false,async()=>"unmarked");
 assert.deepEqual(unmarked.releases,[true],"unknown pool clients retain the conservative discard behavior");
});

test("uncertain terminal acknowledgements destroy the session without a second terminal command",async()=>{
 const commit=transactionFixture({commitError:true,directRole:true});
 await assert.rejects(discardedTransaction(commit.pool,"BEGIN",false,async()=>"write"),/lost COMMIT acknowledgement/);
 assert.deepEqual(commit.calls,["BEGIN","COMMIT"]);
 assert.deepEqual(commit.releases,[true]);

 const begin=transactionFixture({beginError:true,directRole:true});
 await assert.rejects(discardedTransaction(begin.pool,"BEGIN",false,async()=>"must not run"),/lost BEGIN acknowledgement/);
 assert.deepEqual(begin.calls,["BEGIN","ROLLBACK"]);
 assert.deepEqual(begin.releases,[undefined]);

 const rollback=transactionFixture({rollbackError:true,directRole:true});
 await assert.rejects(discardedTransaction(rollback.pool,"BEGIN",false,async()=>{throw Error("work failed")}),/work failed/);
 assert.deepEqual(rollback.calls,["BEGIN","ROLLBACK"]);
 assert.deepEqual(rollback.releases,[true]);
});
