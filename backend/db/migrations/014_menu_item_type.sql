-- Phân loại từng món trong thực đơn: 'main' (món chính) hoặc 'side' (đồ ăn kèm / gọi thêm)
ALTER TABLE menu_items
  ADD COLUMN IF NOT EXISTS item_type TEXT NOT NULL DEFAULT 'main'
  CHECK (item_type IN ('main', 'side'));
