-- auth_db (draft – theo §8.1 MVP Proposal)
CREATE TYPE user_role AS ENUM ('USER', 'TOUR_GUIDE', 'ADMIN');
CREATE TYPE account_status AS ENUM ('ACTIVE', 'LOCKED');

CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          user_role NOT NULL DEFAULT 'USER',
  status        account_status NOT NULL DEFAULT 'ACTIVE',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE profiles (
  user_id      UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT,
  avatar_url   TEXT,
  locale       TEXT NOT NULL DEFAULT 'vi',
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
