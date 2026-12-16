-- Lets people choose a new password through a link emailed to them.
-- Only a fingerprint (SHA-256) of each link's secret is kept, so someone who reads the database can't use the links.
CREATE TABLE password_resets (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER     NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash CHAR(64)    NOT NULL CONSTRAINT password_resets_token_hash_key UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX password_resets_user_id_idx ON password_resets (user_id);

-- When the password last changed. Logins made before then stop working. Empty until the first change.
ALTER TABLE users ADD COLUMN password_changed_at TIMESTAMPTZ;
