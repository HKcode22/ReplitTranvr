// Candidate ONLY for existing B0062 tables. No connection or execution.
// Must be coordinated with private epoch, all calendar/draw callers,
// dependent FKs, singleton authority and both cycles' retention.
const SHA=/^[a-f0-9]{64}$/;
export function buildCycleCalendarDrawNamespaceCandidate(c1Calendar,c2Calendar){
 if(typeof c1Calendar!=="string"||typeof c2Calendar!=="string"||!SHA.test(c1Calendar)||!SHA.test(c2Calendar)||c1Calendar===c2Calendar)throw Error("UV022_CYCLE_CALENDAR_DISTINCT_PINS_REQUIRED");
 return [
 "LOCK TABLE clean.adb_phase6_calendar_day, clean.adb_sampling_draw IN ACCESS EXCLUSIVE MODE NOWAIT",
 "ALTER TABLE clean.adb_phase6_calendar_day ADD COLUMN cycle_namespace smallint NOT NULL DEFAULT 1 CHECK (cycle_namespace IN (1,2))",
 "ALTER TABLE clean.adb_sampling_draw ADD COLUMN cycle_namespace smallint NOT NULL DEFAULT 1 CHECK (cycle_namespace IN (1,2))",
 "ALTER TABLE clean.adb_phase6_calendar_day ADD CONSTRAINT uv022_calendar_namespace_pin CHECK ((cycle_namespace=1 AND calendar_hash='"+c1Calendar+"') OR (cycle_namespace=2 AND calendar_hash='"+c2Calendar+"'))",
 "ALTER TABLE clean.adb_sampling_draw DROP CONSTRAINT adb_sampling_draw_run_day_index_fkey",
 "ALTER TABLE clean.adb_phase6_calendar_day DROP CONSTRAINT adb_phase6_calendar_day_pkey, DROP CONSTRAINT adb_phase6_calendar_day_budget_day_id_key, ADD PRIMARY KEY (cycle_namespace,run_day_index), ADD UNIQUE (cycle_namespace,budget_day_id)",
 "ALTER TABLE clean.adb_sampling_draw DROP CONSTRAINT adb_sampling_draw_run_day_index_slot_id_key, ADD UNIQUE (cycle_namespace,run_day_index,slot_id), ADD CONSTRAINT adb_sampling_draw_cycle_day_fkey FOREIGN KEY(cycle_namespace,run_day_index) REFERENCES clean.adb_phase6_calendar_day(cycle_namespace,run_day_index)",
 // Backfill defaults are temporary; future writers must bind cycle explicitly.
 "ALTER TABLE clean.adb_phase6_calendar_day ALTER COLUMN cycle_namespace DROP DEFAULT",
 "ALTER TABLE clean.adb_sampling_draw ALTER COLUMN cycle_namespace DROP DEFAULT"
 ];
}
