-- Phân loại quán ăn thành 3 nhóm: bữa chính (bua-chinh), ăn vặt (an-vat), quán nước (quan-nuoc)
ALTER TABLE food_places
  ADD COLUMN IF NOT EXISTS meal_category TEXT
  CHECK (meal_category IN ('bua-chinh', 'an-vat', 'quan-nuoc'));

CREATE INDEX IF NOT EXISTS food_places_meal_category_idx ON food_places(meal_category);

-- Tạo lại view để p.* nhận thêm cột meal_category mới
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
