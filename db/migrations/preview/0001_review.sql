-- Review comments (working/preview project only; never deployed to production).
CREATE TABLE IF NOT EXISTS review_comments (
  id          TEXT PRIMARY KEY,
  parent_id   TEXT,
  page        TEXT NOT NULL,
  anchor      TEXT,
  x           REAL,
  y           REAL,
  doc_x       REAL,
  doc_y       REAL,
  vw          INTEGER,
  device      TEXT,
  design      TEXT,
  author      TEXT NOT NULL,
  body        TEXT NOT NULL,
  resolved    INTEGER NOT NULL DEFAULT 0,
  resolved_by TEXT,
  created_at  TEXT NOT NULL,
  updated_at  TEXT
);
CREATE INDEX IF NOT EXISTS idx_review_page ON review_comments (page, created_at);
CREATE INDEX IF NOT EXISTS idx_review_parent ON review_comments (parent_id);
