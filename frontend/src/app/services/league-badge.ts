import { Gender, Sport } from '../models/league';
import { badgeFiles } from './league-badges.generated';

// Match both display names and API IDs, including punctuation and Greek final sigma.
function key(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9\u0391-\u03A9]+/g, ' ').trim();
}

const badges = new Map(badgeFiles.map(file => [
  key(file.replace(/\.[^.]+$/, '')), '/assets/league-logos/' + file
]));

export function leagueBadge(nameOrId: string, sport: Sport = 'FOOTBALL', gender: Gender = 'MEN'): string {
  const name = nameOrId.replace(/-(football|volleyball)-(men|women)$/i, '');
  if (sport === 'VOLLEYBALL') {
    return badges.get(key('volleyball/' + gender + '/' + name))
      ?? '/assets/league-logos/volleyball/men/\u0395\u039F\u03A0.png';
  }
  return badges.get(key('football/' + gender + '/' + name))
    ?? badges.get(key('football/men/' + name))
    ?? badges.get('FOOTBALL MEN DEFAULT LEAGUE') ?? '/assets/app-logo/app-logo.png';
}
