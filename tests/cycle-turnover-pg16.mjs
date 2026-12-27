// Disposable localhost PostgreSQL only. Runs against whatever schema is already
// there (in CI: main's real migrations). Cycle identities are generated, so the
// same proof holds for any cycle. Everything it commits, it removes again.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import pg from "pg";
import { INSTALL_SQL, TURNOVER_TABLES, turnOverCycle, restoreCycle } from "../scripts/uv022-cycle-turnover.mjs";

const url = process.env.UV022_TURNOVER_PG_URL;
const names = TURNOVER_TABLES.map((t) => t.name);
const sha = () => createHash("sha256").update(randomUUID()).digest("hex");

test("a finished cycle moves to history, the next one stages, and the move reverses", async () => {
  assert.ok(url && ["localhost", "127.0.0.1"].includes(new URL(url).hostname), "disposable localhost only");
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  const q = (text, values) => client.query(text, values);
  const snapshot = async () => {
    const out = {};
    for (const name of names) {
      out[name] = (await q(`SELECT to_jsonb(t)::text AS d FROM ${name} t ORDER BY 1`)).rows.map((r) => r.d);
    }
    return out;
  };
  const stage = async ({ manifest, calendar, start }) => {
    await q("INSERT INTO clean.adb_phase6_authorization(singleton_key,authorization_id,manifest_sha256,calendar_hash," +
      "config_hash,code_sha,schema_version,phase6_start_date,alert_cap_per_parent_day,unsettled_burst_margin_credits," +
      "protected_alert_floor,enabled,predecessor_evidence_ids) VALUES (true,$1,$2,$3,$3,'c','v39',current_date,1900,0,1000,false,'[\"x\"]')",
      [randomUUID(), manifest, calendar]);
    for (const day of [1, 2, 31]) {
      await q("INSERT INTO clean.adb_phase6_calendar_day(run_day_index,budget_day_id,calendar_hash,config_hash,date_utc," +
        "utc_slot,time_class,window_shape,evaluation_partition,draw_type,slot_regions,anchor_icao,frozen_draw_seed," +
        "scheduled_start_utc,active_duration_minutes) VALUES ($1,$2,$3,$3,($4::timestamptz)::date,'00','t','4h','e'," +
        "'NEW_TEMPLATE','{\"HUB\":1,\"MID_A\":1,\"MID_B\":1,\"REGIONAL\":1}','ZZZZ','seed',$4::timestamptz + make_interval(days => $1),240)",
        [day, randomUUID(), calendar, start]);
    }
    await q("INSERT INTO clean.adb_sampling_draw(draw_id,run_day_index,slot_id,target_region,draw_type,selected_icao," +
      "frozen_draw_seed,airport_layer_design_probability) VALUES ($1,2,'REGIONAL','r','NEW_TEMPLATE','ZZZZ','seed',0.1)",
      [Math.floor(Math.random() * 1e9)]);
    await q("INSERT INTO phase6_private.signed_run_day_epoch_claim_v39(run_day_index) VALUES (1),(2)");
  };
  const refused = (promise, code) => assert.rejects(promise, (e) => e.code === code, code);
  const batches = [];
  try {
    await q(INSTALL_SQL);
    for (const name of names) assert.equal((await q(`SELECT count(*)::int AS n FROM ${name}`)).rows[0].n, 0, name + " starts empty");
    const old = { manifest: sha(), calendar: sha(), start: "2001-01-01T00:00:00Z" };
    await stage(old);
    const before = await snapshot();
    const identity = { manifestSha256: old.manifest, calendarSha256: old.calendar };

    await refused(turnOverCycle(client, { ...identity, manifestSha256: sha(), apply: true }), "DIFFERENT_CYCLE_IN_FORCE");
    await q("UPDATE clean.adb_phase6_authorization SET enabled=true");
    await refused(turnOverCycle(client, { ...identity, apply: true }), "AUTHORIZATION_STILL_ENABLED");
    await q("UPDATE clean.adb_phase6_authorization SET enabled=false");

    const plan = await turnOverCycle(client, identity);
    assert.equal(plan.applied, false);
    assert.deepEqual(await snapshot(), before, "a plan changes nothing");

    const done = await turnOverCycle(client, { ...identity, apply: true });
    batches.push(done.batchId);
    for (const name of names) assert.equal((await snapshot())[name].length, 0, name + " emptied");
    assert.deepEqual(Object.values(done.rowCounts), [1, 3, 1, 2]);
    await assert.rejects(q("INSERT INTO phase6_private.signed_run_day_epoch_claim_v39(run_day_index) VALUES (1),(1)"));

    const next = { manifest: sha(), calendar: sha(), start: "2999-01-01T00:00:00Z" };
    await stage(next); // the same day numbers are free again
    await assert.rejects(q("DELETE FROM phase6_private.signed_run_day_epoch_claim_v39"), /./, "hold is back on");
    await refused(restoreCycle(client, { batchId: done.batchId, apply: true }), "ANOTHER_CYCLE_IS_STAGED");
    const nextIdentity = { manifestSha256: next.manifest, calendarSha256: next.calendar };
    await refused(turnOverCycle(client, { ...nextIdentity, apply: true }), "CYCLE_NOT_FINISHED");
    batches.push((await turnOverCycle(client, { ...nextIdentity, apply: true, abandonUnfinished: true })).batchId);

    await restoreCycle(client, { batchId: done.batchId, apply: true });
    assert.deepEqual(await snapshot(), before, "restore is exact");
    await refused(restoreCycle(client, { batchId: done.batchId, apply: true }), "ALREADY_RESTORED");
    batches.push((await turnOverCycle(client, { ...identity, apply: true })).batchId);
  } finally {
    await q("DELETE FROM uv022_history.cycle_row WHERE batch_id = ANY($1::uuid[])", [batches]);
    await q("DELETE FROM uv022_history.cycle_batch WHERE batch_id = ANY($1::uuid[])", [batches]);
    await client.end();
  }
});
