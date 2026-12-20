-- Active: 1797493785726@@localhost@5432@aether_db
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  display_name TEXT,
  totp_secret TEXT,
  pending_totp_secret TEXT,
  mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS files (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  file_name VARCHAR(255) NOT NULL,
  object_key VARCHAR(512) UNIQUE NOT NULL,
  file_size BIGINT NOT NULL DEFAULT 0,
  mime_type VARCHAR(120),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS file_shares (
  id SERIAL PRIMARY KEY,
  file_id INTEGER NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  shared_with_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  permission VARCHAR(20) NOT NULL DEFAULT 'Viewer'
    CHECK (permission = 'Viewer'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (file_id, shared_with_user_id)
);

CREATE INDEX IF NOT EXISTS idx_file_shares_shared_with_user_id
  ON file_shares(shared_with_user_id);

INSERT INTO users (email, password_hash)
VALUES ('test@aether.local', 'placeholder_hash_replace_later')
ON CONFLICT (email) DO NOTHING;

INSERT INTO files (user_id, file_name, object_key, file_size, mime_type)
SELECT id, 'welcome.txt', 'users/1/welcome.txt', 128, 'text/plain'
FROM users
WHERE email = 'test@aether.local'
ON CONFLICT (object_key) DO NOTHING;