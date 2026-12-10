-- Copy to the agency's shared leads panel (koranga-leads): outcome per row, written by functions/_lib/hub.ts.
--   NULL = not copied (preview projects, rows from before the copy existed)
--   sent | duplicate | failed:<why>, prefixed "test:" for test traffic (cookie lp_test)
-- Run once per database (ALTER TABLE is not idempotent; "duplicate column" means it is already there).
ALTER TABLE leads ADD COLUMN hub_status TEXT;
ALTER TABLE clicks ADD COLUMN hub_status TEXT;
