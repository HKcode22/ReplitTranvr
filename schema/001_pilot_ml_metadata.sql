-- Travnr Pilot metadata-only schema design (NOT APPLIED).
-- Purpose: small source/model lineage, not 34 months of BTS flight-level CSV and not UV022's clean schema.
-- Must be applied only after inspecting actual role rights, current grants/backup and independent pilot scope.
-- NO PII, PNR, raw provider bodies, traveler contact data, or existing clean/public mutation.
BEGIN;
CREATE SCHEMA IF NOT EXISTS pilot_ml;
CREATE TABLE IF NOT EXISTS pilot_ml.source_files (
  source_file_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source_name text NOT NULL CHECK (source_name = 'BTS_REPORTING_CARRIER'),
  source_month date NOT NULL,
  source_url text NOT NULL CHECK (source_url LIKE 'https://transtats.bts.gov/PREZIP/%'),
  zip_sha256 char(64) NOT NULL CHECK (zip_sha256 ~ '^[0-9a-f]{64}$'),
  csv_sha256 char(64) NOT NULL CHECK (csv_sha256 ~ '^[0-9a-f]{64}$'),
  csv_size_bytes bigint NOT NULL CHECK (csv_size_bytes > 0),
  observed_at_utc timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source_name, source_month, csv_sha256)
);
CREATE TABLE IF NOT EXISTS pilot_ml.model_research_runs (
  run_id text PRIMARY KEY,
  code_sha char(40) NOT NULL CHECK (code_sha ~ '^[0-9a-f]{40}$'),
  algorithm text NOT NULL,
  target_code text NOT NULL CHECK (target_code = 'BTS_CANCEL_OR_DEP15'),
  train_end date NOT NULL,
  validation_end date NOT NULL,
  holdout_start date NOT NULL,
  model_sha256 char(64) NOT NULL CHECK (model_sha256 ~ '^[0-9a-f]{64}$'),
  input_manifest_sha256 char(64) NOT NULL CHECK (input_manifest_sha256 ~ '^[0-9a-f]{64}$'),
  validation_metrics jsonb NOT NULL,
  artifact_reference text NOT NULL,
  research_only boolean NOT NULL DEFAULT true CHECK (research_only),
  created_at_utc timestamptz NOT NULL DEFAULT now(),
  CHECK (train_end < validation_end AND validation_end < holdout_start)
);
COMMENT ON SCHEMA pilot_ml IS 'Pilot-only model provenance, NOT production flight operations or UV022 scientific acceptance';
COMMENT ON TABLE pilot_ml.source_files IS 'Only official BTS source digests/URI. Keep full raw CSV as separately governed files.';
COMMENT ON TABLE pilot_ml.model_research_runs IS 'Research model metadata only, never a customer-ready serving GO.';
COMMIT;
