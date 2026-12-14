-- Add sport and gender columns to league, team, and logo_suggestion
ALTER TABLE league ADD COLUMN IF NOT EXISTS sport VARCHAR(50) NOT NULL DEFAULT 'FOOTBALL';
ALTER TABLE league ADD COLUMN IF NOT EXISTS gender VARCHAR(20) NOT NULL DEFAULT 'MEN';

ALTER TABLE team ADD COLUMN IF NOT EXISTS sport VARCHAR(50) NOT NULL DEFAULT 'FOOTBALL';
ALTER TABLE team ADD COLUMN IF NOT EXISTS gender VARCHAR(20) NOT NULL DEFAULT 'MEN';

ALTER TABLE logo_suggestion ADD COLUMN IF NOT EXISTS sport VARCHAR(50) NOT NULL DEFAULT 'FOOTBALL';
ALTER TABLE logo_suggestion ADD COLUMN IF NOT EXISTS gender VARCHAR(20) NOT NULL DEFAULT 'MEN';

CREATE INDEX IF NOT EXISTS idx_league_sport_gender ON league(sport, gender);
CREATE INDEX IF NOT EXISTS idx_team_sport_gender ON team(sport, gender);
CREATE INDEX IF NOT EXISTS idx_logo_suggestion_sport_gender ON logo_suggestion(sport, gender);
