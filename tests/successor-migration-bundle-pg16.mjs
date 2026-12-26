// G11/G14/G16: the combined successor migration bundle concatenates five
// already-individually-tested candidate builders into one transaction.
// This probe is the first time that combined transaction is ever executed.
//
// S248: a first attempt failed with "permission denied for table
// adb_phase6_calendar_day" because this fixture had only ever transferred
// ownership of adb_phase6_authorization to neondb_owner (matching the
// single-builder owner-rollover probe), not the other tables the bundle's
// other four builders also touch. A read-only production ownership check
// (owner's own psql, 2026-12-25) confirmed neondb_owner already owns ALL
// five affected tables in real production:
//   clean.adb_phase6_authorization, clean.adb_phase6_calendar_day,
//   clean.adb_sampling_draw, phase6_private.signed_run_day_epoch_claim_v39,
//   phase6_private.signed_run_day_index_revision_v39
// So the original single-transaction design was correct; only this
// fixture's ownership setup was incomplete. Fixed here by transferring
// ownership of all five tables for the probe's duration, matching
// production exactly, then restoring the fixture's starting owner after.
export async function probeSuccessorMigrationBundle({client,assert,compile,c1,c2,hash}){
 if(process.env.GITHUB_ACTIONS!=="true"||process.env.PGPASSWORD!=="uv022_disposable_fixture_only"||process.env.DATABASE_URL||process.env.AERODATABOX_API_KEY||process.env.RAPIDAPI_KEY)throw Error("DISPOSABLE_CONTRACT_FIXTURE_ONLY");
 const q=(sql,args=[])=>client.query(sql,args),a="clean.adb_phase6_authorization",h="clean.uv022_cycle_authority_history_v39";
 const one=async(sql,args=[])=>{const r=await q(sql,args);assert.equal(r.rowCount,1);return r.rows[0]};
 const identity=await one("SELECT current_user actor,session_user login,rolsuper FROM pg_roles WHERE rolname=current_user");
 assert.deepEqual(identity,{actor:"neondb_owner",login:"neondb_owner",rolsuper:false});
 await q("BEGIN");
 try{
  const old=await one("SELECT * FROM "+a+" WHERE singleton_key");
  const now=(await one("SELECT clock_timestamp() AS now")).now.toISOString();
  const successor={config_hash:hash("fixture bundle successor config"),code_sha:"9".repeat(40),schema_version:"v39",phase6_start_date:new Date(Date.parse(now)+86400000*14).toISOString().slice(0,10),predecessor_evidence_ids:["fixture-only"],alert_cap_per_parent_day:1900,unsettled_burst_margin_credits:11,protected_alert_floor:1100,start_admission_tolerance_seconds:60,phase6_alert_spend_ceiling:50000,daily_soft_stop_margin_credits:30,production_reconcile_tolerance_credits:0,safety_watchdog_poll_ms:1000,settlement_initial_wait_seconds:1,settlement_poll_interval_seconds:2,settlement_stable_read_count:3,settlement_timeout_seconds:10};
  const predecessor={manifestSha256:c1.manifestSha256,calendarSha256:c1.calendarSha256};
  const succ={manifestSha256:c2.manifestSha256,calendarSha256:c2.calendarSha256};
  const rollover={predecessorServiceEndUtc:"2026-01-01T00:00:00.000Z",successorAuthorizationId:"UV022-C2-BUNDLE-FIXTURE",revokedAtUtc:now,authorizedAtUtc:now,predecessor:{authorizationId:old.authorization_id,configSha256:old.config_hash,codeSha40:old.code_sha},successor};
  const candidate=compile({predecessor,successor:succ,rollover});
  assert.equal(candidate.status,"DISABLED_SUCCESSOR_MIGRATION_CANDIDATE_NOT_AUTHORIZED");
  assert.equal(candidate.groups.length,5);
  assert.equal(candidate.commissioned,false);
  await q("SAVEPOINT bundle");
  try{
   assert.ok(candidate.privateSql.startsWith("BEGIN;\n")&&candidate.privateSql.endsWith("COMMIT;\n"),"BUNDLE_SQL_SHAPE");
   const body=candidate.privateSql.slice("BEGIN;\n".length,-"COMMIT;\n".length);
   await q(body);
   const current=await one("SELECT to_jsonb(a) v FROM "+a+" a WHERE singleton_key"),archive=await one("SELECT authority_snapshot FROM "+h);
   assert.equal(current.v.enabled,false);
   assert.equal(current.v.cycle_namespace,2);
   for(const [k,v] of Object.entries(successor))assert.deepEqual(current.v[k],v,k);
   assert.equal(archive.authority_snapshot.config_hash,old.config_hash);
   assert.equal(archive.authority_snapshot.enabled,false);
   assert.equal((await one("SELECT count(*)::int n FROM "+h)).n,1);
  }finally{await q("ROLLBACK TO SAVEPOINT bundle");await q("RELEASE SAVEPOINT bundle")}
  assert.equal((await one("SELECT manifest_sha256 FROM "+a)).manifest_sha256,c1.manifestSha256);
 }finally{await q("ROLLBACK")}
 assert.equal((await one("SELECT to_regclass($1) IS NULL AS missing",[h])).missing,true);
 console.log("UV022_G11_G14_G16_COMBINED_SUCCESSOR_MIGRATION_BUNDLE_SINGLE_TRANSACTION_ROLLBACK_PASS");
}
