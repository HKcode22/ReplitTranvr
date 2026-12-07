import {commissionP5EarlyDrawOnce,EARLY_DRAW_COMMISSION_APPROVAL} from "../scripts/v39_phase5_early_draw_credential_owner_once";
import {verifyP5EarlyDrawReadonlyAcl,readP5EarlyDrawSelection} from "../scripts/v39_phase5_github_six_slot_early_draw_owner_v39";
/**
 * Disposable CI PostgreSQL16 only. Never run against an owner/live database.
 * Sets up a minimal authentic B0062 calendar/frame/authorization, then uses
 * the production early draw writer against actual serializable SQL/constraints.
 */
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import {readP6NonpaidCalendarSnapshot} from "../scripts/v39_phase6_nonpaid_source_day_github_runtime_v39.mjs";
import { Pool } from "pg";
import {
  commitEarlyPhase5Draw, type EarlyDrawOwnerPins,
} from "../server/lib/disruption/phase5EarlyAdaptiveDrawOwner_v39";
import { readCommittedP5DayCandidateGrid } from
 "../server/lib/disruption/phase5CommittedDayGridReadonly_v39";
import type { P5CommittedDayReadonlyScope } from
 "../server/lib/disruption/phase5CommittedDayGridReadonly_v39";

const URL="postgresql://postgres:postgres@localhost:5432/v39_ci?sslmode=disable";
const enabled=process.env.V39_P5_PG16_INTEGRATION==="1";
const suite=enabled?describe:describe.skip;
const hex=(c:string)=>c.repeat(64);
const pins:EarlyDrawOwnerPins={
  runDayIndex:1,
  expectedManifestSha256:hex("a"),expectedCalendarHash:hex("b"),
  expectedConfigHash:hex("c"),expectedFrameHash:hex("d"),
  phase5FreezeApproved:true,githubOnlyApproved:true,
};
suite("Phase5 atomic early writer on disposable B0062 PostgreSQL16 ONLY",()=>{
  let db:Pool;
  let drawDb:Pool;
  let serviceStart:string;
  beforeAll(async()=>{
    if(process.env.DATABASE_URL!==URL || process.env.GITHUB_ACTIONS!=="true" ||
       process.env.V39_P5_PG16_INTEGRATION!=="1")
      throw Error("REFUSED_NON_DISPOSABLE_REAL_PG16");
    db=new Pool({connectionString:URL,max:3});
    // Real PG16 owner + in-memory secret driver. Never use GitHub secrets in CI.
    const main="a".repeat(40),secrets=new Map<string,string>();
    const env={GITHUB_ACTIONS:"true",DATABASE_URL:URL,P5_EARLY_DRAW_COMMISSION_DISPOSABLE:"1",
      P5_EARLY_DRAW_COMMISSION_APPROVAL:EARLY_DRAW_COMMISSION_APPROVAL,P5_EARLY_DRAW_COMMISSION_MAIN:main,
      ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",V39_PHASE6_OWNER_APPROVED:"0"};
    const driver={mainSha:async()=>main,names:async()=>[...secrets.keys()],
      set:async(n:string,v:string)=>{secrets.set(n,v);},remove:async(n:string)=>{secrets.delete(n);}};
    const verify=async(url:string,role:string,database:string)=>{
      const scoped=new Pool({connectionString:url,max:1});
      try{return await verifyP5EarlyDrawReadonlyAcl(scoped,role,database);}finally{await scoped.end();}
    };
    let writes=0;
    await expect(commissionP5EarlyDrawOnce(db,{...driver,set:async(n,v)=>{
      await driver.set(n,v);if(++writes===2)throw Error("CI_SECOND_SECRET_FAILURE");
    }},env,verify)).rejects.toThrow("CI_SECOND_SECRET_FAILURE");
    expect(secrets.size).toBe(0);
    expect((await db.query("SELECT count(*)::int n FROM pg_roles WHERE rolname='phase5_early_draw_prod20261115'")).rows[0].n).toBe(0);
    const commissioned=await commissionP5EarlyDrawOnce(db,driver,env,verify);
    expect(commissioned).toMatchObject({status:"EARLY_DRAW_LOGIN_AND_TWO_SECRETS_COMMISSIONED_NO_GO",
      newLoginCount:1,authenticatedScopedLogin:true,drawRowsWritten:0,providerCalls:0,phase6PaidGo:false});
    expect(secrets.size).toBe(2);
    expect((await db.query("SELECT count(*)::int n FROM clean.adb_sampling_draw")).rows[0].n).toBe(0);
    await expect(commissionP5EarlyDrawOnce(db,driver,env,verify)).rejects.toThrow("SECRET_ALREADY_EXISTS");
    await expect(commissionP5EarlyDrawOnce(db,{...driver,names:async()=>[]},env,verify)).rejects.toThrow("EXISTING_DRAW_LOGIN");
    drawDb=new Pool({connectionString:secrets.get("V39_P5_EARLY_DRAW_DATABASE_URL"),max:2});
    console.log("P5_EARLY_DRAW_REAL_PG16_CREDENTIAL_ONLY_ROLLBACK_DUPLICATE_ACL_PASS");
    const today=await db.query("SELECT clock_timestamp() AS now");
    serviceStart=new Date(new Date(today.rows[0].now).getTime()+28*3_600_000)
      .toISOString();
    await db.query(
      `INSERT INTO clean.adb_phase6_authorization
        (authorization_id,manifest_sha256,calendar_hash,config_hash,code_sha,
         schema_version,phase6_start_date,alert_cap_per_parent_day,
         unsettled_burst_margin_credits,protected_alert_floor,enabled,
         predecessor_evidence_ids)
        VALUES ('CI-P5-EARLY', $1,$2,$3,$4,'v39',
                $5::date,1900,10,1000,true,'["ci-only"]'::jsonb)`,
      [pins.expectedManifestSha256,pins.expectedCalendarHash,pins.expectedConfigHash,
       "e".repeat(40),serviceStart.slice(0,10)],
    );
    await db.query(
      `INSERT INTO clean.adb_sampling_frame_registry
          (registry_key,active_frame_version,frame_hash)
        VALUES ('ACTIVE','ci-phase5', $1)`,
      [pins.expectedFrameHash],
    );
    const frame:[
      string,string,string
    ][] = [
      ["WSSS","HUB","ASIA"],
      ["OMAA","MID","MIDDLE_EAST"],
      ["SKBO","MID","SOUTH_AMERICA"],
      ["KGPT","REGIONAL","NORTH_AMERICA"],
      ["OMDB","MID","MIDDLE_EAST"],
      ["KDEC","REGIONAL","NORTH_AMERICA"],
    ];
    for(const [icao,tier,region] of frame){
      await db.query(
        `INSERT INTO clean.adb_sampling_frame
          (icao,tier,tier_source,traffic_prior,region,feed_schedule,
           feed_live,feed_adsb,pre_eligible,post_eligible,in_frame,
           frame_version,frame_hash)
         VALUES ($1,$2,'curated',10,$3,true,true,false,true,true,true,
                 'ci-phase5',$4)`,
        [icao,tier,region,pins.expectedFrameHash],
      );
    }
    await db.query(
      `INSERT INTO clean.adb_phase6_calendar_day
          (run_day_index,budget_day_id,calendar_hash,config_hash,date_utc,
           utc_slot,time_class,window_shape,evaluation_partition,draw_type,
           slot_regions,anchor_icao,pair_airport_set,frozen_draw_seed,
           scheduled_start_utc,active_duration_minutes,frame_hash)
        VALUES (1,'P6D01',$1,$2,$3::date,'CI','CI','4h','CI','NEW_TEMPLATE',
         $4::jsonb,'WSSS',NULL,'ci-phase5-seed',$5::timestamptz,240,$6)`,
      [pins.expectedCalendarHash,pins.expectedConfigHash,serviceStart.slice(0,10),
       JSON.stringify({HUB:"ASIA",MID_A:"MIDDLE_EAST",
         MID_B:"SOUTH_AMERICA",REGIONAL:"NORTH_AMERICA"}),
       serviceStart,pins.expectedFrameHash],
    );
    // A compact ordinary service day ends four hours after start; a fixed
    // pair exactly one day later would have only 20h washout if this draw
    // picked its reserved MID or REGIONAL. Use the installed scoped role.
    const following=new Date(Date.parse(serviceStart)+86400000).toISOString();
    await db.query(
      `INSERT INTO clean.adb_phase6_calendar_day
          (run_day_index,budget_day_id,calendar_hash,config_hash,date_utc,
           utc_slot,time_class,window_shape,evaluation_partition,crossover_group_id,crossover_period,pair_role,draw_type,
           slot_regions,anchor_icao,pair_airport_set,frozen_draw_seed,
           scheduled_start_utc,active_duration_minutes,frame_hash)
        VALUES (2,'P6D02',$1,$2,$3::date,'CI','CI','4h','CI','ci-pair-2',2,'control','PAIR_REPLAY',
         $4::jsonb,'YSSY',$5::jsonb,'ci-phase5-pair-seed',$6::timestamptz,240,$7)`,
      [pins.expectedCalendarHash,pins.expectedConfigHash,following.slice(0,10),
       JSON.stringify({HUB:"ASIA",MID_A:"MIDDLE_EAST",MID_B:"EUROPE",REGIONAL:"NORTH_AMERICA"}),
       JSON.stringify({HUB:{icao:"YSSY",region:"ASIA"},MID_A:{icao:"OMAA",region:"MIDDLE_EAST"},MID_B:{icao:"LFQQ",region:"EUROPE"},REGIONAL:{icao:"KGPT",region:"NORTH_AMERICA"}}),
       following,pins.expectedFrameHash]);
  });
  afterAll(async()=>{if(drawDb)await drawDb.end();if(db)await db.end();});

  it("S008 read-only preflight batches exact narrow ACLs and refuses excess grants",async()=>{
    const calls:string[]=[];
    const c=await drawDb.connect();
    const wrapped={connect:async()=>({
      query:async(sql:string,params?:unknown[])=>{calls.push(sql);return c.query(sql,params);},
      release:(destroy=false)=>c.release(destroy)
    })} as unknown as Pick<Pool,"connect">;
    const result=await verifyP5EarlyDrawReadonlyAcl(wrapped,"phase5_early_draw_prod20261115","v39_ci");
    expect(result).toMatchObject({status:"EXISTING_EARLY_DRAW_LOGIN_READONLY_ACL_PASS_NO_GO",verifiedTableCount:8,databaseWrites:0,providerCalls:0,phase6PaidGo:false});
    expect(calls.filter(q=>q.includes("pg_attribute"))).toHaveLength(1);
    expect(calls.filter(q=>q.includes("has_table_privilege")&&q.includes("'TRUNCATE'"))).toHaveLength(1);
    await db.query("GRANT UPDATE (selected_icao) ON clean.adb_sampling_draw TO phase5_early_draw_prod20261115");
    try{await expect(verifyP5EarlyDrawReadonlyAcl(drawDb,"phase5_early_draw_prod20261115","v39_ci")).rejects.toThrow("ACL_REQUIRED_OR_EXCESS_COLUMN_GRANTS");}
    finally{await db.query("REVOKE UPDATE (selected_icao) ON clean.adb_sampling_draw FROM phase5_early_draw_prod20261115");}
    await db.query("GRANT DELETE ON clean.adb_sampling_draw TO phase5_early_draw_prod20261115");
    try{await expect(verifyP5EarlyDrawReadonlyAcl(drawDb,"phase5_early_draw_prod20261115","v39_ci")).rejects.toThrow("ACL_EXCESS_TABLE_GRANTS");}
    finally{await db.query("REVOKE DELETE ON clean.adb_sampling_draw FROM phase5_early_draw_prod20261115");}
  });

  it("S037 real PG16 delivered BEGIN and ROLLBACK ACK loss cannot leak a reusable uncertain checkout",async()=>{
    for(const fault of ["BEGIN","ROLLBACK"]){
      const calls:string[]=[];const releases:boolean[]=[];
      const c=await drawDb.connect();
      const wrapped={connect:async()=>({
        query:async(sql:string,params?:unknown[])=>{
          calls.push(sql);
          const result=await c.query(sql,params);
          if(sql.startsWith(fault))throw Error("CI_REAL_DRAW_ACK_LOST");
          return result;
        },
        release:(destroy=false)=>{releases.push(destroy);c.release(destroy);}
      })} as unknown as Pick<Pool,"connect">;
      if(fault==="BEGIN")await expect(commitEarlyPhase5Draw(wrapped,pins)).rejects.toThrow("CI_REAL_DRAW_ACK_LOST");
      else await expect(verifyP5EarlyDrawReadonlyAcl(wrapped,"phase5_early_draw_prod20261115","v39_ci")).rejects.toThrow("CI_REAL_DRAW_ACK_LOST");
      expect(calls.filter(q=>q==="ROLLBACK")).toHaveLength(1);
      expect(releases).toEqual([fault==="ROLLBACK"]);
      expect(Number((await db.query("SELECT count(*) AS n FROM clean.adb_sampling_draw")).rows[0].n)).toBe(0);
    }
  });

  it("paused prospective draw readiness refuses an incomplete frozen calendar with no mutation",async()=>{
    const n=async()=>Number((await db.query("SELECT count(*) AS n FROM clean.adb_sampling_draw")).rows[0].n);
    const before=await n();
    const scope={manifest:pins.expectedManifestSha256,calendar:pins.expectedCalendarHash,
      config:pins.expectedConfigHash,frame:pins.expectedFrameHash};
    await expect(verifyP5EarlyDrawReadonlyAcl(drawDb,"phase5_early_draw_prod20261115","v39_ci",scope))
      .rejects.toThrow("MISSING_FROZEN_31_PARENT_DAY_CALENDAR");
    expect(await n()).toBe(before);
    await expect(verifyP5EarlyDrawReadonlyAcl(drawDb,"phase5_early_draw_prod20261115","v39_ci",{...scope,calendar:hex("f")}))
      .rejects.toThrow("SEPARATE_PHASE6_DB_AUTHORIZATION_DISABLED_OR_DRIFTED");
    expect(await n()).toBe(before);
    // The paused path still reads and validates calendar shape when the
    // authority is inactive. The intentionally incomplete fixture remains
    // refused; the writer does not gain permission from this readback.
    await db.query("UPDATE clean.adb_phase6_authorization SET enabled=false WHERE singleton_key=true");
    try{
      await expect(verifyP5EarlyDrawReadonlyAcl(drawDb,"phase5_early_draw_prod20261115","v39_ci",scope))
        .rejects.toThrow("MISSING_FROZEN_31_PARENT_DAY_CALENDAR");
      expect(await n()).toBe(before);
    }finally{
      await db.query("UPDATE clean.adb_phase6_authorization SET enabled=true WHERE singleton_key=true");
    }
  });

  it("commits real atomic four-row selections and advances historical washout state",async()=>{
    const acl=(await drawDb.query("SELECT current_user actor,session_user login,has_any_column_privilege(current_user,'clean.adb_sampling_draw','UPDATE') draw_update,has_table_privilege(current_user,'clean.adb_sampling_draw','DELETE') draw_delete,has_any_column_privilege(current_user,'clean.adb_phase6_authorization','UPDATE') auth_update,has_any_column_privilege(current_user,'clean.flight_snapshots','INSERT') pre_insert,has_any_column_privilege(current_user,'clean.fids_query_response','INSERT') source_insert")).rows[0];
    expect(acl).toMatchObject({actor:"phase5_early_draw_prod20261115",login:"phase5_early_draw_prod20261115",draw_update:false,draw_delete:false,auth_update:false,pre_insert:false,source_insert:false});
    // Complete the original synthetic calendar after the incomplete-calendar
    // refusal above. No production identities, clocks or permissions used.
    await db.query(`
      INSERT INTO clean.adb_phase6_calendar_day
          (run_day_index,budget_day_id,calendar_hash,config_hash,date_utc,
           utc_slot,time_class,window_shape,evaluation_partition,draw_type,
           slot_regions,anchor_icao,pair_airport_set,frozen_draw_seed,
           scheduled_start_utc,active_duration_minutes,frame_hash)
      SELECT g.d,'P6D'||lpad(g.d::text,2,'0'),c.calendar_hash,c.config_hash,
             ((c.scheduled_start_utc+(g.d-1)*interval '1 day') AT TIME ZONE 'UTC')::date,
             c.utc_slot,c.time_class,c.window_shape,c.evaluation_partition,c.draw_type,
             c.slot_regions,c.anchor_icao,NULL,'ci-phase5-seed-'||g.d,
             c.scheduled_start_utc+(g.d-1)*interval '1 day',c.active_duration_minutes,c.frame_hash
      FROM clean.adb_phase6_calendar_day c CROSS JOIN generate_series(3,31) g(d)
      WHERE c.run_day_index=1
    `);
    const calendarBefore=await readP6NonpaidCalendarSnapshot(drawDb,{mode:"manual"});
    expect(calendarBefore.calendar).toHaveLength(31);
    expect(calendarBefore.calendar.map((x:{draw_n:number})=>x.draw_n)).toEqual(Array(31).fill(0));
    // Use actual restricted DB-clock selection and the unchanged writer with
    // the CI workflow's global paid arm=0. The unit suite tests the wrapper's
    // hosted owner admission; the disposable DB is not disguised as neondb.
    expect(process.env.V39_PHASE6_PROCESS_ARMED).toBe("0");
    const c=await drawDb.connect();
    let selected;
    try{
      await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
      const now=(await c.query("SELECT clock_timestamp() AS now")).rows[0].now;
      selected=(await readP5EarlyDrawSelection(c,{manifest:pins.expectedManifestSha256,
        calendar:pins.expectedCalendarHash,config:pins.expectedConfigHash,frame:pins.expectedFrameHash},now)).selection;
      await c.query("ROLLBACK");
    }finally{c.release();}
    expect(selected).toMatchObject({status:"ONE_DUE_REVIEWED_DAY",runDayIndex:1,providerCalls:0,databaseWrites:0});
    if(selected?.status!=="ONE_DUE_REVIEWED_DAY")throw Error("CI_EXACT_DRAW_SELECTION_REQUIRED");
    const output=await commitEarlyPhase5Draw(drawDb,{...pins,runDayIndex:selected.runDayIndex});
    expect(output.status).toBe("EARLY_DRAW_COMMITTED");
    expect(output.selectedAirportCount).toBe(4);
    const calendarAfter=await readP6NonpaidCalendarSnapshot(drawDb,{mode:"manual"});
    const legacy=(await drawDb.query("SELECT c.run_day_index,c.scheduled_start_utc,c.calendar_hash,c.config_hash,c.frame_hash,"+
      "(SELECT count(*)::int FROM clean.adb_sampling_draw d WHERE d.run_day_index=c.run_day_index) AS draw_n "+
      "FROM clean.adb_phase6_calendar_day c ORDER BY run_day_index LIMIT 32")).rows;
    expect(calendarAfter.calendar).toEqual(legacy);
    expect(calendarAfter.calendar.map((x:{draw_n:number})=>x.draw_n)).toEqual([4,...Array(30).fill(0)]);
    expect(calendarAfter.prepared).toBeNull();
    expect(output.flightLevelPreVerified).toBe(false);
    expect(output.providerCalls).toBe(0);
    const rows=(await db.query(
      "SELECT slot_id,selected_icao,selected_at_utc FROM clean.adb_sampling_draw ORDER BY slot_id"
    )).rows;
    expect(rows).toHaveLength(4);
    expect(new Set(rows.map(r=>new Date(r.selected_at_utc).toISOString())).size).toBe(1);
    expect(new Set(rows.map(r=>r.selected_icao)).size).toBe(4);
    expect(rows.map(r=>r.selected_icao).sort()).toEqual(["KDEC","OMDB","SKBO","WSSS"]);
    const states=await db.query(
      "SELECT icao,last_selected_run_day FROM clean.adb_airport_sampling_state"
    );
    expect(states.rows).toHaveLength(4);
    expect(states.rows.every(r=>Number(r.last_selected_run_day)===1)).toBe(true);
  });
  it("idempotent replay of the same real DB record does not update selection",async()=>{
    const before=(await db.query(
      "SELECT array_agg(draw_id ORDER BY slot_id) ids FROM clean.adb_sampling_draw"
    )).rows[0].ids;
    const reread=await commitEarlyPhase5Draw(drawDb,pins);
    expect(reread.status).toBe("EARLY_DRAW_IDEMPOTENT_READBACK");
    const after=(await db.query(
      "SELECT array_agg(draw_id ORDER BY slot_id) ids FROM clean.adb_sampling_draw"
    )).rows[0].ids;
    expect(after).toEqual(before);
  });
  it("S037 real PG16 delivered COMMIT with lost reply is never rolled back or retried",async()=>{
    const read=async()=>(await db.query("SELECT array_agg(draw_id ORDER BY slot_id) ids FROM clean.adb_sampling_draw")).rows[0].ids;
    const before=await read(),calls:string[]=[],releases:boolean[]=[];
    const c=await drawDb.connect();
    const wrapped={connect:async()=>({
      query:async(sql:string,params?:unknown[])=>{
        calls.push(sql);
        const result=await c.query(sql,params);
        if(sql==="COMMIT")throw Error("CI_REAL_DRAW_COMMIT_ACK_LOST");
        return result;
      },
      release:(destroy=false)=>{releases.push(destroy);c.release(destroy);}
    })} as unknown as Pick<Pool,"connect">;
    await expect(commitEarlyPhase5Draw(wrapped,pins)).rejects.toThrow("COMMIT_OUTCOME_UNKNOWN_READBACK_ONLY_NEVER_REPLAY");
    expect(calls.at(-1)).toBe("COMMIT");expect(calls.filter(q=>q==="COMMIT")).toHaveLength(1);
    expect(calls).not.toContain("ROLLBACK");expect(releases).toEqual([true]);
    expect(await read()).toEqual(before);
  });
  it("cannot admit authorization with the wrong calendar pin",async()=>{
    await expect(commitEarlyPhase5Draw(db,{
      ...pins,expectedCalendarHash:hex("f"),
    })).rejects.toThrow("NO_FROZEN_ENABLED_AUTHORIZATION");
    expect(Number((await db.query("SELECT count(*) AS n FROM clean.adb_sampling_draw")).rows[0].n)).toBe(4);
  });

  it("reads real committed four-airport draw with consistent read-only PG snapshot",async()=>{
    const saved=await commitEarlyPhase5Draw(db,pins);
    const start=Date.parse(serviceStart);
    const slo=["HUB","MID_A","MID_B","REGIONAL"] as const;
    const ho=[["T-24h",1440,"T24"],["T-6h",360,"T6"],
      ["T-90m",90,"T90"]] as const;
    const iso=(t:number)=>new Date(t).toISOString();
    const templates:P5CommittedDayReadonlyScope["templates"]=[];
    for(const slot of slo)for(const [horizon,lead,label] of ho){
      const cutoff=start-lead*60_000,request=cutoff-600_000;
      templates.push({
        runDayIndex:1,budgetDayUtc:serviceStart.slice(0,10),
        physicalChargeDayUtc:iso(request).slice(0,10),
        slot,horizon,providerQueryDirection:"Departure",
        serviceWindowStartUtc:serviceStart,
        serviceWindowEndUtc:iso(start+4*3_600_000),
        earliestPlannedCutoffUtc:iso(cutoff),
        scheduledRequestUtc:iso(request),
        maxResponseAndPersistSeconds:120,
        apiUnitsPerAttempt:2,maxAttempts:1,
        queryKey:"ci_pg16_day1_"+slot+"_"+label,
      });
    }
    const scope:P5CommittedDayReadonlyScope={
      expectedManifestSha256:pins.expectedManifestSha256,
      expectedCalendarSha256:pins.expectedCalendarHash,
      expectedConfigSha256:pins.expectedConfigHash,
      expectedFrameSha256:pins.expectedFrameHash,
      expectedProviderContractSha256:hex("f"),
      expectedEarlyDrawSha256:saved.drawSha256,
      expectedRestrictedReaderRole:"postgres",
      runDayIndex:1,templates,
    };
    const actual=await readCommittedP5DayCandidateGrid(db,scope);
    expect(actual.databaseReadOnlySnapshot).toBe(true);
    expect(actual.restrictedReaderRoleVerified).toBe(true);
    expect(actual.selectedDayCandidateGrid.acquisitions).toHaveLength(12);
    expect(actual.selectedDayCandidateGrid.acquisitions.map(x=>x.icao)
      .filter(x=>x==="WSSS")).toHaveLength(3);
    expect(actual.selectedDayCandidateGrid.committedDrawSha256)
      .toBe(saved.drawSha256);
    expect(actual.databaseWrites).toBe(0);
    expect(actual.providerCalls).toBe(0);
    expect(actual.phase6Go).toBe(false);

    await expect(readCommittedP5DayCandidateGrid(db,{
      ...scope,expectedEarlyDrawSha256:hex("0"),
    })).rejects.toThrow("INDEPENDENT_FOUR_SLOT_SELECTION_SHA_DRIFT");
    const preserved=await db.query(
      "SELECT COUNT(*)::integer AS n FROM clean.adb_sampling_draw"
    );
    expect(Number(preserved.rows[0].n)).toBe(4);
  });
});
