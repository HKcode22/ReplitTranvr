// Actual V0108 + namespace + authority history, rollback-only PG16.
export async function probeCycleRetention({client,assert,build,c1,c2,buildNamespace,buildHistory,hash}){
 if(process.env.GITHUB_ACTIONS!=="true"||process.env.PGPASSWORD!=="uv022_disposable_fixture_only"||process.env.DATABASE_URL||process.env.AERODATABOX_API_KEY||process.env.RAPIDAPI_KEY)throw Error("DISPOSABLE_CONTRACT_FIXTURE_ONLY");
 const q=(s,a=[])=>client.query(s,a),a="clean.adb_phase6_authorization",h="clean.uv022_cycle_authority_history_v39",rev="phase6_private.signed_run_day_index_revision_v39",claim="phase6_private.signed_run_day_epoch_claim_v39";
 const one=async(s,args=[])=>{const r=await q(s,args);assert.equal(r.rowCount,1);return r.rows[0]};
 const get=async(m)=>(await one("SELECT clean.phase6_private_epoch_expiry_status_v39($1) AS v",[m])).v;
 await q("BEGIN");
 try{
  const ownerBefore=await one("SELECT p.proowner,p.proacl::text acl FROM pg_proc p WHERE p.oid='clean.phase6_private_epoch_expiry_sweep_v39(text,integer)'::regprocedure");
  for(const s of buildNamespace(c1.manifestSha256,c2.manifestSha256))await q(s);
  for(const s of buildHistory(c1,c2))await q(s);
  // Fixture owner can read the new history as the same original definer.
  // No grants to application actors; rolled back with all test changes.
  await q("ALTER TABLE "+h+" OWNER TO neondb_owner");
  for(const s of build(c1,c2))await q(s);
  assert.deepEqual(await one("SELECT p.proowner,p.proacl::text acl FROM pg_proc p WHERE p.oid='clean.phase6_private_epoch_expiry_sweep_v39(text,integer)'::regprocedure"),ownerBefore);
  assert.equal((await get(c1.manifestSha256)).providerCalls,0);
  const reject=async(fn,re)=>{await q("SAVEPOINT refuse");try{await assert.rejects(fn,re)}finally{await q("ROLLBACK TO SAVEPOINT refuse");await q("RELEASE SAVEPOINT refuse")}};
  await reject(()=>get(c2.manifestSha256),/MANIFEST_MISMATCH/);
  await q("UPDATE "+a+" SET enabled=false,revoked_at_utc=clock_timestamp() WHERE singleton_key");
  await q("UPDATE "+a+" SET cycle_namespace=2,manifest_sha256=$1,calendar_hash=$2,authorization_id='UV022-C2-RETENTION-FIXTURE',authorized_at_utc=clock_timestamp(),revoked_at_utc=NULL,enabled=false WHERE singleton_key",[c2.manifestSha256,c2.calendarSha256]);
  const before=(await q("SELECT cycle_namespace,run_day_index,first_committed_at_utc FROM "+claim+" ORDER BY cycle_namespace,run_day_index")).rows;
  const original=await one("SELECT run_day_index FROM "+rev+" WHERE cycle_namespace=1 ORDER BY run_day_index LIMIT 1");
  const bytes=Buffer.alloc(128,75);
  await q("INSERT INTO "+rev+"(cycle_namespace,run_day_index,revision,previous_index_sha256,content_sha256,reviewed_code_sha,manifest_sha256,calendar_sha256,release_sha256,rights_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,payload_bytes,review_wire_bytes) VALUES(2,$1,1,NULL,$2,$3,$4,$5,$6,$7,$8,clock_timestamp()-interval '1 second',clock_timestamp()+interval '1 hour',$9,$10)",[original.run_day_index,hash(bytes),"9".repeat(40),c2.manifestSha256,c2.calendarSha256,"c".repeat(64),"d".repeat(64),"e".repeat(64),bytes,Buffer.alloc(128,65)]);
  const allClaims=(await q("SELECT cycle_namespace,run_day_index,first_committed_at_utc FROM "+claim+" ORDER BY cycle_namespace,run_day_index")).rows;
  assert.equal(allClaims.length,before.length+1);
  const c1Status=await get(c1.manifestSha256),c2Status=await get(c2.manifestSha256);
  assert.equal(c1Status.claims,allClaims.length);assert.equal(c2Status.claims,allClaims.length);
  await reject(()=>get(hash("foreign unauthorized manifest")),/MANIFEST_MISMATCH/);
  // Force the existing C1 head due in the isolated fixture, not live data.
  // The immutable UPDATE guard must remain intact: instead wait on an
  // authentic C1 already-due head if one exists, otherwise verify a
  // zero-work sweep on the target scope. The other namespace is untouched.
  const c2Before=await one("SELECT count(*)::int n FROM "+rev+" WHERE cycle_namespace=2");
  const stop=await one("SELECT EXISTS(SELECT 1 FROM clean.adb_incident_stop WHERE cause='deletion' AND NOT resolved) blocked");
  if(!stop.blocked){
   // No commit: actual native due-only function, with same-day C2 peer.
   const v=(await one("SELECT clean.phase6_private_epoch_expiry_sweep_v39($1,1) AS v",[c1.manifestSha256])).v;
   assert.equal(v.providerCalls,0);assert.equal(v.claimsPreserved,allClaims.length);
  }else await reject(()=>one("SELECT clean.phase6_private_epoch_expiry_sweep_v39($1,1) AS v",[c1.manifestSha256]),/DELETION_STOP/);
  assert.deepEqual(await one("SELECT count(*)::int n FROM "+rev+" WHERE cycle_namespace=2"),c2Before);
  assert.deepEqual((await q("SELECT cycle_namespace,run_day_index,first_committed_at_utc FROM "+claim+" ORDER BY cycle_namespace,run_day_index")).rows,allClaims);
 }finally{await q("ROLLBACK")}
 console.log("UV022_G11_G16_NATIVE_ARCHIVED_RETENTION_SCOPE_AND_CROSS_CYCLE_CLAIMS_PASS_NO_PROVIDER");
}
