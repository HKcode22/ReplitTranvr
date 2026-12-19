import {test} from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
test("native history PG16 probe refuses execution outside the disposable CI scope",()=>{
 for(const env of [{},{GITHUB_ACTIONS:"true",UV022_DISPOSABLE_HISTORY_PROBE:"1",
  DATABASE_URL:"postgresql://invalid.invalid/production",ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0"}]){
  const result=spawnSync(process.execPath,["tests/history-native-pg16.mjs"],{env,encoding:"utf8"});
  assert.notEqual(result.status,0);assert.match(result.stderr,/UV022_HISTORY_DISPOSABLE_ONLY/);
 }
});
