// Authentic B0062 schema, rollback-only disposable local PG16.
import {readLockedClosedEpochAuthority} from "../server/collection/closed-epoch-scope.mjs";
export async function probeCycleAuthorityHistory({client,assert,build,c1,c2}){
 if(process.env.GITHUB_ACTIONS!=="true"||process.env.PGPASSWORD!=="uv022_disposable_fixture_only"||process.env.DATABASE_URL||process.env.AERODATABOX_API_KEY||process.env.RAPIDAPI_KEY)throw Error("DISPOSABLE_CONTRACT_FIXTURE_ONLY");
 const q=(s,a=[])=>client.query(s,a),a="clean.adb_phase6_authorization",h="clean.uv022_cycle_authority_history_v39";
 const one=async(s,args=[])=>{const r=await q(s,args);assert.equal(r.rowCount,1);return r.rows[0]};
 await q("BEGIN");
 try{
  const old=await one("SELECT * FROM "+a+" WHERE singleton_key");
  for(const ddl of build(c1,c2))await q(ddl);
  const reject=async(fn,pattern)=>{await q("SAVEPOINT refusal");try{await assert.rejects(fn,pattern)}finally{await q("ROLLBACK TO SAVEPOINT refusal");await q("RELEASE SAVEPOINT refusal")}};
  const transition=(enabled=false)=>q("UPDATE "+a+" SET cycle_namespace=2,manifest_sha256=$1,calendar_hash=$2,authorization_id='UV022-C2-FIXTURE',authorized_at_utc=clock_timestamp(),revoked_at_utc=NULL,enabled=$3 WHERE singleton_key",[c2.manifestSha256,c2.calendarSha256,enabled]);
  await q("UPDATE "+a+" SET enabled=true,revoked_at_utc=NULL WHERE singleton_key");
  await reject(()=>transition(),/DISABLED_REVOKED_PREDECESSOR_REQUIRED/);
  await q("UPDATE "+a+" SET enabled=false,revoked_at_utc=clock_timestamp() WHERE singleton_key");
  const snapshot=(await one("SELECT to_jsonb(a) v FROM "+a+" a WHERE singleton_key")).v;
  await reject(()=>transition(true),/DISABLED_REVOKED_PREDECESSOR_REQUIRED/);
  await reject(()=>q("DELETE FROM "+a),/SINGLETON_REPLACEMENT/);
  await reject(()=>q("TRUNCATE "+a),/HISTORY_IMMUTABLE/);
  assert.equal((await one("SELECT count(*)::int n FROM "+h)).n,0);
  await q("SAVEPOINT lost_transition");await transition();
  assert.equal((await one("SELECT count(*)::int n FROM "+h)).n,1);
  await q("ROLLBACK TO SAVEPOINT lost_transition");await q("RELEASE SAVEPOINT lost_transition");
  assert.equal((await one("SELECT count(*)::int n FROM "+h)).n,0);
  assert.deepEqual((await one("SELECT to_jsonb(a) v FROM "+a+" a WHERE singleton_key")).v,snapshot);
  await transition();
  const archived=await one("SELECT * FROM "+h);
  assert.deepEqual(archived.authority_snapshot,snapshot);
  assert.equal(archived.manifest_sha256,c1.manifestSha256);
  assert.equal((await one("SELECT enabled FROM "+a)).enabled,false);
  const predecessor=await readLockedClosedEpochAuthority(client,{cycleNamespace:1,manifestSha256:c1.manifestSha256},c1.calendarSha256);
  assert.equal(predecessor.enabled,false);assert.equal(predecessor.enabled_count,0);assert(predecessor.revoked_at_utc instanceof Date);
  assert.equal((await readLockedClosedEpochAuthority(client,{cycleNamespace:2,manifestSha256:c2.manifestSha256},c2.calendarSha256)).enabled,false);
  await q("UPDATE "+a+" SET enabled=true WHERE singleton_key");
  assert.equal((await readLockedClosedEpochAuthority(client,{cycleNamespace:1,manifestSha256:c1.manifestSha256},c1.calendarSha256)).enabled,false);
  assert.equal((await readLockedClosedEpochAuthority(client,{cycleNamespace:2,manifestSha256:c2.manifestSha256},c2.calendarSha256)).enabled,true);
  await reject(()=>readLockedClosedEpochAuthority(client,{cycleNamespace:1,manifestSha256:c2.manifestSha256},c1.calendarSha256),/AUTHORITY_STATE_DRIFT/);
  await reject(()=>readLockedClosedEpochAuthority(client,{cycleNamespace:1,manifestSha256:c1.manifestSha256},c2.calendarSha256),/AUTHORITY_STATE_DRIFT/);
  await q("UPDATE "+a+" SET enabled=false WHERE singleton_key");
  await reject(()=>q("UPDATE "+h+" SET archived_at_utc=clock_timestamp()"),/HISTORY_IMMUTABLE/);
  await reject(()=>q("DELETE FROM "+h),/HISTORY_IMMUTABLE/);
  await reject(()=>q("TRUNCATE "+h),/HISTORY_IMMUTABLE/);
  await reject(()=>q("UPDATE "+a+" SET cycle_namespace=1,manifest_sha256=$1,calendar_hash=$2 WHERE singleton_key",[c1.manifestSha256,c1.calendarSha256]),/DISABLED_REVOKED_PREDECESSOR_REQUIRED/);
  assert.equal((await one("SELECT count(*)::int n FROM "+h)).n,1);
  assert.equal(old.manifest_sha256,c1.manifestSha256);
 }finally{await q("ROLLBACK")}
 assert.equal((await one("SELECT to_regclass($1) IS NULL missing",[h])).missing,true);
 assert.equal((await one("SELECT manifest_sha256 FROM "+a)).manifest_sha256,c1.manifestSha256);
 console.log("UV022_G11_G16_AUTHENTIC_AUTHORITY_HISTORY_ATOMIC_DISABLED_TRANSITION_ROLLBACK_PASS_NO_PROVIDER");
}
