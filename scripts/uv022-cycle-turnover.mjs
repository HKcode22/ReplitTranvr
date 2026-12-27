// Cycle turnover: move a finished cycle's day-numbered rows into history so the
// next cycle starts on empty tables, and put them back if ever needed.
//
// Nothing here names a cycle, a date or a signed hash. The caller says which
// cycle is finished; every other decision is read from the database.
// Flight data and manifest-keyed budget rows are never touched.
import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";

// Parent first: restore inserts in this order, turnover removes in reverse.
// A table keyed by day number alone belongs on this list.
export const TURNOVER_TABLES = Object.freeze([
  Object.freeze({ name: "clean.adb_phase6_authorization" }),
  Object.freeze({ name: "clean.adb_phase6_calendar_day" }),
  Object.freeze({ name: "clean.adb_sampling_draw" }),
  Object.freeze({
    name: "phase6_private.signed_run_day_epoch_claim_v39",
    holdTrigger: "phase6_private_day_epoch_claim_mutation_hold_v39",
  }),
]);
// Signed packet bytes have their own retention owner. They are never copied
// into history (that would extend how long they are kept).
export const MUST_BE_EMPTY = Object.freeze(["phase6_private.signed_run_day_index_revision_v39"]);

export const INSTALL_SQL = `
CREATE SCHEMA IF NOT EXISTS uv022_history;
REVOKE ALL ON SCHEMA uv022_history FROM PUBLIC;
CREATE TABLE IF NOT EXISTS uv022_history.cycle_batch (
 batch_id uuid PRIMARY KEY,
 manifest_sha256 text NOT NULL,
 calendar_sha256 text NOT NULL,
 row_counts jsonb NOT NULL,
 abandoned_unfinished boolean NOT NULL,
 turned_over_at_utc timestamptz NOT NULL DEFAULT clock_timestamp(),
 restored_at_utc timestamptz
);
CREATE TABLE IF NOT EXISTS uv022_history.cycle_row (
 batch_id uuid NOT NULL REFERENCES uv022_history.cycle_batch(batch_id),
 table_name text NOT NULL,
 row_doc jsonb NOT NULL
);
REVOKE ALL ON ALL TABLES IN SCHEMA uv022_history FROM PUBLIC;
`;

// Private packets are deleted by a job that only accepts the cycle whose row is
// current, so they must be gone before that row moves.
export const PRIVATE_PACKETS = "phase6_private.frozen_native_packet_v39";

const SHA = /^[a-f0-9]{64}$/;
export class TurnoverHold extends Error {
  constructor(code) { super("HOLD_UV022_CYCLE_TURNOVER_" + code); this.code = code; }
}
const need = (ok, code) => { if (!ok) throw new TurnoverHold(code); };
const count = async (client, table) =>
  Number((await client.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n);
const present = async (client, name) => (await client.query("SELECT to_regclass($1) IS NOT NULL AS ok", [name])).rows[0].ok;
async function heldPackets(client, manifestSha256) {
  if (!await present(client, PRIVATE_PACKETS)) return { count: 0, lastDeletionDueUtc: null };
  const row = (await client.query(
    `SELECT count(*)::int AS n, max(retention_not_after_utc) AS last FROM ${PRIVATE_PACKETS} WHERE manifest_sha256=$1`,
    [manifestSha256])).rows[0];
  return { count: row.n, lastDeletionDueUtc: row.last };
}

async function transaction(client, apply, work) {
  await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
  try {
    await client.query("SET LOCAL lock_timeout='3000ms'");
    await client.query("SET LOCAL statement_timeout='30000ms'");
    for (const table of [...TURNOVER_TABLES.map((t) => t.name), ...MUST_BE_EMPTY]) {
      await client.query(`LOCK TABLE ${table} IN EXCLUSIVE MODE`);
    }
    const result = await work();
    await client.query(apply ? "COMMIT" : "ROLLBACK");
    return { ...result, applied: apply };
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch (rollbackError) { error.rollbackError = rollbackError; }
    throw error;
  }
}

// apply=false does all the work and rolls it back, so a plan is a real rehearsal.
export async function turnOverCycle(client, {
  manifestSha256, calendarSha256, apply = false, abandonUnfinished = false, batchId = randomUUID(),
} = {}) {
  need(SHA.test(manifestSha256 ?? "") && SHA.test(calendarSha256 ?? ""), "CYCLE_IDENTITY_REQUIRED");
  return transaction(client, apply, async () => {
    for (const table of MUST_BE_EMPTY) need(await count(client, table) === 0, "SIGNED_INDEX_BYTES_STILL_HELD");
    need((await heldPackets(client, manifestSha256)).count === 0, "PRIVATE_PACKETS_STILL_HELD");
    const authorizations = (await client.query(
      "SELECT manifest_sha256,calendar_hash,enabled FROM clean.adb_phase6_authorization")).rows;
    need(authorizations.every((a) => a.manifest_sha256 === manifestSha256 && a.calendar_hash === calendarSha256),
      "DIFFERENT_CYCLE_IN_FORCE");
    need(authorizations.every((a) => a.enabled === false), "AUTHORIZATION_STILL_ENABLED");
    const calendar = (await client.query(
      "SELECT calendar_hash, scheduled_start_utc IS NULL OR active_duration_minutes IS NULL OR " +
      "scheduled_start_utc + make_interval(mins => active_duration_minutes) > clock_timestamp() AS open " +
      "FROM clean.adb_phase6_calendar_day")).rows;
    need(calendar.every((d) => d.calendar_hash === calendarSha256), "DIFFERENT_CALENDAR_STAGED");
    need(abandonUnfinished || calendar.every((d) => d.open === false), "CYCLE_NOT_FINISHED");
    const rowCounts = {};
    for (const { name } of TURNOVER_TABLES) rowCounts[name] = await count(client, name);
    need(Object.values(rowCounts).some((n) => n > 0), "NOTHING_TO_TURN_OVER");
    await client.query(
      "INSERT INTO uv022_history.cycle_batch(batch_id,manifest_sha256,calendar_sha256,row_counts,abandoned_unfinished) " +
      "VALUES ($1,$2,$3,$4::jsonb,$5)",
      [batchId, manifestSha256, calendarSha256, JSON.stringify(rowCounts), abandonUnfinished]);
    for (const { name, holdTrigger } of [...TURNOVER_TABLES].reverse()) {
      const kept = await client.query(
        `INSERT INTO uv022_history.cycle_row(batch_id,table_name,row_doc) SELECT $1,$2,to_jsonb(t) FROM ${name} t`,
        [batchId, name]);
      // The hold is lifted only inside this transaction; any failure restores it.
      if (holdTrigger) await client.query(`ALTER TABLE ${name} DISABLE TRIGGER ${holdTrigger}`);
      const removed = await client.query(`DELETE FROM ${name}`);
      if (holdTrigger) await client.query(`ALTER TABLE ${name} ENABLE TRIGGER ${holdTrigger}`);
      need(kept.rowCount === rowCounts[name] && removed.rowCount === rowCounts[name], "ROW_COUNT_DRIFT");
    }
    return { batchId, rowCounts };
  });
}

export async function restoreCycle(client, { batchId, apply = false } = {}) {
  need(typeof batchId === "string" && batchId.length > 0, "BATCH_ID_REQUIRED");
  return transaction(client, apply, async () => {
    const batch = (await client.query(
      "SELECT row_counts,restored_at_utc FROM uv022_history.cycle_batch WHERE batch_id=$1 FOR UPDATE",
      [batchId])).rows[0];
    need(batch, "UNKNOWN_BATCH");
    need(batch.restored_at_utc === null, "ALREADY_RESTORED");
    for (const name of [...TURNOVER_TABLES.map((t) => t.name), ...MUST_BE_EMPTY]) {
      need(await count(client, name) === 0, "ANOTHER_CYCLE_IS_STAGED");
    }
    for (const { name } of TURNOVER_TABLES) {
      const put = await client.query(
        `INSERT INTO ${name} OVERRIDING SYSTEM VALUE SELECT r.* FROM uv022_history.cycle_row h ` +
        `CROSS JOIN LATERAL jsonb_populate_record(NULL::${name}, h.row_doc) r WHERE h.batch_id=$1 AND h.table_name=$2`,
        [batchId, name]);
      need(put.rowCount === (batch.row_counts[name] ?? 0), "RESTORE_COUNT_DRIFT");
    }
    await client.query("UPDATE uv022_history.cycle_batch SET restored_at_utc=clock_timestamp() WHERE batch_id=$1", [batchId]);
    return { batchId, rowCounts: batch.row_counts };
  });
}

// What a turnover would move, read without writing anything.
export async function inspectTurnover(client) {
  await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  try {
    const rowCounts = {};
    const missingTables = [];
    for (const name of [...TURNOVER_TABLES.map((t) => t.name), ...MUST_BE_EMPTY]) {
      if (await present(client, name)) rowCounts[name] = await count(client, name);
      else missingTables.push(name);
    }
    const row = missingTables.includes("clean.adb_phase6_authorization") ? undefined : (await client.query(
      "SELECT manifest_sha256,calendar_hash,enabled FROM clean.adb_phase6_authorization")).rows[0];
    const cycle = row ? { manifestSha256: row.manifest_sha256, calendarSha256: row.calendar_hash, enabled: row.enabled } : null;
    const unfinishedDays = missingTables.includes("clean.adb_phase6_calendar_day") ? null : Number((await client.query(
      "SELECT count(*)::int AS n FROM clean.adb_phase6_calendar_day WHERE scheduled_start_utc IS NULL OR active_duration_minutes IS NULL " +
      "OR scheduled_start_utc + make_interval(mins => active_duration_minutes) > clock_timestamp()")).rows[0].n);
    const historyInstalled = await present(client, "uv022_history.cycle_batch");
    const batches = historyInstalled ? (await client.query(
      "SELECT batch_id,manifest_sha256,turned_over_at_utc,restored_at_utc FROM uv022_history.cycle_batch ORDER BY turned_over_at_utc")).rows : [];
    const privatePackets = cycle ? await heldPackets(client, cycle.manifestSha256) : null;
    const blockers = [
      !cycle && "NOTHING_TO_TURN_OVER",
      cycle?.enabled && "SWITCHED_ON_RUN_DISABLE_FIRST",
      unfinishedDays > 0 && "CYCLE_NOT_FINISHED",
      rowCounts[MUST_BE_EMPTY[0]] > 0 && "SIGNED_INDEX_BYTES_STILL_HELD",
      privatePackets?.count > 0 && "PRIVATE_PACKETS_STILL_HELD",
    ].filter(Boolean);
    return { blockers, cycle, unfinishedDays, privatePackets, rowCounts, missingTables, historyInstalled, batches };
  } finally {
    await client.query("ROLLBACK").catch(() => {});
  }
}

// The three owner steps the workflow offers. The approval is the manifest digest
// of the cycle being moved, as the check prints it.
export async function runTurnoverStep(client, { step, approvedManifestSha256, abandonUnfinished = false }) {
  const found = await inspectTurnover(client);
  if (step === "check-turnover") return { status: "TURNOVER_CHECK_NOTHING_WRITTEN", ...found };
  if (step === "turnover") {
    need(found.cycle, "NOTHING_TO_TURN_OVER");
    need(approvedManifestSha256 === found.cycle.manifestSha256, "FINISHED_CYCLE_NOT_APPROVED");
    await client.query("BEGIN");
    await client.query(INSTALL_SQL);
    await client.query("COMMIT");
    const moved = await turnOverCycle(client, { manifestSha256: found.cycle.manifestSha256,
      calendarSha256: found.cycle.calendarSha256, apply: true, abandonUnfinished });
    return { status: "CYCLE_TURNED_OVER", ...moved };
  }
  need(step === "turnover-restore", "MODE_REQUIRED");
  const batch = found.batches.filter((b) => b.manifest_sha256 === approvedManifestSha256 && b.restored_at_utc === null).at(-1);
  need(batch, "UNKNOWN_BATCH");
  return { status: "CYCLE_RESTORED", ...await restoreCycle(client, { batchId: batch.batch_id, apply: true }) };
}

async function main(env = process.env, mode = process.argv[2]) {
  need(["install", "plan", "apply", "restore-plan", "restore-apply"].includes(mode), "MODE_REQUIRED");
  need(env.UV022_OWNER_DATABASE_URL, "OWNER_DATABASE_URL_REQUIRED");
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: env.UV022_OWNER_DATABASE_URL });
  await client.connect();
  try {
    if (mode === "install") {
      await client.query("BEGIN");
      await client.query(INSTALL_SQL);
      await client.query("COMMIT");
      return { installed: true };
    }
    if (mode.startsWith("restore")) {
      return await restoreCycle(client, { batchId: env.UV022_TURNOVER_BATCH_ID, apply: mode === "restore-apply" });
    }
    return await turnOverCycle(client, {
      manifestSha256: env.UV022_FINISHED_MANIFEST_SHA256,
      calendarSha256: env.UV022_FINISHED_CALENDAR_SHA256,
      abandonUnfinished: env.UV022_ABANDON_UNFINISHED_CYCLE === "1",
      apply: mode === "apply",
    });
  } finally {
    await client.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // Codes and counts only: never the connection string or row contents.
  main().then((result) => console.log(JSON.stringify(result)), (error) => {
    console.error(error instanceof TurnoverHold ? error.message : "HOLD_UV022_CYCLE_TURNOVER_DATABASE_" + (error.code ?? "ERROR"));
    process.exitCode = 1;
  });
}
