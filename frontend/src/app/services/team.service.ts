import { leagueBadge } from './league-badge';
import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';
import { Observable, of, forkJoin } from 'rxjs';
import { catchError, map, shareReplay, tap, retry } from 'rxjs/operators';
import { Team } from '../models/team';
import { Gender, League, Sport } from '../models/league';
import { TagService } from './tag.service';

import { environment } from '../../environments/environment';

export interface Page<T> {
  content: T[];
  pageable: any;
  last: boolean;
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
  sort: any;
  first: boolean;
  numberOfElements: number;
  empty: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class TeamService {
  private apiUrl = `${environment.apiUrl}/teams`;

  private manifestPaths$!: Observable<Map<string, string>>;

  constructor(
    private http: HttpClient,
    @Inject(PLATFORM_ID) private platformId: Object,
    private tagService: TagService
  ) {
    this.initManifestPaths();
  }

  private initManifestPaths() {
    const timestamp = new Date().getTime();
    this.manifestPaths$ = this.http.get<any[]>(`/assets/logos-manifest.json?t=${timestamp}`).pipe(
      map(manifest => {
        const pathMap = new Map<string, string>();
        manifest.forEach(item => {
          const sport = item.sport || 'FOOTBALL';
          const gender = item.gender || 'MEN';
          pathMap.set(`${sport}:${gender}:${item.name}`, item.path);
          if (!pathMap.has(item.name)) {
            pathMap.set(item.name, item.path);
          }
        });
        return pathMap;
      }),
      catchError(err => {
        console.error('Failed to load logos-manifest.json for path mapping', err);
        return of(new Map<string, string>());
      }),
      shareReplay(1)
    );
  }

  getManifestPaths(): Observable<Map<string, string>> {
    return this.manifestPaths$;
  }

  getTeams(league?: string, searchTerm?: string, page: number = 0, size: number = 50, forceRefresh: boolean = false, sport?: Sport, gender?: Gender): Observable<Page<Team>> {
    let url = `${this.apiUrl}?page=${page}&size=${size}`;
    if (sport) url += `&sport=${encodeURIComponent(sport)}`;
    if (gender) url += `&gender=${encodeURIComponent(gender)}`;
    if (league) url += `&league=${encodeURIComponent(league)}`;
    if (searchTerm) url += `&search=${encodeURIComponent(searchTerm)}`;
    if (forceRefresh && isPlatformBrowser(this.platformId)) {
      sessionStorage.setItem('force_refresh_timestamp', new Date().getTime().toString());
    }

    let timestamp = '';
    if (isPlatformBrowser(this.platformId)) {
      timestamp = sessionStorage.getItem('force_refresh_timestamp') || '';
    }

    if (forceRefresh || timestamp) {
      const t = forceRefresh ? new Date().getTime() : timestamp;
      url += `&t=${t}`;
    }
    return forkJoin({
      pageData: this.http.get<Page<Team>>(url).pipe(retry({ count: 3, delay: 2000 })),
      manifestPaths: this.manifestPaths$
    }).pipe(
      map(({ pageData, manifestPaths }) => {
        // Handle local cache poisoning during transition (if browser cached the old backend's flat array)
        if (Array.isArray(pageData)) {
          pageData = {
            content: pageData,
            totalElements: pageData.length,
            totalPages: 1,
            last: true,
            size: pageData.length,
            number: 0
          } as any as Page<Team>;
        }

        // Hydrate tags and overwrite DB path with physical path from manifest
        pageData.content = pageData.content.map((Team: Team) => {
          if (Team.historicalLogos) {
            Team.historicalLogos = Team.historicalLogos.map(logo => ({
              ...logo,
              path: logo.path || manifestPaths.get(`${Team.sport || 'FOOTBALL'}:${Team.gender || 'MEN'}:${Team.name}`) || manifestPaths.get(Team.name) || ''
            }));
          }
          return {
            ...Team,
            path: Team.primaryLogo?.path || manifestPaths.get(`${Team.sport || 'FOOTBALL'}:${Team.gender || 'MEN'}:${Team.name}`) || manifestPaths.get(Team.name),
            tags: this.tagService.getTeamTags(Team.id)
          };
        });
        return pageData as Page<Team>;
      }),
      catchError((error) => {
        console.error('Error loading paginated Teams:', error);
        // Return empty page structure on error
        return of({ content: [], last: true, empty: true, totalElements: 0, totalPages: 0, size: size, number: page } as any as Page<Team>);
      })
    );
  }

  getTeamsByIds(ids: string[], searchTerm?: string, page: number = 0, size: number = 50): Observable<Page<Team>> {
    let url = `${this.apiUrl}/by-ids?page=${page}&size=${size}`;
    if (searchTerm) url += `&search=${encodeURIComponent(searchTerm)}`;

    return forkJoin({
      pageData: this.http.post<Page<Team>>(url, ids).pipe(retry({ count: 3, delay: 2000 })),
      manifestPaths: this.manifestPaths$
    }).pipe(
      map(({ pageData, manifestPaths }) => {
        // Hydrate tags and overwrite DB path with physical path from manifest
        pageData.content = pageData.content.map((Team: Team) => {
          if (Team.historicalLogos) {
            Team.historicalLogos = Team.historicalLogos.map(logo => ({
              ...logo,
              path: logo.path || manifestPaths.get(`${Team.sport || 'FOOTBALL'}:${Team.gender || 'MEN'}:${Team.name}`) || manifestPaths.get(Team.name) || ''
            }));
          }
          return {
            ...Team,
            path: Team.primaryLogo?.path || manifestPaths.get(`${Team.sport || 'FOOTBALL'}:${Team.gender || 'MEN'}:${Team.name}`) || manifestPaths.get(Team.name),
            tags: this.tagService.getTeamTags(Team.id)
          };
        });
        return pageData as Page<Team>;
      }),
      catchError((error) => {
        console.error('Error loading paginated Teams by ids:', error);
        return of({ content: [], last: true, empty: true, totalElements: 0, totalPages: 0, size: size, number: page } as any as Page<Team>);
      })
    );
  }

  getTeamById(id: string): Observable<Team> {
    return this.getTeamsByIds([id], undefined, 0, 1).pipe(
      map(page => page.content && page.content.length > 0 ? page.content[0] : null as any)
    );
  }

  deleteTeam(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  updateTeam(id: string, team: Partial<Team>): Observable<Team> {
    return this.http.put<Team>(`${this.apiUrl}/${id}`, team);
  }

  syncTeams(manifestData: any[]): Observable<{ message: string; addedCount: number }> {
    return this.http.post<{ message: string; addedCount: number }>(`${this.apiUrl}/sync`, manifestData);
  }

  addHistoricalLogo(teamId: string, logo: any): Observable<Team> {
    return this.http.post<Team>(`${this.apiUrl}/${teamId}/historical-logos`, logo);
  }

  updateHistoricalLogo(teamId: string, logoId: string, logo: any): Observable<Team> {
    return this.http.put<Team>(`${this.apiUrl}/${teamId}/historical-logos/${logoId}`, logo);
  }

  deleteHistoricalLogo(teamId: string, logoId: string): Observable<Team> {
    return this.http.delete<Team>(`${this.apiUrl}/${teamId}/historical-logos/${logoId}`);
  }

  private readonly leagueNames = new Map<string, string>();

  getLeagueDisplayName(id: string): string {
    return this.leagueNames.get(id) ??
      id.replace(/-(football|volleyball)-(men|women)$/i, '').replace(/-/g, ' ').toUpperCase();
  }

  getLeagues(sport?: Sport, gender?: Gender): Observable<League[]> {
    let url = `${environment.apiUrl}/leagues`;
    const params: string[] = [];
    if (sport) params.push(`sport=${encodeURIComponent(sport)}`);
    if (gender) params.push(`gender=${encodeURIComponent(gender)}`);
    if (params.length > 0) url += `?${params.join('&')}`;
    return this.http.get<League[]>(url).pipe(
      tap(leagues => leagues.forEach(league => this.leagueNames.set(league.id, league.name))),
      retry({ count: 3, delay: 2000 }),
      shareReplay(1)
    );
  }

  getLeagueTeamPath(nameOrId: string, sport?: Sport, gender?: Gender): string {
    return leagueBadge(nameOrId, sport, gender);
  }

  getAllTeams(page: number = 0, size: number = 1000, forceRefresh: boolean = false): Observable<Page<Team>> {
    return this.getTeams(undefined, undefined, page, size, forceRefresh);
  }

  getTeamsManifest(): Observable<Team[]> {
    return this.getAllTeams(0, 2000).pipe(map(page => page.content));
  }
}
