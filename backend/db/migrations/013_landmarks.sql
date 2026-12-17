-- Cột mốc trên bản đồ (cầu, chùa, chợ…) – trước đây viết cứng trong frontend/landmarks.ts.
-- Lưu trong DB để mở rộng ra nhiều thành phố: bản đồ chỉ hỏi cột mốc trong khung nhìn (GET /api/landmarks?bbox=…).
-- File ảnh / mô hình GLB KHÔNG lưu trong DB: chỉ lưu đường dẫn (public/landmarks/… hoặc URL CDN sau này).

CREATE TABLE IF NOT EXISTS landmarks (
  id                 TEXT PRIMARY KEY CHECK (id ~ '^[a-z0-9-]{2,64}$'),
  name_vi            TEXT NOT NULL CHECK (length(name_vi) BETWEEN 1 AND 120),
  name_en            TEXT NOT NULL CHECK (length(name_en) BETWEEN 1 AND 120),
  city               TEXT NOT NULL DEFAULT 'da-nang',
  location           GEOGRAPHY(Point, 4326) NOT NULL,          -- điểm đặt nhãn / ảnh
  image_url          TEXT,                                     -- ảnh SVG/PNG isometric (dự phòng khi chưa có 3D)
  emoji              TEXT NOT NULL DEFAULT '📍',
  icon_size          INTEGER NOT NULL DEFAULT 96 CHECK (icon_size BETWEEN 32 AND 400),
  -- Mô hình 3D tỉ lệ thật (GLB: 1 đơn vị = 1 m, trục Y lên). NULL = chỉ có ảnh.
  model_url          TEXT,
  model_location     GEOGRAPHY(Point, 4326),                   -- tâm mô hình (có thể khác điểm đặt nhãn)
  model_rotation_deg REAL NOT NULL DEFAULT 0,                  -- dương = ngược chiều kim đồng hồ nhìn từ trên
  model_altitude     REAL NOT NULL DEFAULT 0,
  model_min_zoom     REAL NOT NULL DEFAULT 12 CHECK (model_min_zoom BETWEEN 8 AND 20),
  model_bytes        INTEGER CHECK (model_bytes > 0),
  model_triangles    INTEGER CHECK (model_triangles > 0),
  is_active          BOOLEAN NOT NULL DEFAULT true,
  notes              TEXT,                                     -- ghi chú nội bộ (không trả ra API)
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((model_url IS NULL) = (model_location IS NULL))
);

CREATE INDEX IF NOT EXISTS landmarks_location_gix ON landmarks USING GIST (location);
CREATE INDEX IF NOT EXISTS landmarks_city_idx ON landmarks (city) WHERE is_active;
