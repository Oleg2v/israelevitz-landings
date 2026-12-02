-- Unforgeable per-session author id (edit/delete rights) and login throttling.
ALTER TABLE review_comments ADD COLUMN author_id TEXT;
CREATE TABLE IF NOT EXISTS review_auth_fail (
  ip TEXT NOT NULL,
  ts INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_review_auth_fail ON review_auth_fail (ip, ts);
