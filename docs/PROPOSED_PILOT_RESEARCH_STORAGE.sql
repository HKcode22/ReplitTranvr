-- PROPOSAL ONLY: DO NOT AUTO-RUN ON USER'S EXISTING DATABASE.
-- Isolated experimental metadata, not UV022 or production customer records.
-- Owner must review schema policy/rights and take a backup before authorization.
CREATE SCHEMA IF NOT EXISTS pilot_research;
CREATE TABLE IF NOT EXISTS pilot_research.source_manifest (
  source_id text PRIMARY KEY,
  provider text NOT NULL,
  source_sha256 char(64) NOT NULL,
  original_uri text,
  acquired_at_utc timestamptz,
  issued_at_utc timestamptz,
  received_at_utc timestamptz,
  durable_at_utc timestamptz,
  rights_state text NOT NULL CHECK (rights_state IN ('RESEARCH_UNVERIFIED','RESEARCH_APPROVED','COMMERCIAL_APPROVED')),
  custody_state text NOT NULL CHECK (custody_state IN ('SOURCE_METADATA_ONLY','ORIGINAL_VERIFIED')),
  created_at_utc timestamptz NOT NULL DEFAULT now(),
  CHECK (received_at_utc IS NULL OR issued_at_utc IS NULL OR received_at_utc>=issued_at_utc),
  CHECK (durable_at_utc IS NULL OR received_at_utc IS NULL OR durable_at_utc>=received_at_utc)
);
CREATE TABLE IF NOT EXISTS pilot_research.experiment (
  experiment_id text PRIMARY KEY,
  git_sha char(40) NOT NULL,
  source_manifest_sha256 char(64) NOT NULL,
  feature_schema_sha256 char(64) NOT NULL,
  train_start date NOT NULL,
  train_end date NOT NULL,
  calibration_start date,
  calibration_end date,
  development_start date NOT NULL,
  development_end date NOT NULL,
  target text NOT NULL CHECK (target IN ('cancellation','material_60','operated_15','operated_30','operated_60','operated_120','operated_minutes_q10','operated_minutes_q50','operated_minutes_q90')),
  algorithm text NOT NULL,
  parameters_json jsonb NOT NULL,
  result_json jsonb,
  research_only boolean NOT NULL DEFAULT true CHECK (research_only),
  holdout_evaluated boolean NOT NULL DEFAULT false CHECK (NOT holdout_evaluated),
  created_at_utc timestamptz NOT NULL DEFAULT now(),
  CHECK (train_start<=train_end AND development_start>train_end AND development_start<=development_end)
);
CREATE TABLE IF NOT EXISTS pilot_research.model_artifact (
  model_id text PRIMARY KEY,
  experiment_id text NOT NULL REFERENCES pilot_research.experiment(experiment_id),
  artifact_sha256 char(64) NOT NULL,
  artifact_uri text NOT NULL,
  artifact_format text NOT NULL,
  source_commit_sha char(40) NOT NULL,
  customer_ready boolean NOT NULL DEFAULT false CHECK (NOT customer_ready),
  created_at_utc timestamptz NOT NULL DEFAULT now()
);
-- Do not grant production service account write permissions here.
-- Keep artifact binaries in separately controlled durable object storage;
-- don't put customer PNR, passport, or secret/provider tokens in JSON.
