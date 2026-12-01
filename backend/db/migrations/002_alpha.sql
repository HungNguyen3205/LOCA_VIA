-- 002 – bổ sung cho bản Alpha: nguồn xác minh quán, phân biệt dữ liệu demo, check-in không lưu toạ độ,
-- feedback 1 lần / check-in, thông tin kiểm duyệt. Chỉ THÊM cột/ràng buộc – không xoá dữ liệu cũ.

CREATE EXTENSION IF NOT EXISTS unaccent;  -- tìm kiếm tiếng Việt không dấu (có sẵn trong PostgreSQL contrib)

-- ========== places ==========
ALTER TABLE food_places
  ADD COLUMN IF NOT EXISTS place_type TEXT,                         -- quan-an / ca-phe / xe-day (icon khi phóng gần)
  ADD COLUMN IF NOT EXISTS signature_dish TEXT,                     -- món đặc trưng (tên hiển thị)
  ADD COLUMN IF NOT EXISTS signature_dish_en TEXT,
  ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT false,  -- dữ liệu demo: KHÔNG trả ra ở production
  ADD COLUMN IF NOT EXISTS verified_at DATE,                        -- ngày nhóm xác minh địa chỉ/toạ độ
  ADD COLUMN IF NOT EXISTS verification_sources TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS price_source TEXT,                       -- nguồn của giá (NULL = chưa xác minh)
  ADD COLUMN IF NOT EXISTS hours_source TEXT;                       -- nguồn của giờ mở cửa

DO $$ BEGIN
  ALTER TABLE food_places ADD CONSTRAINT food_places_price_range CHECK (price_min_vnd IS NULL OR price_max_vnd IS NULL OR price_min_vnd <= price_max_vnd);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ========== check-in ==========
-- Chỉ lưu kết quả nghiệp vụ (khoảng cách, độ chính xác đã làm tròn) – KHÔNG lưu lat/lng (RULE-03)
ALTER TABLE check_ins ADD COLUMN IF NOT EXISTS accuracy_meters SMALLINT;
CREATE INDEX IF NOT EXISTS check_ins_user_place_idx ON check_ins (user_id, place_id, created_at DESC);

-- ========== feedback ==========
ALTER TABLE feedback
  ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS review_note TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS feedback_checkin_uidx ON feedback (checkin_id);  -- 1 feedback / check-in
CREATE INDEX IF NOT EXISTS feedback_place_status_idx ON feedback (place_id, status, created_at DESC);

DO $$ BEGIN
  ALTER TABLE feedback ADD CONSTRAINT feedback_text_len CHECK (text IS NULL OR char_length(text) <= 1000);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ========== users ==========
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_uidx ON users (lower(email));
