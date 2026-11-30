-- Một database duy nhất cho backend (modular monolith).
CREATE DATABASE locavia;

\c locavia
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
-- Bật khi triển khai tìm kiếm bằng embeddings:
-- CREATE EXTENSION IF NOT EXISTS vector;
