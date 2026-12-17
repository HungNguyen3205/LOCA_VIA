-- Task 04: bản trích xuất và bản nháp biên tập, tách khỏi food_places.
CREATE TABLE ai_extraction_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id UUID NOT NULL REFERENCES collector_sources(id) ON DELETE CASCADE,
  requested_by UUID NOT NULL REFERENCES users(id),
  fingerprint TEXT NOT NULL,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  prompt_version TEXT NOT NULL,
  schema_version TEXT NOT NULL,
  area_hint TEXT,
  status TEXT NOT NULL CHECK (status IN ('processing', 'completed', 'insufficient', 'failed', 'permission_required')),
  attempts INTEGER NOT NULL DEFAULT 1 CHECK (attempts > 0),
  candidate_count INTEGER NOT NULL DEFAULT 0,
  error_code TEXT,
  retryable BOOLEAN NOT NULL DEFAULT false,
  usage JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX ai_extraction_fingerprint_idx ON ai_extraction_jobs(source_id, fingerprint)
  WHERE status <> 'permission_required';
CREATE INDEX ai_extraction_history_idx ON ai_extraction_jobs(source_id, created_at DESC);
CREATE INDEX ai_extraction_active_idx ON ai_extraction_jobs(started_at) WHERE status = 'processing';

CREATE TABLE ai_extraction_candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES ai_extraction_jobs(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  original JSONB NOT NULL,
  edited JSONB,
  edited_by UUID REFERENCES users(id),
  edited_at TIMESTAMPTZ,
  submission_id UUID UNIQUE REFERENCES place_submissions(id),
  UNIQUE (job_id, position)
);

-- Thu hồi quyền/hết hạn qua Collector sẽ đồng thời dọn dẫn chứng đã sao chép.
CREATE FUNCTION revoke_food_extraction() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.document->'rights'->>'storage' IS DISTINCT FROM 'allowed'
     OR NEW.document->'rights'->>'ai' IS DISTINCT FROM 'allowed'
     OR (NEW.document->'rights'->>'retentionUntil')::timestamptz <= now() THEN
    UPDATE place_submissions SET payload = '{"type":"ai_extraction","sourceUnavailable":true}'::jsonb,
      status = CASE WHEN status = 'PENDING' THEN 'HIDDEN'::content_status ELSE status END
    WHERE id IN (
      SELECT c.submission_id FROM ai_extraction_candidates c JOIN ai_extraction_jobs j ON j.id = c.job_id
      WHERE j.source_id = NEW.id AND c.submission_id IS NOT NULL
    );
    DELETE FROM ai_extraction_candidates c USING ai_extraction_jobs j
      WHERE c.job_id = j.id AND j.source_id = NEW.id;
    UPDATE ai_extraction_jobs SET status = 'permission_required', candidate_count = 0,
      retryable = false, error_code = 'AI_NOT_ALLOWED', completed_at = now()
      WHERE source_id = NEW.id AND status <> 'permission_required';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER collector_extraction_retention AFTER UPDATE OF document ON collector_sources
  FOR EACH ROW EXECUTE FUNCTION revoke_food_extraction();
