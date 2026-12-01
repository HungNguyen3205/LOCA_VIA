-- Collector (Data Studio): kho nguồn, từ khoá, hàng đợi thu thập. Chỉ THÊM bảng, không đụng bảng cũ.
-- Chạy bằng `npm run db:migrate` (mỗi file đã được bọc trong 1 transaction).

CREATE TABLE IF NOT EXISTS collector_keywords (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  text TEXT NOT NULL,
  search_key TEXT NOT NULL,
  keyword_group TEXT NOT NULL CHECK (keyword_group IN ('local', 'dish', 'time', 'area')),
  area TEXT,
  category TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  UNIQUE (keyword_group, search_key)
);

CREATE TABLE IF NOT EXISTS collector_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  platform TEXT NOT NULL CHECK (platform IN ('facebook', 'tiktok', 'website', 'rss', 'manual')),
  canonical_url TEXT,
  external_id TEXT,
  content_hash TEXT,
  document JSONB NOT NULL,
  search_key TEXT NOT NULL DEFAULT '',
  collected_at TIMESTAMPTZ NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS collector_source_url_idx ON collector_sources (canonical_url);
CREATE UNIQUE INDEX IF NOT EXISTS collector_source_external_idx ON collector_sources (platform, external_id);
CREATE UNIQUE INDEX IF NOT EXISTS collector_source_hash_idx ON collector_sources (platform, content_hash) WHERE external_id IS NULL;
CREATE INDEX IF NOT EXISTS collector_source_recent_idx ON collector_sources (collected_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS collector_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  identity TEXT NOT NULL UNIQUE,
  source_id UUID REFERENCES collector_sources(id),
  document JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS collector_job_recent_idx ON collector_jobs (created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS collector_job_source_idx ON collector_jobs (source_id);

CREATE TABLE IF NOT EXISTS collector_source_keywords (
  source_id UUID NOT NULL REFERENCES collector_sources(id) ON DELETE CASCADE,
  keyword_id UUID NOT NULL REFERENCES collector_keywords(id),
  PRIMARY KEY (source_id, keyword_id)
);

INSERT INTO collector_keywords (text, search_key, keyword_group, area, category) VALUES
  ('Quán ăn người Đà Nẵng hay ăn', 'quan an nguoi da nang hay an', 'local', NULL, NULL),
  ('Quán ăn dân địa phương Đà Nẵng', 'quan an dan dia phuong da nang', 'local', NULL, NULL),
  ('Quán ăn bình dân Đà Nẵng', 'quan an binh dan da nang', 'local', NULL, NULL),
  ('Quán ăn trong hẻm Đà Nẵng', 'quan an trong hem da nang', 'local', NULL, NULL),
  ('Quán ăn gia đình Đà Nẵng', 'quan an gia dinh da nang', 'local', NULL, NULL),
  ('Quán ăn lâu đời Đà Nẵng', 'quan an lau doi da nang', 'local', NULL, NULL),
  ('Quán ăn chợ Đà Nẵng', 'quan an cho da nang', 'local', NULL, NULL),
  ('Quán ăn ít khách du lịch Đà Nẵng', 'quan an it khach du lich da nang', 'local', NULL, NULL),
  ('Quán ăn sinh viên Đà Nẵng', 'quan an sinh vien da nang', 'local', NULL, NULL),
  ('Mì Quảng local Đà Nẵng', 'mi quang local da nang', 'dish', NULL, 'mi-quang'),
  ('Bún chả cá gia truyền Đà Nẵng', 'bun cha ca gia truyen da nang', 'dish', NULL, 'bun-cha-ca'),
  ('Bún mắm người Đà Nẵng', 'bun mam nguoi da nang', 'dish', NULL, 'bun-mam'),
  ('Bánh xèo nem lụi bình dân Đà Nẵng', 'banh xeo nem lui binh dan da nang', 'dish', NULL, 'banh-xeo'),
  ('Bánh tráng kẹp Đà Nẵng', 'banh trang kep da nang', 'dish', NULL, 'banh-trang-kep'),
  ('Cơm gà quán gia đình Đà Nẵng', 'com ga quan gia dinh da nang', 'dish', NULL, 'com-ga'),
  ('Hải sản bình dân Đà Nẵng', 'hai san binh dan da nang', 'dish', NULL, 'hai-san'),
  ('Ăn sáng local Đà Nẵng', 'an sang local da nang', 'time', NULL, NULL),
  ('Quán ăn trưa bình dân Đà Nẵng', 'quan an trua binh dan da nang', 'time', NULL, NULL),
  ('Ăn khuya Đà Nẵng', 'an khuya da nang', 'time', NULL, NULL),
  ('Ăn vặt Đà Nẵng', 'an vat da nang', 'time', NULL, NULL),
  ('Quán ăn địa phương Hải Châu', 'quan an dia phuong hai chau', 'area', 'Hải Châu', NULL),
  ('Quán ăn địa phương Thanh Khê', 'quan an dia phuong thanh khe', 'area', 'Thanh Khê', NULL),
  ('Quán ăn địa phương Sơn Trà', 'quan an dia phuong son tra', 'area', 'Sơn Trà', NULL),
  ('Quán ăn địa phương Ngũ Hành Sơn', 'quan an dia phuong ngu hanh son', 'area', 'Ngũ Hành Sơn', NULL),
  ('Quán ăn địa phương Cẩm Lệ', 'quan an dia phuong cam le', 'area', 'Cẩm Lệ', NULL),
  ('Quán ăn địa phương Liên Chiểu', 'quan an dia phuong lien chieu', 'area', 'Liên Chiểu', NULL),
  ('Ăn uống chợ Cồn', 'an uong cho con', 'area', 'Chợ Cồn', NULL),
  ('Ăn uống chợ Hàn', 'an uong cho han', 'area', 'Chợ Hàn', NULL),
  ('Ăn uống chợ Bắc Mỹ An', 'an uong cho bac my an', 'area', 'Chợ Bắc Mỹ An', NULL)
ON CONFLICT (keyword_group, search_key) DO NOTHING;

