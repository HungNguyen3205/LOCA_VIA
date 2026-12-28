-- Đánh dấu quán chuẩn địa phương (#Local) do Admin xác nhận (mặc định false cho quán lấy từ Google Maps)
ALTER TABLE food_places
  ADD COLUMN IF NOT EXISTS is_local BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS food_places_is_local_idx ON food_places(is_local) WHERE is_local = true;

-- Tạo lại view để p.* nhận thêm cột is_local mới
CREATE OR REPLACE VIEW studio_public_food_places AS
  SELECT p.* FROM food_places p LEFT JOIN studio_food_publications pub ON pub.place_id=p.id
  LEFT JOIN place_submissions review ON review.id=pub.case_id
  WHERE NOT p.is_demo AND p.status='APPROVED' AND
    ((pub.case_id IS NULL AND p.source IS DISTINCT FROM 'data_studio' AND studio_can_publish_legacy(p)) OR
     (pub.state='published' AND review.status='APPROVED'
      AND ARRAY['name','address','coordinates'] <@ pub.fields
      AND NOT EXISTS (
        SELECT 1 FROM unnest(pub.fields) k(field)
        WHERE NOT EXISTS (SELECT 1 FROM studio_active_food_facts f WHERE f.case_id=pub.case_id AND f.field=k.field AND f.publishable)
      )));
