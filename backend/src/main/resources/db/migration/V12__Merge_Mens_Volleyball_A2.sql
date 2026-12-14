-- Consolidate only the former men's volleyball divisions. Safe on fresh databases.
INSERT INTO league (id, name, level, sport, gender)
SELECT 'α2-volleyball-men', 'Α2', 0, 'VOLLEYBALL', 'MEN'
WHERE EXISTS (
    SELECT 1 FROM league
    WHERE id IN ('α2-βορρας-volleyball-men', 'α2-νοτος-volleyball-men')
      AND sport = 'VOLLEYBALL' AND gender = 'MEN'
)
ON CONFLICT (id) DO NOTHING;

UPDATE team SET league_id = 'α2-volleyball-men'
WHERE sport = 'VOLLEYBALL' AND gender = 'MEN'
  AND league_id IN ('α2-βορρας-volleyball-men', 'α2-νοτος-volleyball-men');

DELETE FROM league
WHERE sport = 'VOLLEYBALL' AND gender = 'MEN'
  AND id IN ('α2-βορρας-volleyball-men', 'α2-νοτος-volleyball-men')
  AND NOT EXISTS (SELECT 1 FROM team WHERE team.league_id = league.id);
