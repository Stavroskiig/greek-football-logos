INSERT INTO league (id, name, level, sport, gender)
SELECT 'volley-league-volleyball-women', 'VOLLEY LEAGUE', level, sport, gender
FROM league WHERE id = 'a1-volleyball-women' AND sport = 'VOLLEYBALL' AND gender = 'WOMEN'
ON CONFLICT (id) DO NOTHING;

UPDATE team SET league_id = 'volley-league-volleyball-women'
WHERE league_id = 'a1-volleyball-women' AND sport = 'VOLLEYBALL' AND gender = 'WOMEN';

DELETE FROM league WHERE id = 'a1-volleyball-women' AND sport = 'VOLLEYBALL' AND gender = 'WOMEN'
  AND NOT EXISTS (SELECT 1 FROM team WHERE league_id = 'a1-volleyball-women');

-- Change only known filesystem paths, preserving custom uploads and historical records.
UPDATE team_logo l SET path = replace(l.path, '/women/A1/', '/women/VOLLEY LEAGUE/')
FROM team t WHERE t.primary_logo_id = l.id AND t.sport = 'VOLLEYBALL' AND t.gender = 'WOMEN'
  AND l.path LIKE 'assets/logos/volleyball/women/A1/%';

UPDATE team_logo l SET path = replace(l.path, '/men/Α2/ΒΟΡΡΑΣ/', '/men/Α2/')
FROM team t WHERE t.primary_logo_id = l.id AND t.league_id = 'α2-volleyball-men'
  AND l.path LIKE 'assets/logos/volleyball/men/Α2/ΒΟΡΡΑΣ/%';

UPDATE team_logo l SET path = replace(l.path, '/men/Α2/ΝΟΤΟΣ/', '/men/Α2/')
FROM team t WHERE t.primary_logo_id = l.id AND t.league_id = 'α2-volleyball-men'
  AND l.path LIKE 'assets/logos/volleyball/men/Α2/ΝΟΤΟΣ/%';

UPDATE team_logo l SET path = 'assets/logos/volleyball/men/PRE LEAGUE/ΓΕ ΑΛΕΞΑΝΔΡΟΥΠΟΛΗΣ.png'
FROM team t WHERE t.primary_logo_id = l.id AND t.league_id = 'pre-league-volleyball-men'
  AND l.path = 'assets/logos/volleyball/men/Α2/ΓΕ ΑΛΕΞΑΝΔΡΟΥΠΟΛΗΣ.png';

UPDATE team_logo l SET path = 'assets/logos/volleyball/women/A2/ΣΦΑ ΦΟΙΒΟΣ ΜΕΛΙΣΣΙΩΝ.png'
FROM team t WHERE t.primary_logo_id = l.id AND t.league_id = 'a2-volleyball-women'
  AND l.path = 'assets/logos/volleyball/women/PRE LEAGUE/ΣΦΑ ΦΟΙΒΟΣ ΜΕΛΙΣΣΙΩΝ.png';
