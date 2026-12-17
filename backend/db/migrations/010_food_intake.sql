CREATE TABLE studio_intake_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind TEXT NOT NULL CHECK (kind IN ('tiktok','discovery')),
  state TEXT NOT NULL DEFAULT 'active' CHECK (state IN ('active','paused','stopped','closed')),
  actor_id UUID NOT NULL REFERENCES users(id),
  cycle BIGINT,
  settings JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  closed_at TIMESTAMPTZ
);
CREATE INDEX studio_intake_recent_idx ON studio_intake_runs(kind,created_at DESC);
CREATE UNIQUE INDEX studio_intake_one_active_idx ON studio_intake_runs(kind)
  WHERE kind='discovery' AND state IN ('active','paused');

CREATE TABLE studio_discovery_settings (
  id BOOLEAN PRIMARY KEY DEFAULT true CHECK (id),
  revision INTEGER NOT NULL DEFAULT 0,
  settings JSONB NOT NULL,
  actor_id UUID NOT NULL REFERENCES users(id),
  cycle BIGINT NOT NULL DEFAULT 0,
  next_at TIMESTAMPTZ
);

ALTER TABLE studio_collection_queue DROP CONSTRAINT studio_collection_queue_kind_check;
ALTER TABLE studio_collection_queue ADD CONSTRAINT studio_collection_queue_kind_check
  CHECK (kind IN ('collect','refresh','extract','tiktok','discovery-index','discovery-article'));
ALTER TABLE studio_collection_queue ADD COLUMN intake_run_id UUID REFERENCES studio_intake_runs(id);
ALTER TABLE studio_collection_queue ADD CONSTRAINT studio_collection_queue_intake_check
  CHECK ((intake_run_id IS NOT NULL) = (kind IN ('tiktok','discovery-index','discovery-article')));
CREATE INDEX studio_intake_jobs_idx ON studio_collection_queue(intake_run_id,created_at,id);

CREATE TABLE studio_tiktok_videos (
  video_id TEXT PRIMARY KEY,
  canonical_url TEXT NOT NULL,
  latest_job_id UUID NOT NULL REFERENCES studio_collection_queue(id),
  reviewed_at TIMESTAMPTZ,
  reviewed_by UUID REFERENCES users(id)
);

CREATE TABLE studio_intake_provider_limits (
  provider TEXT PRIMARY KEY,
  available_at TIMESTAMPTZ NOT NULL,
  reason TEXT NOT NULL
);

ALTER TABLE ai_extraction_candidates ADD COLUMN intake_decision TEXT CHECK (intake_decision IN ('rejected'));
ALTER TABLE ai_extraction_candidates ADD COLUMN intake_decided_by UUID REFERENCES users(id);
ALTER TABLE ai_extraction_candidates ADD COLUMN intake_decided_at TIMESTAMPTZ;
