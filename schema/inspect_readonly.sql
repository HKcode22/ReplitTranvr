-- Read-only SQL inspection, no table mutations. Print only metadata names, not data.
SELECT current_database() AS database_name, current_user AS role_name;
SELECT nspname AS schema_name
FROM pg_namespace WHERE nspname IN ('clean','public','pilot_ml')
ORDER BY nspname;
SELECT table_schema, table_name
FROM information_schema.tables
WHERE table_schema IN ('clean','pilot_ml')
  AND table_name IN (
    'flight_population','flight_snapshots','flight_outcomes',
    'historical_feature_store','source_files','model_research_runs')
ORDER BY table_schema, table_name;
