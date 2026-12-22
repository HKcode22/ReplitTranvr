import {test} from "node:test";
import assert from "node:assert/strict";
import {protectedRoleBoundSessionStatus} from "../server/collection/protected-runtime.mjs";

test("protected refused role never turns an otherwise clean independent session into global success",()=>{
 assert.equal(protectedRoleBoundSessionStatus("RUNTIME_SESSION_STOPPED",true),"RUNTIME_SESSION_STOPPED_WITH_CONFIGURATION_HOLD");
 assert.equal(protectedRoleBoundSessionStatus("NO_CONFIGURED_LANES",true),"RUNTIME_CONFIGURATION_HELD_NO_ACTIVE_LANES");
 assert.equal(protectedRoleBoundSessionStatus("RUNTIME_SESSION_STOPPED",false),"RUNTIME_SESSION_STOPPED");
});
test("protect existing incident, pre-start abort and independent role status",()=>{
 for(const status of ["RUNTIME_LANE_RECONCILIATION_REQUIRED","RUNTIME_SESSION_STOPPED_WITH_RETENTION_INCIDENT","RUNTIME_SESSION_STOPPED_WITH_EXECUTION_HOLD","RUNTIME_ABORTED_BEFORE_START_NO_WORK"]){
  assert.equal(protectedRoleBoundSessionStatus(status,true),status);
  assert.equal(protectedRoleBoundSessionStatus(status,false),status);
 }
});
