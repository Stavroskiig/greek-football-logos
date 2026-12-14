import { Component, Input, Output, EventEmitter, OnInit, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TeamService } from '../../services/team.service';
import { Observable } from 'rxjs';
import { Gender, League, Sport } from '../../models/league';

@Component({
  selector: 'app-league-selector',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './league-selector.component.html'
})
export class LeagueSelectorComponent implements OnInit, OnChanges {
  @Input() selectedLeague: string = '';
  @Input() sport: Sport = 'FOOTBALL';
  @Input() gender: Gender = 'MEN';
  @Output() leagueChange = new EventEmitter<string>();

  leagues$: Observable<League[]>;
  isOpen = false;

  constructor(private TeamService: TeamService) {
    this.leagues$ = this.TeamService.getLeagues(this.sport, this.gender);
  }

  ngOnInit() {
    this.leagues$ = this.TeamService.getLeagues(this.sport, this.gender);
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['sport'] || changes['gender']) {
      this.leagues$ = this.TeamService.getLeagues(this.sport, this.gender);
    }
  }

  onLeagueSelect(league: string) {
    this.selectedLeague = league;
    this.leagueChange.emit(league);
    this.isOpen = false;
  }

  toggleDropdown() {
    this.isOpen = !this.isOpen;
  }

  closeDropdown() {
    this.isOpen = false;
  }

  getLeagueTeamPath(leagueId: string): string {
    return this.TeamService.getLeagueTeamPath(leagueId, this.sport, this.gender);
  }

  getDisplayName(leagueId: string): string {
    if (!leagueId) return '🌍 All Leagues';
    
    return this.TeamService.getLeagueDisplayName(leagueId);
  }

  onImageError(event: Event): void {
    const target = event.target as HTMLImageElement;
    if (target) {
      target.style.display = 'none';
    }
  }
} 
