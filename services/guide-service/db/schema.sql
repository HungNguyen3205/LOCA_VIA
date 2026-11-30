-- guide_db (draft)
CREATE TYPE application_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

CREATE TABLE guide_applications (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL,
  display_name TEXT NOT NULL,
  bio          TEXT NOT NULL,
  languages    TEXT[] NOT NULL,
  areas        TEXT[] NOT NULL,
  status       application_status NOT NULL DEFAULT 'PENDING',
  reviewed_by  UUID,
  reviewed_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE guide_profiles (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  bio          TEXT NOT NULL,
  languages    TEXT[] NOT NULL,
  areas        TEXT[] NOT NULL,
  is_public    BOOLEAN NOT NULL DEFAULT true,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
