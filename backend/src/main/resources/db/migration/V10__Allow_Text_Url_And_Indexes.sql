-- Allow long image URLs and Base64 data URLs for user logo suggestions
ALTER TABLE logo_suggestion ALTER COLUMN url TYPE TEXT;
ALTER TABLE logo_suggestion ALTER COLUMN logo_image_path TYPE TEXT;

-- Performance indexes for suggestion lookups and status filtering
CREATE INDEX IF NOT EXISTS idx_logo_suggestion_status ON logo_suggestion(status);
CREATE INDEX IF NOT EXISTS idx_logo_suggestion_team_name ON logo_suggestion(lower(team_name));
CREATE INDEX IF NOT EXISTS idx_suggestion_audit_log_suggestion_id ON suggestion_audit_log(suggestion_id);

