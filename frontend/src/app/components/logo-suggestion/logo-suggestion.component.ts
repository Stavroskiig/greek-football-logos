import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Subject, Subscription, of, firstValueFrom } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap, catchError } from 'rxjs/operators';
import { LogoSuggestionService, LogoSuggestion } from '../../services/logo-suggestion.service';
import { TeamService } from '../../services/team.service';
import { Team } from '../../models/team';
import { Gender, League, Sport } from '../../models/league';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-logo-suggestion',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, TranslatePipe],
  templateUrl: './logo-suggestion.component.html'
})
export class LogoSuggestionComponent implements OnInit, OnDestroy {
  suggestionForm: FormGroup;
  isSubmitting = false;
  submitErrorKey: string | null = null;
  submitSuccessKey: string | null = null;

  // Club Mode: 'EXISTING' or 'NEW'
  clubMode: 'EXISTING' | 'NEW' = 'EXISTING';
  selectedTeam: Team | null = null;
  teamSearchTerm: string = '';
  searchResults: Team[] = [];
  isSearchingTeams = false;

  // Logo Source: 'URL' or 'FILE'
  logoSourceMode: 'URL' | 'FILE' = 'URL';
  imagePreviewUrl: string | null = null;
  imagePreviewState: 'idle' | 'loading' | 'loaded' | 'error' = 'idle';

  // File Upload State
  selectedFile: File | null = null;
  selectedFileBase64: string | null = null;
  fileErrorKey: string | null = null;
  isDragging = false;

  availableLeagues: League[] = [];

  private teamSearchSubject = new Subject<string>();
  private teamSearchSub?: Subscription;

  constructor(
    private fb: FormBuilder,
    private suggestionService: LogoSuggestionService,
    private teamService: TeamService
  ) {
    this.suggestionForm = this.fb.group({
      sport: ['FOOTBALL', Validators.required],
      gender: ['MEN', Validators.required],
      teamName: ['', Validators.required],
      teamId: [''],
      eps: ['', Validators.required],
      senderEmail: ['', [Validators.required, Validators.email]],
      url: ['', [Validators.required, this.urlValidator()]]
    });
  }

  ngOnInit(): void {
    this.setupTeamSearch();
    this.loadLeagues();
  }

  ngOnDestroy(): void {
    if (this.teamSearchSub) {
      this.teamSearchSub.unsubscribe();
    }
  }

  private loadLeagues(): void {
    const sport = this.suggestionForm.get('sport')?.value as Sport || 'FOOTBALL';
    const gender = this.suggestionForm.get('gender')?.value as Gender || 'MEN';
    this.teamService.getLeagues(sport, gender).pipe(
      catchError(() => of([]))
    ).subscribe(leagues => {
      this.availableLeagues = leagues || [];
    });
  }

  onCategoryChange(): void {
    this.clearSelectedTeam();
    this.loadLeagues();
  }

  private setupTeamSearch(): void {
    this.teamSearchSub = this.teamSearchSubject.pipe(
      debounceTime(250),
      distinctUntilChanged(),
      switchMap((term: string) => {
        const clean = term.trim();
        if (!clean) {
          this.isSearchingTeams = false;
          return of({ content: [] });
        }
        this.isSearchingTeams = true;
        const sport = this.suggestionForm.get('sport')?.value as Sport || 'FOOTBALL';
        const gender = this.suggestionForm.get('gender')?.value as Gender || 'MEN';
        return this.teamService.getTeams(undefined, clean, 0, 10, false, sport, gender).pipe(
          catchError(() => of({ content: [] }))
        );
      })
    ).subscribe({
      next: (page: any) => {
        this.searchResults = page.content || [];
        this.isSearchingTeams = false;
      },
      error: () => {
        this.isSearchingTeams = false;
      }
    });
  }

  setClubMode(mode: 'EXISTING' | 'NEW'): void {
    this.clubMode = mode;
    this.clearSelectedTeam();
  }

  setLogoSourceMode(mode: 'URL' | 'FILE'): void {
    this.logoSourceMode = mode;
    this.fileErrorKey = null;

    if (mode === 'URL') {
      this.removeSelectedFile();
      this.url.setValidators([Validators.required, this.urlValidator()]);
      this.updateUrlPreview(this.url.value);
    } else {
      this.url.clearValidators();
      this.url.setValue('');
      this.imagePreviewUrl = this.selectedFileBase64;
      this.imagePreviewState = this.selectedFileBase64 ? 'loaded' : 'idle';
    }
    this.url.updateValueAndValidity();
  }

  onTeamSearchInput(event: Event): void {
    const term = (event.target as HTMLInputElement).value || '';
    this.teamSearchTerm = term;
    this.teamSearchSubject.next(term);
  }

  selectTeam(team: Team): void {
    this.selectedTeam = team;
    this.searchResults = [];
    this.teamSearchTerm = '';
    const leagueName = team.league?.name || '';
    this.suggestionForm.patchValue({
      teamName: team.name,
      teamId: team.id,
      eps: leagueName
    });
  }

  clearSelectedTeam(): void {
    this.selectedTeam = null;
    this.teamSearchTerm = '';
    this.searchResults = [];
    this.suggestionForm.patchValue({
      teamName: '',
      teamId: '',
      eps: ''
    });
  }

  get teamName() { return this.suggestionForm.get('teamName')!; }
  get eps() { return this.suggestionForm.get('eps')!; }
  get senderEmail() { return this.suggestionForm.get('senderEmail')!; }
  get url() { return this.suggestionForm.get('url')!; }

  isValidUrl(url: string): boolean {
    if (!url) return false;
    const trimmed = url.trim();
    if (!/^https?:\/\//i.test(trimmed)) return false;
    try {
      const parsed = new URL(trimmed);
      if (!['http:', 'https:'].includes(parsed.protocol)) return false;
      // Allow image extensions (even with query params/hashes) or image directory paths
      return /\.(png|jpe?g|gif|svg|webp)($|\?|#)/i.test(trimmed) ||
             /\/(images?|photos?|media|uploads?|logos?|thumbnails?)\//i.test(trimmed);
    } catch {
      return false;
    }
  }

  urlValidator() {
    return (control: any): { [key: string]: any } | null => {
      if (this.logoSourceMode !== 'URL') {
        return null;
      }
      const url = control.value;
      if (!url) {
        return { 'required': true };
      }
      if (!this.isValidUrl(url)) {
        return { 'invalidUrl': true };
      }
      return null;
    };
  }

  onUrlInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.updateUrlPreview(value);
  }

  private updateUrlPreview(rawUrl: string): void {
    const trimmed = (rawUrl || '').trim();
    if (this.isValidUrl(trimmed)) {
      this.imagePreviewUrl = trimmed;
      this.imagePreviewState = 'loading';
    } else {
      this.imagePreviewUrl = null;
      this.imagePreviewState = 'idle';
    }
  }

  onPreviewImageLoad(): void {
    this.imagePreviewState = 'loaded';
  }

  onPreviewImageError(): void {
    this.imagePreviewState = 'error';
  }

  // --- Drag & Drop / File Upload Handlers ---
  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = true;
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = false;
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = false;

    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      this.processFile(files[0]);
    }
  }

  onFileInputChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.processFile(input.files[0]);
    }
  }

  processFile(file: File): void {
    this.fileErrorKey = null;

    // Validate type
    const validTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
    const validExtensions = /\.(png|jpe?g|svg|webp)$/i;
    if (!validTypes.includes(file.type) && !validExtensions.test(file.name)) {
      this.fileErrorKey = 'suggest.file_invalid_type';
      return;
    }

    // Validate size (5MB max)
    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      this.fileErrorKey = 'suggest.file_too_large';
      return;
    }

    this.selectedFile = file;
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      this.selectedFileBase64 = result;
      this.imagePreviewUrl = result;
      this.imagePreviewState = 'loaded';
    };
    reader.onerror = () => {
      this.fileErrorKey = 'suggest.preview_error';
    };
    reader.readAsDataURL(file);
  }

  removeSelectedFile(): void {
    this.selectedFile = null;
    this.selectedFileBase64 = null;
    this.fileErrorKey = null;
    if (this.logoSourceMode === 'FILE') {
      this.imagePreviewUrl = null;
      this.imagePreviewState = 'idle';
    }
  }

  formatFileSize(bytes: number): string {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  isFormValid(): boolean {
    if (this.clubMode === 'EXISTING' && !this.selectedTeam) {
      return false;
    }
    if (this.logoSourceMode === 'URL') {
      if (!this.url.value || !this.isValidUrl(this.url.value)) {
        return false;
      }
    } else {
      if (!this.selectedFileBase64) {
        return false;
      }
    }
    return !this.teamName.invalid && !this.eps.invalid && !this.senderEmail.invalid;
  }

  async onSubmit(): Promise<void> {
    if (!this.isFormValid()) {
      return;
    }

    this.isSubmitting = true;
    this.submitErrorKey = null;
    this.submitSuccessKey = null;

    try {
      const finalUrl = this.logoSourceMode === 'URL'
        ? this.url.value.trim()
        : this.selectedFileBase64;

      const payload: LogoSuggestion = {
        teamName: this.teamName.value.trim(),
        eps: this.eps.value.trim(),
        senderEmail: this.senderEmail.value.trim(),
        url: finalUrl,
        isNewTeam: this.clubMode === 'NEW',
        teamId: this.clubMode === 'EXISTING' && this.selectedTeam?.id ? this.selectedTeam.id : undefined,
        sport: (this.suggestionForm.get('sport')?.value as Sport) || 'FOOTBALL',
        gender: (this.suggestionForm.get('gender')?.value as Gender) || 'MEN',
        status: 'PENDING'
      };

      await firstValueFrom(this.suggestionService.submitSuggestion(payload));

      // Reset form and state after successful submission
      this.suggestionForm.reset({ sport: 'FOOTBALL', gender: 'MEN' });
      this.clearSelectedTeam();
      this.removeSelectedFile();
      this.imagePreviewUrl = null;
      this.imagePreviewState = 'idle';
      this.submitSuccessKey = 'suggest.submit_success';

      setTimeout(() => {
        this.submitSuccessKey = null;
      }, 6000);
    } catch (error) {
      console.error('Error in form submission:', error);
      this.submitErrorKey = 'suggest.submit_error';
    } finally {
      this.isSubmitting = false;
    }
  }
}
