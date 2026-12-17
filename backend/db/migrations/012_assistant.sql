-- Trợ lý AI đi qua backend: loại món cho thực đơn + đếm lượt hỏi theo ngày (AI_DAILY_QUOTA_PER_USER).
-- Chỉ THÊM cột/bảng. Không lưu nội dung câu hỏi, không lưu vị trí người dùng (RULE-03).

-- Loại món dùng cho gợi ý của AI: món khô / món nước / tráng miệng. NULL = chưa phân loại.
ALTER TABLE menu_items
  ADD COLUMN IF NOT EXISTS dish_kind TEXT CHECK (dish_kind IN ('kho', 'nuoc', 'trang_mieng'));

-- Số lượt hỏi AI của mỗi người dùng trong một ngày (giờ Việt Nam)
CREATE TABLE IF NOT EXISTS assistant_usage (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day     DATE NOT NULL,
  count   INTEGER NOT NULL DEFAULT 0 CHECK (count >= 0),
  PRIMARY KEY (user_id, day)
);
