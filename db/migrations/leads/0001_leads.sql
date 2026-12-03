-- Leads, WhatsApp clicks and request throttling. One database shared by both landings
-- (every row stores its landing: 'design' | 'architect').
-- Times are ISO-8601 UTC strings (new Date().toISOString()), so text order = time order.

CREATE TABLE IF NOT EXISTS leads (
  id           TEXT PRIMARY KEY,               -- uuid
  created_at   TEXT NOT NULL,
  landing      TEXT NOT NULL,                  -- 'design' | 'architect'
  channel      TEXT NOT NULL DEFAULT 'form',
  name         TEXT NOT NULL,
  phone        TEXT NOT NULL,                  -- normalised 0XXXXXXXXX
  page         TEXT,                           -- page the form was sent from
  landing_page TEXT,                           -- first entry path incl. query string
  referrer     TEXT,
  utm_source   TEXT,
  utm_medium   TEXT,
  utm_campaign TEXT,
  utm_term     TEXT,
  utm_content  TEXT,
  gclid        TEXT,
  device       TEXT,                           -- 'mobile' | 'tablet' | 'desktop'
  status       TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'talked', 'closed')),
  note         TEXT,
  updated_at   TEXT
);
CREATE INDEX IF NOT EXISTS idx_leads_created ON leads (created_at);
CREATE INDEX IF NOT EXISTS idx_leads_status ON leads (status, created_at);
CREATE INDEX IF NOT EXISTS idx_leads_campaign ON leads (utm_campaign);
CREATE INDEX IF NOT EXISTS idx_leads_landing ON leads (landing, created_at);

CREATE TABLE IF NOT EXISTS clicks (
  id           TEXT PRIMARY KEY,               -- uuid
  created_at   TEXT NOT NULL,
  landing      TEXT NOT NULL,
  kind         TEXT NOT NULL DEFAULT 'whatsapp',
  page         TEXT,
  landing_page TEXT,
  referrer     TEXT,
  utm_source   TEXT,
  utm_medium   TEXT,
  utm_campaign TEXT,
  utm_term     TEXT,
  utm_content  TEXT,
  gclid        TEXT,
  device       TEXT
);
CREATE INDEX IF NOT EXISTS idx_clicks_created ON clicks (created_at);
CREATE INDEX IF NOT EXISTS idx_clicks_campaign ON clicks (utm_campaign);
CREATE INDEX IF NOT EXISTS idx_clicks_landing ON clicks (landing, created_at);

-- Throttling: key = "<scope>:<hashed client ip>", ts = epoch ms. Rows older than a day are pruned.
CREATE TABLE IF NOT EXISTS rate_hits (
  key TEXT NOT NULL,
  ts  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rate_hits_key ON rate_hits (key, ts);
CREATE INDEX IF NOT EXISTS idx_rate_hits_ts ON rate_hits (ts);
