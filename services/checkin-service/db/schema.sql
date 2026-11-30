-- checkin_db (draft). RULE-03: KHÔNG có cột lat/lng thô.
CREATE TABLE check_ins (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          UUID NOT NULL,
  place_id         UUID NOT NULL,
  distance_meters  NUMERIC(6,1) NOT NULL,   -- kết quả nghiệp vụ, không phải tọa độ
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX check_ins_user_idx ON check_ins (user_id, created_at DESC);
