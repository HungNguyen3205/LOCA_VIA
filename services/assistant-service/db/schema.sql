-- assistant_db (draft): quota & log câu hỏi (không lưu GPS thô, hạn chế PII)
CREATE TABLE ai_usage (
  user_id  UUID NOT NULL,
  day      DATE NOT NULL,
  count    INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);

CREATE TABLE ai_queries (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID,
  message     TEXT NOT NULL,
  parsed      JSONB,                 -- dùng để đo câu tìm sai → dữ liệu train
  result_ids  UUID[],
  is_wrong    BOOLEAN,               -- đánh dấu khi review
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
