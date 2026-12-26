// Actual non-superuser table-owner login; disposable fixture only.
// Fixture admin setup transfers ownership solely in isolated CI and restores it.
export async function probeOwnerRollover({client,assert,buildHistory,buildRollover,c1,c2,hash}){
 if(process.env.GITHUB_ACTIONS!=="true"||process.env.PGPASSWORD!=="uv022_disposable_fixture_only"||process.env.DATABASE_URL||process.env.AERODATABOX_API_KEY||process.env.RAPIDAPI_KEY)throw Error("DISPOSABLE_CONTRACT_FIXTURE_ONLY");
 const q=(sql,args=[])=>client.query(sql,args),a="clean.adb_phase6_authorization",h="clean.uv022_cycle_authority_history_v39";
 const one=async(sql,args=[])=>{const r=await q(sql,args);assert.equal(r.rowCount,1);return r.rows[0]};
 await q("BEGIN");
 try{
  const identity=await one("SELECT current_user actor,session_user login,rolsuper FROM pg_roles WHERE rolname=current_user");
  assert.deepEqual(identity,{actor:"neondb_owner",login:"neondb_owner",rolsuper:false});
  const old=await one("SELECT * FROM "+a+" WHERE singleton_key");
  for(const sql of buildHistory(c1,c2))await q(sql);
  const now=(await one("SELECT clock_timestamp() AS now")).now.toISOString();
  const successor={config_hash:hash("fixture successor config"),code_sha:"8".repeat(40),schema_version:"v39",phase6_start_date:new Date(Date.parse(now)+86400000*14).toISOString().slice(0,10),predecessor_evidence_ids:["fixture-only"],alert_cap_per_parent_day:1900,unsettled_burst_margin_credits:11,protected_alert_floor:1100,start_admission_tolerance_seconds:60,phase6_alert_spend_ceiling:50000,daily_soft_stop_margin_credits:30,production_reconcile_tolerance_credits:0,safety_watchdog_poll_ms:1000,settlement_initial_wait_seconds:1,settlement_poll_interval_seconds:2,settlement_stable_read_count:3,settlement_timeout_seconds:10};
  const input={predecessorServiceEndUtc:"2026-01-01T00:00:00.000Z",successorAuthorizationId:"UV022-C2-OWNER-FIXTURE",revokedAtUtc:now,authorizedAtUtc:now,predecessor:{authorizationId:old.authorization_id,configSha256:old.config_hash,codeSha40:old.code_sha},successor};
  const run=async x=>{for(const sql of buildRollover(c1,c2,x))await q(sql)};
  const reject=async(x,re)=>{await q("SAVEPOINT hold");try{await assert.rejects(run(x),re)}finally{await q("ROLLBACK TO SAVEPOINT hold");await q("RELEASE SAVEPOINT hold")}};
  await reject({...input,predecessor:{...input.predecessor,configSha256:hash("wrong config")}},/PREDECESSOR_NOT_DISABLED/);
  await q("SAVEPOINT transition");await run(input);
  const current=await one("SELECT to_jsonb(a) v FROM "+a+" a WHERE singleton_key"),archive=await one("SELECT authority_snapshot FROM "+h);
  assert.equal(current.v.enabled,false);assert.equal(current.v.cycle_namespace,2);
  for(const [k,v] of Object.entries(successor))assert.deepEqual(current.v[k],v,k);
  assert.equal(archive.authority_snapshot.config_hash,old.config_hash);assert.equal(archive.authority_snapshot.code_sha,old.code_sha);assert.equal(archive.authority_snapshot.enabled,false);
  await q("ROLLBACK TO SAVEPOINT transition");await q("RELEASE SAVEPOINT transition");
  assert.equal((await one("SELECT count(*)::int n FROM "+h)).n,0);
  assert.equal((await one("SELECT manifest_sha256 FROM "+a)).manifest_sha256,c1.manifestSha256);
  await run(input);
  assert.equal((await one("SELECT count(*)::int n FROM "+h)).n,1);
 }finally{await q("ROLLBACK")}
 assert.equal((await one("SELECT to_regclass($1) IS NULL AS missing",[h])).missing,true);
 console.log("UV022_F018_NON_SUPERUSER_OWNER_ROLLOVER_FULL_SUCCESSOR_FIELDS_ROLLBACK_PASS");
}
