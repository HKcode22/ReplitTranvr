import {test} from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
test("C+D: density probe refuses non-disposable configuration before opening a pool",()=>{
 const cases=[
  {},
  {GITHUB_ACTIONS:"true",UV022_DISPOSABLE_QUEUE_PROBE:"1",DATABASE_URL:"postgresql://private:secret@example.org/db",ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0"},
  {GITHUB_ACTIONS:"true",UV022_DISPOSABLE_QUEUE_PROBE:"1",DATABASE_URL:"postgresql://postgres:postgres@localhost:5432/neondb?sslmode=disable",ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",AERODATABOX_API_KEY:"secret"}
 ];
 for(const env of cases){
  const out=spawnSync(process.execPath,["tests/stage14-queue-density-pg16.mjs"],{encoding:"utf8",env});
  assert.notEqual(out.status,0);assert.match(out.stderr,/UV022_QUEUE_PROBE_DISPOSABLE_ONLY/);
  assert.ok(!out.stderr.includes("secret")&&!out.stderr.includes("example.org"));
 }
});
