/**
 * Read-only check of a database before the full app is published on it.
 * Changes nothing: every query runs in a read-only transaction.
 *
 *   CHECK_DATABASE_URL=... [CHECK_RUNTIME_URL=...] npx tsx ml/disruption-model/check_live_db.ts
 *
 * CHECK_DATABASE_URL: a login to the database to check (the published one).
 * CHECK_RUNTIME_URL: the limited login the published app would use
 * (DATABASE_RUNTIME_URL in its secrets), if it has one.
 * Put both in Secrets rather than typing them. Prints the host and database
 * name only, never a user name or password.
 *
 * It answers: will the full app's start-up database step go ahead or refuse,
 * and which migrations it would apply;
 * how many agency accounts and tracked flights are there; is the research
 * data (schema "clean") in this database; does the limited login point at the
 * same database and have the rights tracking needs.
 */
import pg from "pg";
import { loadMigrationFilesV39, planPendingMigrationsV39 } from "../../server/lib/disruption/schemaMigration_v39";

const TABLE_ACCESS: Array<[string, string]> = [
  ["public.risk_score_history", "SELECT"],
  ["public.risk_score_history", "INSERT"],
  ["public.monitored_flights", "SELECT"],
  ["public.monitored_flights", "INSERT"],
  ["public.monitored_flights", "UPDATE"],
  ["public.flight_travelers", "INSERT"],
];
const SEQUENCES = ["public.risk_score_history_id_seq", "public.monitored_flights_id_seq", "public.flight_travelers_id_seq"];

export function where(url: string): string {
  try {
    const u = new URL(url);
    return `${u.hostname}${u.pathname || ""}`;
  } catch {
    return "(unreadable address)";
  }
}

export function bootVerdict(historyExists: boolean, cleanSchemaExists: boolean, projectRelations: number): string {
  if (historyExists) return "GO AHEAD: migration history found; start-up applies only newer migrations.";
  if (cleanSchemaExists || projectRelations > 0)
    return "REFUSE: this database has tables but no migration history, so the full app would stop at start-up (BASELINE_ADOPTION_REQUIRED). Don't publish on it yet.";
  return "GO AHEAD: empty database; start-up creates the tables.";
}

async function readOnly<T>(url: string, f: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const pool = new pg.Pool({ connectionString: url, max: 1 });
  const c = await pool.connect();
  try {
    await c.query("BEGIN READ ONLY");
    const out = await f(c);
    await c.query("ROLLBACK");
    return out;
  } finally {
    c.release();
    await pool.end();
  }
}

async function count(c: pg.PoolClient, table: string, where = ""): Promise<string> {
  const t = await c.query("select to_regclass($1) as r", [table]);
  if (!t.rows[0]?.r) return "no table";
  const r = await c.query(`select count(*)::int as n from ${table} ${where}`);
  return String(r.rows[0].n);
}

async function main() {
  const url = process.env.CHECK_DATABASE_URL;
  const runtime = process.env.CHECK_RUNTIME_URL;
  if (!url) {
    console.log("Set CHECK_DATABASE_URL (in Secrets) to a login to the database to check.");
    process.exit(1);
  }
  console.log(`Database: ${where(url)}`);
  const info = await readOnly(url, async (c) => {
    const s = await c.query(`
      select (to_regnamespace('clean') is not null) as clean,
             (to_regclass('v39_meta.schema_migration_history') is not null) as history,
             (select count(*)::int from pg_class k join pg_namespace n on n.oid = k.relnamespace
               where n.nspname in ('clean','public') and k.relkind in ('r','p','v','m','S')) as relations,
             current_database() as db`);
    const row = s.rows[0];
    let modes = "";
    let pending = "";
    if (row.history) {
      const m = await c.query(`select installation_mode, count(*)::int as n from v39_meta.schema_migration_history group by 1 order by 1`);
      modes = m.rows.map((r: any) => `${r.n} ${r.installation_mode}`).join(", ");
      const a = await c.query(`select version, kind, file, checksum_sha256 from v39_meta.schema_migration_history`);
      try {
        const plan = planPendingMigrationsV39(
          await loadMigrationFilesV39(),
          a.rows.map((r: any) => ({ version: Number(r.version), kind: r.kind, file: r.file, checksumSha256: r.checksum_sha256 })),
        );
        pending = plan.length ? plan.map((f) => f.file).join(", ") : "none";
      } catch (err: any) {
        pending = `can't tell (${String(err?.message || err).split(":")[0]})`;
      }
    }
    return {
      ...row,
      modes,
      pending,
      agencies: await count(c, "public.agency_accounts"),
      active: await count(c, "public.monitored_flights", "where status = 'active'"),
      flights: await count(c, "public.monitored_flights"),
      scores: await count(c, "public.risk_score_history"),
      raw: row.clean ? await count(c, "clean.raw_delivery") : "no research schema",
    };
  });
  console.log(`Migration history: ${info.history ? `yes (${info.modes})` : "none"}; tables in public/clean: ${info.relations}`);
  console.log(`Agency accounts: ${info.agencies}; tracked flights: ${info.flights} (${info.active} active); saved scores: ${info.scores}`);
  console.log(`Research data (schema clean): ${info.clean ? `here, raw deliveries ${info.raw}` : "not in this database"}`);
  console.log(`Start-up database step: ${bootVerdict(info.history, info.clean, info.relations)}`);
  if (info.history) console.log(`Migrations start-up would apply: ${info.pending}`);
  if (info.clean && info.history && info.pending !== "none")
    console.log("The research data is in this database and start-up would change its tables: check with Hamza before publishing.");

  if (runtime) {
    console.log(`Limited login points at: ${where(runtime)}${where(runtime) === where(url) ? " (same database)" : "  <-- NOT the database above"}`);
    const missing = await readOnly(runtime, async (c) => {
      const out: string[] = [];
      for (const [t, right] of TABLE_ACCESS) {
        const e = await c.query("select to_regclass($1) as r", [t]);
        if (!e.rows[0]?.r) { out.push(`${t} (no table yet)`); continue; }
        const r = await c.query("select has_table_privilege($1, $2) as ok", [t, right]);
        if (!r.rows[0].ok) out.push(`${t} ${right}`);
      }
      for (const q of SEQUENCES) {
        const e = await c.query("select to_regclass($1) as r", [q]);
        if (!e.rows[0]?.r) continue;
        const r = await c.query("select has_sequence_privilege($1, 'USAGE') as ok", [q]);
        if (!r.rows[0].ok) out.push(`${q} USAGE`);
      }
      return out;
    });
    console.log(missing.length ? `Limited login is missing: ${missing.join(", ")} (grant_tracking_access.ts --apply fixes this)` : "Limited login has every right tracking needs.");
  } else {
    console.log("No CHECK_RUNTIME_URL: if the published app has no DATABASE_RUNTIME_URL, it uses the main login and needs no grants.");
  }
}

if (process.argv[1] && import.meta.url === (await import("node:url")).pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error("Check failed:", err?.message || err);
    process.exit(1);
  });
}
