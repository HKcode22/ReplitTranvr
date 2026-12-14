/**
 * Gives the server's database login what flight tracking and carrier health
 * need: reading and saving scores in risk_score_history, and reading, adding
 * and updating monitored_flights (plus adding flight_travelers rows).
 *
 * The server runs as the least-privilege login in DATABASE_RUNTIME_URL, which
 * was set up without these tables, so carrier health and tracked scores fail
 * with "permission denied for table risk_score_history". The grants are made
 * with the owner login in DATABASE_URL, the one migrations already use.
 *
 *   npx tsx ml/disruption-model/grant_tracking_access.ts           shows what it would grant
 *   npx tsx ml/disruption-model/grant_tracking_access.ts --apply   grants it, then checks as the server login
 *
 * Nothing else changes: no other table, no role settings, no passwords. It
 * prints role and database names only, never a connection string.
 * Replit's workspace and published app use separate databases, so run it with
 * the settings of the one you want to change.
 */
import { Pool } from "pg";

const TABLES: Array<[string, string[]]> = [
  ["public.risk_score_history", ["SELECT", "INSERT"]],
  ["public.monitored_flights", ["SELECT", "INSERT", "UPDATE"]],
  ["public.flight_travelers", ["INSERT"]],
];
const SEQUENCES = [
  "public.risk_score_history_id_seq",
  "public.monitored_flights_id_seq",
  "public.flight_travelers_id_seq",
];

const ident = (s: string) => `"${s.replace(/"/g, '""')}"`;

export function grantStatements(role: string): string[] {
  const r = ident(role);
  return [
    ...TABLES.map(([t, rights]) => `GRANT ${rights.join(", ")} ON ${t} TO ${r}`),
    ...SEQUENCES.map((s) => `GRANT USAGE ON SEQUENCE ${s} TO ${r}`),
  ];
}

async function missing(pool: Pool): Promise<string[]> {
  const out: string[] = [];
  for (const [t, rights] of TABLES) {
    for (const right of rights) {
      const { rows } = await pool.query("select has_table_privilege($1, $2) as ok", [t, right]);
      if (!rows[0]?.ok) out.push(`${t} ${right}`);
    }
  }
  for (const s of SEQUENCES) {
    const { rows } = await pool.query("select has_sequence_privilege($1, 'USAGE') as ok", [s]);
    if (!rows[0]?.ok) out.push(`${s} USAGE`);
  }
  return out;
}

async function main() {
  const apply = process.argv.includes("--apply");
  const runtimeUrl = process.env.DATABASE_RUNTIME_URL;
  const ownerUrl = process.env.DATABASE_URL;
  if (!runtimeUrl || !ownerUrl) {
    console.log("Needs both DATABASE_RUNTIME_URL (the server's login) and DATABASE_URL (the owner).");
    console.log("Without DATABASE_RUNTIME_URL the server already runs as the owner, and nothing needs granting.");
    process.exit(runtimeUrl ? 1 : 0);
  }
  const runtime = new Pool({ connectionString: runtimeUrl, max: 1 });
  const owner = new Pool({ connectionString: ownerUrl, max: 1 });
  try {
    const me = (await runtime.query("select current_user as role, current_database() as db")).rows[0];
    const own = (await owner.query("select current_user as role, current_database() as db")).rows[0];
    console.log(`Server login: ${me.role} on database ${me.db}`);
    console.log(`Owner login:  ${own.role} on database ${own.db}`);
    if (me.db !== own.db) throw new Error("The two logins point at different databases; stopping.");
    if (me.role === own.role) { console.log("The server already runs as the owner; nothing to grant."); return; }

    const before = await missing(runtime);
    if (before.length === 0) { console.log("Server login already has everything tracking needs."); return; }
    console.log(`Missing: ${before.join(", ")}`);
    const statements = grantStatements(me.role);
    console.log(apply ? "Granting:" : "Would grant (run again with --apply):");
    for (const s of statements) console.log(`  ${s};`);
    if (!apply) return;

    const client = await owner.connect();
    try {
      await client.query("BEGIN");
      for (const s of statements) await client.query(s);
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      throw err;
    } finally {
      client.release();
    }
    const after = await missing(runtime);
    if (after.length) throw new Error(`Still missing after granting: ${after.join(", ")}`);
    console.log("Done: checked as the server login, it can now read and save scores. Restart the server.");
  } finally {
    await runtime.end();
    await owner.end();
  }
}

if (process.argv[1] && /grant_tracking_access/.test(process.argv[1])) {
  main().catch((err) => {
    console.error("Failed:", err?.message || err);
    process.exit(1);
  });
}
