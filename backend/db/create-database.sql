-- Tạo user + database cho Locavia trên PostgreSQL cài trên máy.
-- Chạy 1 lần bằng tài khoản postgres:  npm run db:create
-- Sau đó tạo bảng:                     npm run db:migrate  (rồi npm run db:seed)

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'locavia') THEN
    CREATE ROLE locavia LOGIN PASSWORD 'locavia';
  END IF;
END $$;

CREATE DATABASE locavia OWNER locavia;

\c locavia
-- Extension cần quyền superuser nên tạo ở đây (đang chạy bằng postgres)
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS unaccent;
-- Bật khi triển khai tìm kiếm bằng embeddings:
-- CREATE EXTENSION IF NOT EXISTS vector;
