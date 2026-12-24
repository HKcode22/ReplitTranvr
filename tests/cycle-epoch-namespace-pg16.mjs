// Exercise the actual V0097/V0098 tables already installed in the existing
// authentic SQL CI. Roll back every candidate DDL and fixture data change.
// This tests database identity only; test bytes are NOT signed approvals.
export async function probeCycleEpochNamespace({client,assert,build,c1,c2,hash}){
 if(process.env.GITHUB_ACTIONS!=="true"||process.env.PGPASSWORD!=="uv022_disposable_fixture_only"||
 process.env.DATABASE_URL||process.env.AERODATABOX_API_KEY||process.env.RAPIDAPI_KEY)throw Error("DISPOSABLE_CONTRACT_FIXTURE_ONLY");
 const q=(s,a=[])=>client.query(s,a);
 const claim="phase6_private.signed_run_day_epoch_claim_v39",rev="phase6_private.signed_run_day_index_revision_v39";
 const scalar=async(s,a=[])=>Number(Object.values((await q(s,a)).rows[0])[0]);
 await q("BEGIN");
 try{
  const before=(await q("SELECT run_day_index,first_committed_at_utc FROM "+claim+" ORDER BY run_day_index")).rows;
  assert(before.some(x=>x.run_day_index===1));
  const oldRows=await scalar("SELECT count(*) FROM "+rev);
  for(const ddl of build(c1,c2))await q(ddl);
  assert.equal(await scalar("SELECT count(*) FROM information_schema.columns WHERE table_schema='phase6_private' AND table_name IN ('signed_run_day_epoch_claim_v39','signed_run_day_index_revision_v39') AND column_name='cycle_namespace' AND column_default IS NULL AND is_nullable='NO'"),2);
  assert.deepEqual((await q("SELECT run_day_index,first_committed_at_utc FROM "+claim+" WHERE cycle_namespace=1 ORDER BY run_day_index")).rows,before);
  assert.equal(await scalar("SELECT count(*) FROM "+rev+" WHERE cycle_namespace=1"),oldRows);
  const add=async(epoch,manifest,revision,prev,payload)=>{
   const bytes=Buffer.from(payload.repeat(128));
   await q("INSERT INTO "+rev+"(cycle_namespace,run_day_index,revision,previous_index_sha256,content_sha256,reviewed_code_sha,manifest_sha256,calendar_sha256,release_sha256,rights_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,payload_bytes,review_wire_bytes) VALUES($1,1,$2,$3,$4,$5,$6,$7,$8,$9,$10,clock_timestamp()-interval '1 second',clock_timestamp()+interval '1 hour',$11,$12)",[epoch,revision,prev,hash(bytes),"9".repeat(40),manifest,"b".repeat(64),"c".repeat(64),"d".repeat(64),"e".repeat(64),bytes,Buffer.alloc(128,65)]);
   return hash(bytes);
  };
  const reject=async(fn,code)=>{
   await q("SAVEPOINT refusal");
   try{await assert.rejects(fn,e=>e.code===code);}
   finally{await q("ROLLBACK TO SAVEPOINT refusal");await q("RELEASE SAVEPOINT refusal");}
  };
  await reject(()=>q("INSERT INTO "+claim+"(run_day_index) VALUES(1)"),"23502");
  // C2 day 1 has no C2 predecessor, despite C1 day 1 being present.
  await reject(()=>add(2,c2,2,"a".repeat(64),"x"),"P0001");
  const first=await add(2,c2,1,null,"x");
  assert.equal(await scalar("SELECT count(*) FROM "+claim+" WHERE run_day_index=1"),2);
  await reject(()=>add(2,c2,1,null,"z"),"23505");
  await reject(()=>add(2,c1,2,first,"z"),"P0001");
  await add(2,c2,2,first,"y");
  const {scopeSignedDayEpochQuery}=await import("../server/collection/signed-day.mjs");
  const scoped=(sql,args,cycle,manifest,opts)=>{const z=scopeSignedDayEpochQuery(sql,args,{cycleNamespace:cycle,manifestSha256:manifest},opts);return q(z.sql,z.params)};
  const head="SELECT manifest_sha256,revision FROM "+rev+" WHERE run_day_index=$1 ORDER BY revision DESC LIMIT 1";
  const c1Head=await scoped(head,[1],1,c1),c2Head=await scoped(head,[1],2,c2);
  assert.equal(c1Head.rows[0].manifest_sha256,c1);
  assert.deepEqual(c2Head.rows,[{manifest_sha256:c2,revision:2}]);
  assert.equal((await scoped(head,[1],2,c1)).rowCount,0);
  const prior="SELECT manifest_sha256,revision FROM "+rev+" WHERE run_day_index=$1 AND revision=$2";
  assert.deepEqual((await scoped(prior,[1,1],2,c2)).rows,[{manifest_sha256:c2,revision:1}]);
  const claims="SELECT run_day_index FROM "+claim+" WHERE run_day_index=$1";
  assert.equal((await scoped(claims,[1],1,c1,{claim:true})).rowCount,1);
  assert.equal((await scoped(claims,[1],2,c2,{claim:true})).rowCount,1);
  // The owner fixture deletes ONLY C2 test revisions. Durable C2 claim
  // survives and prevents re-genesis. C1 contents/claims are unchanged.
  await q("DELETE FROM "+rev+" WHERE cycle_namespace=2 AND run_day_index=1");
  await reject(()=>add(2,c2,1,null,"z"),"23505");
  assert.equal(await scalar("SELECT count(*) FROM "+rev+" WHERE cycle_namespace=1"),oldRows);
  assert.equal(await scalar("SELECT count(*) FROM "+claim+" WHERE run_day_index=1"),2);
  assert.equal(await scalar("SELECT has_table_privilege('phase6_private_frozen_publisher_v39','"+claim+"','INSERT')::int"),0);
  assert.equal(await scalar("SELECT has_table_privilege('phase6_private_frozen_publisher_v39','"+rev+"','DELETE')::int"),0);
 }finally{await q("ROLLBACK")}
 assert.equal(await scalar("SELECT count(*) FROM information_schema.columns WHERE table_schema='phase6_private' AND table_name='signed_run_day_epoch_claim_v39' AND column_name='cycle_namespace'"),0);
 console.log("UV022_G11_AUTHENTIC_V0097_NAMESPACE_ROLLBACK_FIXTURE_PASS_NO_PROVIDER");
}
