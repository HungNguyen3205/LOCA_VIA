-- feedback_db (draft)
CREATE TYPE content_status AS ENUM ('DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'HIDDEN');
CREATE TYPE media_type AS ENUM ('IMAGE', 'VIDEO');

CREATE TABLE feedback (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL,
  place_id    UUID NOT NULL,
  checkin_id  UUID NOT NULL,             -- RULE-01: bắt buộc check-in hợp lệ
  rating      SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  text        TEXT,
  status      content_status NOT NULL DEFAULT 'PENDING',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE media (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  feedback_id  UUID REFERENCES feedback(id) ON DELETE CASCADE,
  owner_id     UUID NOT NULL,
  type         media_type NOT NULL,
  storage_key  TEXT NOT NULL,            -- key trong S3; DB chỉ lưu metadata
  size_bytes   BIGINT,
  status       content_status NOT NULL DEFAULT 'PENDING',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE reports (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id  UUID,
  target_type  TEXT NOT NULL,            -- feedback / media / place / guide
  target_id    UUID NOT NULL,
  reason       TEXT NOT NULL,
  resolution   TEXT,
  resolved_by  UUID,
  resolved_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE moderation_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id    UUID NOT NULL,
  target_type TEXT NOT NULL,
  target_id   UUID NOT NULL,
  action      TEXT NOT NULL,             -- approve / reject / hide
  note        TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
