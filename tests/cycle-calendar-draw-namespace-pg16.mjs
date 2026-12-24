// Real B0062 calendar/draw tables in disposable PG16 only. No production
// schema change. Explicit rollback even when a fixture assertion fails.
export async function probeCycleCalendarDrawNamespace({client,assert,build,c1,c2}){
 if(process.env.GITHUB_ACTIONS!=="true"||process.env.PGPASSWORD!=="uv022_disposable_fixture_only"||process.env.DATABASE_URL||process.env.AERODATABOX_API_KEY||process.env.RAPIDAPI_KEY)throw Error("DISPOSABLE_CONTRACT_FIXTURE_ONLY");
 const q=(s,a=[])=>client.query(s,a),calendar="clean.adb_phase6_calendar_day",draw="clean.adb_sampling_draw";
 const count=async(s,a=[])=>Number(Object.values((await q(s,a)).rows[0])[0]);
 await q("BEGIN");
 try{
  const oldCalendar=(await q("SELECT * FROM "+calendar+" ORDER BY run_day_index")).rows,oldDraw=(await q("SELECT * FROM "+draw+" ORDER BY draw_id")).rows;
  assert(oldCalendar.some(x=>x.run_day_index===1));assert(oldDraw.some(x=>x.run_day_index===1));
  for(const ddl of build(c1,c2))await q(ddl);
  assert.equal(await count("SELECT count(*) FROM information_schema.columns WHERE table_schema='clean' AND table_name IN ('adb_phase6_calendar_day','adb_sampling_draw') AND column_name='cycle_namespace' AND column_default IS NULL AND is_nullable='NO'"),2);
  const reject=async(fn,code)=>{await q("SAVEPOINT refusal");try{await assert.rejects(fn,e=>e.code===code)}finally{await q("ROLLBACK TO SAVEPOINT refusal");await q("RELEASE SAVEPOINT refusal")}};
  const addCalendar=(d,h)=>q("INSERT INTO "+calendar+"(cycle_namespace,run_day_index,budget_day_id,calendar_hash,config_hash,date_utc,utc_slot,time_class,window_shape,evaluation_partition,draw_type,slot_regions,anchor_icao,frozen_draw_seed,scheduled_start_utc,active_duration_minutes,frame_hash) SELECT 2,$1,budget_day_id,$2,config_hash,date_utc+60,utc_slot,time_class,window_shape,evaluation_partition,draw_type,slot_regions,anchor_icao,frozen_draw_seed,scheduled_start_utc+interval '60 days',active_duration_minutes,frame_hash FROM "+calendar+" WHERE cycle_namespace=1 AND run_day_index=1",[d,h]);
  const addDraw=d=>q("INSERT INTO "+draw+"(draw_id,cycle_namespace,run_day_index,slot_id,target_region,draw_type,selected_icao,frozen_draw_seed,adaptive_state_hash,probability_vector,airport_layer_design_probability,selected_at_utc) SELECT draw_id+1000000,2,$1,slot_id,target_region,draw_type,selected_icao,frozen_draw_seed,adaptive_state_hash,probability_vector,airport_layer_design_probability,selected_at_utc+interval '60 days' FROM "+draw+" WHERE cycle_namespace=1 AND run_day_index=1",[d]);
  await reject(()=>addDraw(1),"23503");
  await reject(()=>addCalendar(1,c1),"23514");
  await addCalendar(1,c2);await addDraw(1);
  // A legacy writer cannot silently default a successor draw into Cycle 1.
  await reject(()=>q("INSERT INTO "+draw+"(draw_id,run_day_index,slot_id,target_region,draw_type,selected_icao,frozen_draw_seed,adaptive_state_hash,probability_vector,airport_layer_design_probability,selected_at_utc) SELECT draw_id+2000000,run_day_index,slot_id,target_region,draw_type,selected_icao,frozen_draw_seed,adaptive_state_hash,probability_vector,airport_layer_design_probability,selected_at_utc FROM "+draw+" WHERE cycle_namespace=2 AND run_day_index=1"),"23502");
  await reject(()=>addCalendar(1,c2),"23505");
  await reject(()=>addDraw(1),"23505");
  assert.equal(await count("SELECT count(*) FROM "+calendar+" WHERE run_day_index=1"),2);
  assert.equal(await count("SELECT count(*) FROM "+draw+" WHERE cycle_namespace=2 AND run_day_index=1"),oldDraw.filter(x=>x.run_day_index===1).length);
  await reject(()=>q("DELETE FROM "+calendar+" WHERE cycle_namespace=2 AND run_day_index=1"),"23503");
  const omit=rows=>rows.map(({cycle_namespace,...r})=>r);
  assert.deepEqual(omit((await q("SELECT * FROM "+calendar+" WHERE cycle_namespace=1 ORDER BY run_day_index")).rows),oldCalendar);
  assert.deepEqual(omit((await q("SELECT * FROM "+draw+" WHERE cycle_namespace=1 ORDER BY draw_id")).rows),oldDraw);
 }finally{await q("ROLLBACK")}
 assert.equal(await count("SELECT count(*) FROM information_schema.columns WHERE table_schema='clean' AND table_name IN ('adb_phase6_calendar_day','adb_sampling_draw') AND column_name='cycle_namespace'"),0);
 console.log("UV022_G11_AUTHENTIC_B0062_CALENDAR_DRAW_NAMESPACE_ROLLBACK_FIXTURE_PASS_NO_PROVIDER");
}
