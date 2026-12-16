import { Component, OnInit, HostListener, OnDestroy, Inject, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TeamService } from '../../services/team.service';
import { StructuredDataService } from '../../services/structured-data.service';
import { Observable, Subject, Subscription } from 'rxjs';
import { takeUntil, debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { LogoItemComponent } from '../logo-item/logo-item.component';
import { LeagueSelectorComponent } from '../league-selector/league-selector.component';
import { Team } from '../../models/team';
import { Gender, League, Sport } from '../../models/league';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-logo-display',
  standalone: true,
  imports: [CommonModule, FormsModule, LogoItemComponent, LeagueSelectorComponent, TranslatePipe, RouterLink],
  templateUrl: './logo-display.component.html',
  styleUrls: ['./logo-display.component.css']
})
export class LogoDisplayComponent implements OnInit, OnDestroy {
  sport: Sport = 'FOOTBALL';
  gender: Gender = 'MEN';
  isSidebarCollapsed: boolean = true;
  isMobileMenuOpen: boolean = false;
  searchTerm: string = '';
  selectedLeague: string = 'superleague';

  logos: Team[] = [];
  leagues$: Observable<League[]>;

  // Pagination state
  currentPage: number = 0;
  pageSize: number = 50;
  hasMore: boolean = true;
  isLoading: boolean = false;
  totalElements: number = 0;

  showVolleyballBanner = true;
  showHistoryBanner: boolean = true;

  private destroy$ = new Subject<void>();
  private searchSubject = new Subject<string>();
  private logoSubscription?: Subscription;

  private readonly BANNER_STORAGE_KEY = 'historyBannerDismissed';

  private get storageKey(): string {
    return `gfl_selected_league_${this.sport}_${this.gender}`;
  }

  constructor(
    private TeamService: TeamService,
    private structuredDataService: StructuredDataService,
    private route: ActivatedRoute,
    private router: Router,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    if (isPlatformBrowser(this.platformId)) {
      this.showVolleyballBanner = localStorage.getItem('volleyballBannerDismissed') !== 'true';
      const bannerDismissed = localStorage.getItem(this.BANNER_STORAGE_KEY);
      if (bannerDismissed === 'true') {
        this.showHistoryBanner = false;
      }
    }

    this.leagues$ = this.TeamService.getLeagues(this.sport, this.gender);
  }

  ngOnInit() {
    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      takeUntil(this.destroy$)
    ).subscribe(() => {
      this.loadLogos(true);
    });

    this.route.data.pipe(takeUntil(this.destroy$)).subscribe(data => {
      this.sport = (data['sport'] as Sport) || 'FOOTBALL';
      this.gender = (data['gender'] as Gender) || 'MEN';
      this.leagues$ = this.TeamService.getLeagues(this.sport, this.gender);

      // Women's football logos currently import without league folders as Other.
      const defaultLeague = this.sport === 'VOLLEYBALL'
        ? `volley-league-volleyball-${this.gender.toLowerCase()}`
        : this.gender === 'MEN' ? 'superleague' : 'other-football-women';
      if (isPlatformBrowser(this.platformId)) {
        const savedLeague = localStorage.getItem(this.storageKey);
        if (savedLeague === 'a1-volleyball-women') {
          this.selectedLeague = 'volley-league-volleyball-women';
          localStorage.setItem(this.storageKey, this.selectedLeague);
        } else if (savedLeague === 'α2-βορρας-volleyball-men' || savedLeague === 'α2-νοτος-volleyball-men') {
          this.selectedLeague = 'α2-volleyball-men';
          localStorage.setItem(this.storageKey, this.selectedLeague);
        } else {
          this.selectedLeague = savedLeague || defaultLeague;
        }
      } else {
        this.selectedLeague = defaultLeague;
      }

      this.loadLogos(true);
    });

    this.injectStructuredData();
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private injectStructuredData(): void {
    // Inject website and organization structured data
    this.structuredDataService.injectMultipleStructuredData([
      this.structuredDataService.generateWebsiteStructuredData(),
      this.structuredDataService.generateOrganizationStructuredData()
    ]);
  }

  applyFilters() {
    this.searchSubject.next(this.searchTerm + '|' + this.selectedLeague);
  }

  loadLogos(reset: boolean = false, forceRefresh: boolean = false) {
    if (this.isLoading && !reset) return;

    if (reset) {
      if (this.logoSubscription) {
        this.logoSubscription.unsubscribe();
      }
      this.currentPage = 0;
      this.logos = [];
      this.hasMore = true;
    }

    if (!this.hasMore) return;

    this.isLoading = true;

    this.logoSubscription = this.TeamService.getTeams(
      this.selectedLeague,
      this.searchTerm,
      this.currentPage,
      this.pageSize,
      forceRefresh,
      this.sport,
      this.gender
    ).pipe(takeUntil(this.destroy$)).subscribe({
      next: (page) => {
        if (reset) {
          this.logos = page.content;
        } else {
          // Append specific new logos without duplicating
          const newSet = new Set(this.logos.map(l => l.id));
          const uniqueNew = page.content.filter(l => !newSet.has(l.id));
          this.logos = [...this.logos, ...uniqueNew];
        }

        this.totalElements = page.totalElements;
        this.hasMore = !page.last && page.content.length > 0;
        this.currentPage++;
        this.isLoading = false;
      },
      error: () => {
        this.isLoading = false;
        this.hasMore = false;
      }
    });
  }

  @HostListener('window:scroll', ['$event'])
  onScroll(event: Event) {
    if (isPlatformBrowser(this.platformId)) {
      const windowHeight = 'innerHeight' in window ? window.innerHeight : document.documentElement.offsetHeight;
      const body = document.body;
      const html = document.documentElement;
      const docHeight = Math.max(body.scrollHeight, body.offsetHeight, html.clientHeight, html.scrollHeight, html.offsetHeight);
      const windowBottom = windowHeight + window.pageYOffset;

      // Load more if we are within 500px of the bottom
      if (windowBottom >= docHeight - 500) {
        this.loadLogos();
      }
    }
  }

  clearSearch() {
    this.searchTerm = '';
    this.applyFilters();
  }
  
  refreshData() {
    this.loadLogos(true, true);
  }

  dismissVolleyballBanner() {
    this.showVolleyballBanner = false;
    localStorage.setItem('volleyballBannerDismissed', 'true');
  }

  dismissHistoryBanner() {
    this.showHistoryBanner = false;
    if (isPlatformBrowser(this.platformId)) {
      localStorage.setItem(this.BANNER_STORAGE_KEY, 'true');
    }
  }

  clearAllFilters() {
    this.searchTerm = '';
    this.selectedLeague = '';
    if (isPlatformBrowser(this.platformId)) {
      localStorage.removeItem(this.storageKey);
    }
    this.loadLogos(true);
  }

  onLeagueChange(league: string) {
    this.selectedLeague = league;
    if (isPlatformBrowser(this.platformId)) {
      localStorage.setItem(this.storageKey, league);
    }
    this.loadLogos(true);
  }

  selectSport(sport: Sport) {
    this.isMobileMenuOpen = false;
    if (this.sport === sport) return;
    this.navigateToCategory(sport, this.gender);
  }

  selectGender(gender: Gender) {
    this.isMobileMenuOpen = false;
    if (this.gender === gender) return;
    this.navigateToCategory(this.sport, gender);
  }

  toggleSidebar() {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
  }

  toggleMobileMenu() {
    this.isMobileMenuOpen = !this.isMobileMenuOpen;
  }

  private navigateToCategory(sport: Sport, gender: Gender) {
    if (gender === 'WOMEN') {
      this.router.navigate([`/women/${sport.toLowerCase()}`]);
    } else {
      this.router.navigate([`/${sport.toLowerCase()}`]);
    }
  }

  getLeagueTeamPath(leagueId: string): string {
    return this.TeamService.getLeagueTeamPath(leagueId, this.sport, this.gender);
  }

  getDisplayName(leagueId: string): string {
    if (!leagueId) return 'All Leagues';
    return this.TeamService.getLeagueDisplayName(leagueId);
  }

  onImageError(event: Event): void {
    const target = event.target as HTMLImageElement;
    if (target) {
      target.style.display = 'none';
    }
  }

  private normalizeString(str: string): string {
    return str
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9α-ωά-ώ\s]/g, '');
  }
}
