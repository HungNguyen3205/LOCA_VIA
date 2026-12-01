-- 001 – schema khởi tạo (bản nháp §8.1 MVP Proposal v0.2).
-- Viết dạng "IF NOT EXISTS" để chạy được cả trên database đã từng chạy schema.sql cũ (không mất dữ liệu).
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;  -- gen_random_uuid()
DO $$ BEGIN CREATE TYPE content_status AS ENUM ('DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'HIDDEN'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ========== auth ==========
DO $$ BEGIN CREATE TYPE user_role AS ENUM ('USER', 'TOUR_GUIDE', 'ADMIN'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE account_status AS ENUM ('ACTIVE', 'LOCKED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          user_role NOT NULL DEFAULT 'USER',
  status        account_status NOT NULL DEFAULT 'ACTIVE',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS profiles (
  user_id      UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT,
  avatar_url   TEXT,
  locale       TEXT NOT NULL DEFAULT 'vi',
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ========== places ==========

CREATE TABLE IF NOT EXISTS food_places (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name           TEXT NOT NULL,
  name_en        TEXT,
  address        TEXT NOT NULL,
  district       TEXT,
  location       GEOGRAPHY(Point, 4326) NOT NULL,
  description    TEXT,
  description_en TEXT,
  dish_type      TEXT,               -- mi-quang, banh-trang-kep, ca-phe...
  icon_key       TEXT,               -- icon minh họa trên bản đồ
  price_min_vnd  INTEGER,
  price_max_vnd  INTEGER,
  opening_hours  JSONB,              -- {"mon": "06:00-21:00", ...}; NULL = chưa có thông tin
  rating_avg     NUMERIC(2,1),       -- chỉ tính từ feedback APPROVED (RULE-04)
  rating_count   INTEGER NOT NULL DEFAULT 0,
  status         content_status NOT NULL DEFAULT 'DRAFT',
  source         TEXT,               -- import / submission / admin
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS food_places_location_gix ON food_places USING GIST (location);
CREATE INDEX IF NOT EXISTS food_places_status_idx ON food_places (status);

CREATE TABLE IF NOT EXISTS menu_items (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  place_id     UUID NOT NULL REFERENCES food_places(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  name_en      TEXT,
  price_vnd    INTEGER,
  is_signature BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS place_photos (
  id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  place_id  UUID NOT NULL REFERENCES food_places(id) ON DELETE CASCADE,
  url       TEXT NOT NULL,
  source    TEXT NOT NULL,           -- RULE-05: nguồn/quyền sử dụng
  license   TEXT
);

CREATE TABLE IF NOT EXISTS place_submissions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submitted_by UUID REFERENCES users(id),
  payload      JSONB NOT NULL,
  status       content_status NOT NULL DEFAULT 'PENDING',
  reviewed_by  UUID REFERENCES users(id),
  reviewed_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS import_jobs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  file_name   TEXT NOT NULL,
  created_by  UUID NOT NULL REFERENCES users(id),
  total_rows  INTEGER,
  ok_rows     INTEGER,
  errors      JSONB,                 -- lỗi từng dòng
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ========== checkin ==========
CREATE TABLE IF NOT EXISTS check_ins (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          UUID NOT NULL REFERENCES users(id),
  place_id         UUID NOT NULL REFERENCES food_places(id),
  distance_meters  NUMERIC(6,1) NOT NULL,   -- kết quả nghiệp vụ, không phải tọa độ
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS check_ins_user_idx ON check_ins (user_id, created_at DESC);

-- ========== feedback ==========
DO $$ BEGIN CREATE TYPE media_type AS ENUM ('IMAGE', 'VIDEO'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS feedback (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id),
  place_id    UUID NOT NULL REFERENCES food_places(id),
  checkin_id  UUID NOT NULL REFERENCES check_ins(id), -- RULE-01: bắt buộc check-in hợp lệ
  rating      SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  text        TEXT,
  status      content_status NOT NULL DEFAULT 'PENDING',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS media (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  feedback_id  UUID REFERENCES feedback(id) ON DELETE CASCADE,
  owner_id     UUID NOT NULL REFERENCES users(id),
  type         media_type NOT NULL,
  storage_key  TEXT NOT NULL,            -- key trong S3; DB chỉ lưu metadata
  size_bytes   BIGINT,
  status       content_status NOT NULL DEFAULT 'PENDING',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reports (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id  UUID REFERENCES users(id),
  target_type  TEXT NOT NULL,            -- feedback / media / place / guide
  target_id    UUID NOT NULL,
  reason       TEXT NOT NULL,
  resolution   TEXT,
  resolved_by  UUID REFERENCES users(id),
  resolved_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS moderation_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id    UUID NOT NULL REFERENCES users(id),
  target_type TEXT NOT NULL,
  target_id   UUID NOT NULL,
  action      TEXT NOT NULL,             -- approve / reject / hide
  note        TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ========== guide ==========
DO $$ BEGIN CREATE TYPE application_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS guide_applications (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES users(id),
  display_name TEXT NOT NULL,
  bio          TEXT NOT NULL,
  languages    TEXT[] NOT NULL,
  areas        TEXT[] NOT NULL,
  status       application_status NOT NULL DEFAULT 'PENDING',
  reviewed_by  UUID REFERENCES users(id),
  reviewed_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS guide_profiles (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL UNIQUE REFERENCES users(id),
  display_name TEXT NOT NULL,
  bio          TEXT NOT NULL,
  languages    TEXT[] NOT NULL,
  areas        TEXT[] NOT NULL,
  is_public    BOOLEAN NOT NULL DEFAULT true,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ========== assistant ==========
CREATE TABLE IF NOT EXISTS ai_usage (
  user_id  UUID NOT NULL REFERENCES users(id),
  day      DATE NOT NULL,
  count    INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);

CREATE TABLE IF NOT EXISTS ai_queries (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID REFERENCES users(id),
  message     TEXT NOT NULL,
  parsed      JSONB,                 -- dùng để đo câu tìm sai → dữ liệu train
  result_ids  UUID[],
  is_wrong    BOOLEAN,               -- đánh dấu khi review
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

