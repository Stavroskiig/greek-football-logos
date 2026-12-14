-- Only rewrite legacy local assets. Keep absolute URLs, custom uploads and
-- paths already organized by sport untouched, including on repeated runs.
UPDATE team_logo AS logo
SET path = regexp_replace(logo.path, '^(/?assets/logos/)', '\1football/men/')
FROM team AS t
WHERE logo.team_id = t.id
  AND t.sport = 'FOOTBALL' AND t.gender = 'MEN'
  AND logo.path ~ '^/?assets/logos/(?!football/|volleyball/)';

UPDATE logo_suggestion
SET logo_image_path = regexp_replace(logo_image_path, '^(/?assets/logos/)', '\1football/men/')
WHERE sport = 'FOOTBALL' AND gender = 'MEN'
  AND logo_image_path ~ '^/?assets/logos/(?!football/|volleyball/)';
