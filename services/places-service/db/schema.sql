-- places_db (draft) – PostgreSQL + PostGIS
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE TYPE content_status AS ENUM ('DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'HIDDEN');

CREATE TABLE food_places (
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
CREATE INDEX food_places_location_gix ON food_places USING GIST (location);
CREATE INDEX food_places_status_idx ON food_places (status);

CREATE TABLE menu_items (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  place_id     UUID NOT NULL REFERENCES food_places(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  name_en      TEXT,
  price_vnd    INTEGER,
  is_signature BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE place_photos (
  id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  place_id  UUID NOT NULL REFERENCES food_places(id) ON DELETE CASCADE,
  url       TEXT NOT NULL,
  source    TEXT NOT NULL,           -- RULE-05: nguồn/quyền sử dụng
  license   TEXT
);

CREATE TABLE place_submissions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submitted_by UUID,                 -- user id (auth_db)
  payload      JSONB NOT NULL,
  status       content_status NOT NULL DEFAULT 'PENDING',
  reviewed_by  UUID,
  reviewed_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE import_jobs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  file_name   TEXT NOT NULL,
  created_by  UUID NOT NULL,
  total_rows  INTEGER,
  ok_rows     INTEGER,
  errors      JSONB,                 -- lỗi từng dòng
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
