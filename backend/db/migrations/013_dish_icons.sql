-- Danh mục icon món ăn tùy chỉnh do Admin tạo thêm trong trang "Thêm"
CREATE TABLE IF NOT EXISTS dish_icons (
  key        TEXT PRIMARY KEY,
  name_vi    TEXT NOT NULL,
  name_en    TEXT NOT NULL,
  emoji      TEXT NOT NULL DEFAULT '🍽️',
  icon_url   TEXT NOT NULL,
  color      TEXT NOT NULL,
  soft       TEXT NOT NULL,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
