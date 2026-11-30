-- Mỗi microservice có database riêng (dùng chung 1 instance PostgreSQL khi dev).
CREATE DATABASE auth_db;
CREATE DATABASE places_db;
CREATE DATABASE checkin_db;
CREATE DATABASE feedback_db;
CREATE DATABASE guide_db;
CREATE DATABASE assistant_db;

\c places_db
CREATE EXTENSION IF NOT EXISTS postgis;
-- Bật khi triển khai tìm kiếm bằng embeddings:
-- CREATE EXTENSION IF NOT EXISTS vector;

\c checkin_db
CREATE EXTENSION IF NOT EXISTS postgis;
