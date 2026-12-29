CREATE TABLE studio_collection_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  area TEXT NOT NULL,
  keyword_ids UUID[] NOT NULL DEFAULT '{}',
  targets JSONB NOT NULL,
  interval_minutes INTEGER CHECK (interval_minutes BETWEEN 60 AND 10080),
  enabled BOOLEAN NOT NULL DEFAULT false,
  next_run_at TIMESTAMPTZ,
  last_queued_at TIMESTAMPTZ,
  created_by UUID NOT NULL REFERENCES users(id),
  updated_by UUID NOT NULL REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revision INTEGER NOT NULL DEFAULT 0,
  CHECK (NOT enabled OR (interval_minutes IS NOT NULL AND next_run_at IS NOT NULL))
);
CREATE INDEX studio_campaign_due_idx ON studio_collection_campaigns(next_run_at) WHERE enabled;

CREATE TABLE studio_collection_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID REFERENCES studio_collection_campaigns(id),
  job_key TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL CHECK (kind IN ('collect','refresh','extract')),
  target_key TEXT NOT NULL,
  payload JSONB NOT NULL,
  actor_id UUID NOT NULL REFERENCES users(id),
  collector_job_id UUID REFERENCES collector_jobs(id),
  extraction_job_id UUID REFERENCES ai_extraction_jobs(id),
  source_id UUID REFERENCES collector_sources(id),
  state TEXT NOT NULL DEFAULT 'queued' CHECK (state IN ('queued','running','completed','blocked','failed','cancelled')),
  attempts INTEGER NOT NULL DEFAULT 0,
  next_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  started_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  result_code TEXT,
  scheduled BOOLEAN NOT NULL DEFAULT false
);
CREATE INDEX studio_collection_ready_idx ON studio_collection_queue(kind,next_at,created_at) WHERE state='queued';
CREATE INDEX studio_collection_running_idx ON studio_collection_queue(started_at) WHERE state='running';
CREATE UNIQUE INDEX studio_collection_active_target_idx ON studio_collection_queue(kind,target_key) WHERE state IN ('queued','running');

-- Reserve each attempt in PostgreSQL, including failed attempts, across app instances.
CREATE TABLE studio_collection_activity (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  queue_id UUID NOT NULL REFERENCES studio_collection_queue(id),
  action TEXT NOT NULL,
  code TEXT,
  actor_id UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX studio_collection_activity_attempt_idx ON studio_collection_activity(created_at) WHERE action='attempt';
CREATE INDEX studio_collection_activity_queue_idx ON studio_collection_activity(queue_id,id DESC);

CREATE TABLE studio_food_rechecks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  place_id UUID NOT NULL REFERENCES food_places(id),
  case_id UUID REFERENCES studio_food_cases(id),
  field TEXT NOT NULL CHECK (field IN ('price','hours','address','businessStatus')),
  previous_at TIMESTAMPTZ NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('age','source_changed')),
  trigger_key TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open','verified','dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ,
  resolved_by UUID REFERENCES users(id),
  note TEXT,
  UNIQUE(place_id,field,trigger_key)
);
CREATE UNIQUE INDEX studio_recheck_active_idx ON studio_food_rechecks(place_id,field) WHERE state='open';
CREATE INDEX studio_recheck_recent_idx ON studio_food_rechecks(created_at DESC);
