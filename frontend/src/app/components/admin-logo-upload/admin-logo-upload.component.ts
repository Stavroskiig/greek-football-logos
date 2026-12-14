import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, Subscription, of } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap, catchError } from 'rxjs/operators';
import { LogoUploadService, LogoUploadResponse } from '../../services/logo-upload.service';
import { LogoSuggestionService } from '../../services/logo-suggestion.service';
import { TeamService } from '../../services/team.service';
import { Team } from '../../models/team';
import { Gender, Sport } from '../../models/league';

import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-admin-logo-upload',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-logo-upload.component.html',
  styleUrls: ['./admin-logo-upload.component.css']
})
export class AdminLogoUploadComponent implements OnInit, OnDestroy {
  selectedFile: File | null = null;
  imagePreviewUrl: string | null = null;
  imageDimensions: { width: number; height: number } | null = null;

  static readonly DEFAULT_FOLDERS: string[] = [
    'SUPERLEAGUE',
    'SUPERLEAGUE 2',
    'Γ ΕΘΝΙΚΗ',
    'history',
    'women',
    'ΕΠΣ ΑΘΗΝΩΝ',
    'ΕΠΣ ΑΙΤΩΛΟΑΚΑΡΝΑΝΙΑΣ',
    'ΕΠΣ ΑΝΑΤΟΛΙΚΗΣ ΑΤΤΙΚΗΣ',
    'ΕΠΣ ΑΡΓΟΛΙΔΑΣ',
    'ΕΠΣ ΑΡΚΑΔΙΑΣ',
    'ΕΠΣ ΑΡΤΑΣ',
    'ΕΠΣ ΑΧΑΪΑΣ',
    'ΕΠΣ ΒΟΙΩΤΙΑΣ',
    'ΕΠΣ ΓΡΕΒΕΝΩΝ',
    'ΕΠΣ ΔΡΑΜΑΣ',
    'ΕΠΣ ΔΥΤΙΚΗΣ ΑΤΤΙΚΗΣ',
    'ΕΠΣ ΔΩΔΕΚΑΝΗΣΟΥ',
    'ΕΠΣ ΕΒΡΟΥ',
    'ΕΠΣ ΕΥΒΟΙΑΣ',
    'ΕΠΣ ΕΥΡΥΤΑΝΙΑΣ',
    'ΕΠΣ ΖΑΚΥΝΘΟΥ',
    'ΕΠΣ ΗΛΕΙΑΣ',
    'ΕΠΣ ΗΜΑΘΙΑΣ',
    'ΕΠΣ ΗΠΕΙΡΟΥ',
    'ΕΠΣ ΗΡΑΚΛΕΙΟΥ',
    'ΕΠΣ ΘΕΣΠΡΩΤΙΑΣ',
    'ΕΠΣ ΘΕΣΣΑΛΙΑΣ',
    'ΕΠΣ ΘΡΑΚΗΣ',
    'ΕΠΣ ΚΑΒΑΛΑΣ',
    'ΕΠΣ ΚΑΡΔΙΤΣΑΣ',
    'ΕΠΣ ΚΑΣΤΟΡΙΑΣ',
    'ΕΠΣ ΚΕΡΚΥΡΑΣ',
    'ΕΠΣ ΚΕΦΑΛΛΗΝΙΑΣ-ΙΘΑΚΗΣ',
    'ΕΠΣ ΚΙΛΚΙΣ',
    'ΕΠΣ ΚΟΖΑΝΗΣ',
    'ΕΠΣ ΚΟΡΙΝΘΙΑΣ',
    'ΕΠΣ ΚΥΚΛΑΔΩΝ',
    'ΕΠΣ ΛΑΚΩΝΙΑΣ',
    'ΕΠΣ ΛΑΡΙΣΑΣ',
    'ΕΠΣ ΛΑΣΙΘΙΟΥ',
    'ΕΠΣ ΛΕΣΒΟΥ-ΛΗΜΝΟΥ',
    'ΕΠΣ ΜΑΚΕΔΟΝΙΑΣ',
    'ΕΠΣ ΜΕΣΣΗΝΙΑΣ',
    'ΕΠΣ ΞΑΝΘΗΣ',
    'ΕΠΣ ΠΕΙΡΑΙΑ',
    'ΕΠΣ ΠΕΛΛΑΣ',
    'ΕΠΣ ΠΙΕΡΙΑΣ',
    'ΕΠΣ ΠΡΕΒΕΖΑΣ-ΛΕΥΚΑΔΑΣ',
    'ΕΠΣ ΡΕΘΥΜΝΟΥ',
    'ΕΠΣ ΣΑΜΟΥ',
    'ΕΠΣ ΣΕΡΡΩΝ',
    'ΕΠΣ ΤΡΙΚΑΛΩΝ',
    'ΕΠΣ ΦΘΙΩΤΙΔΑΣ',
    'ΕΠΣ ΦΛΩΡΙΝΑΣ',
    'ΕΠΣ ΦΩΚΙΔΑΣ',
    'ΕΠΣ ΧΑΛΚΙΔΙΚΗΣ',
    'ΕΠΣ ΧΑΝΙΩΝ',
    'ΕΠΣ ΧΙΟΥ'
  ];

  selectedSport: Sport = 'FOOTBALL';
  selectedGender: Gender = 'MEN';

  availableFolders: string[] = [...AdminLogoUploadComponent.DEFAULT_FOLDERS];
  selectedFolder: string = 'SUPERLEAGUE';
  customFolder: string = '';
  isCustomFolder: boolean = false;

  filename: string = '';
  
  // Team assignment
  linkToTeam: boolean = false;
  selectedTeam: Team | null = null;
  selectedTeamId: string = '';
  teamSearchTerm: string = '';
  searchResults: Team[] = [];
  isSearchingTeams: boolean = false;
  private teamSearchSubject = new Subject<string>();
  private teamSearchSub?: Subscription;
  private querySub?: Subscription;

  isHistorical: boolean = false;
  startYear: number | null = null;
  endYear: number | null = null;

  // Status
  isUploading: boolean = false;
  uploadSuccess: boolean = false;
  uploadResult: LogoUploadResponse | null = null;
  errorMessage: string | null = null;
  isDragging: boolean = false;

  // Linked Suggestion Review
  sourceSuggestionId: number | null = null;
  sourceLogoUrl: string | null = null;
  isLoadingSuggestedLogo: boolean = false;
  sourceSuggestionApproved: boolean = false;

  constructor(
    private logoUploadService: LogoUploadService,
    private teamService: TeamService,
    private logoSuggestionService: LogoSuggestionService,
    private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    this.loadFolders();
    this.setupTeamSearch();
    this.checkQueryParams();
  }

  ngOnDestroy(): void {
    if (this.teamSearchSub) {
      this.teamSearchSub.unsubscribe();
    }
    if (this.querySub) {
      this.querySub.unsubscribe();
    }
  }

  private checkQueryParams(): void {
    this.querySub = this.route.queryParams.subscribe(params => {
      if (params['suggestionId']) {
        this.sourceSuggestionId = parseInt(params['suggestionId'], 10) || null;
      }

      if (params['teamId']) {
        this.linkToTeam = true;
        this.teamService.getTeamById(params['teamId']).subscribe({
          next: (team) => {
            if (team) {
              this.selectTeam(team);
            }
          },
          error: (err) => console.warn('Could not load team by id from query params', err)
        });
        if (params['teamName'] && !this.filename) {
          this.filename = params['teamName'].trim().replace(/\s+/g, '_') + '.png';
        }
      } else if (params['teamName']) {
        this.linkToTeam = true;
        this.teamSearchTerm = params['teamName'];
        this.onTeamSearchInput(this.teamSearchTerm);
        // Also pre-fill filename if empty
        if (!this.filename) {
          this.filename = params['teamName'].trim().replace(/\s+/g, '_') + '.png';
        }
      }

      if (params['folder']) {
        const targetFolder = params['folder'];
        const matched = this.availableFolders.find(f => f.toLowerCase() === targetFolder.toLowerCase());
        if (matched) {
          this.selectedFolder = matched;
          this.isCustomFolder = false;
        } else {
          this.isCustomFolder = true;
          this.customFolder = targetFolder;
        }
      }

      if (params['logoUrl']) {
        this.sourceLogoUrl = params['logoUrl'];
        const nameHint = params['teamName'] || this.filename || 'logo';
        this.loadSuggestedLogo(params['logoUrl'], nameHint);
      }
    });
  }

  private dataUrlToFile(dataUrl: string, filename: string): File {
    const arr = dataUrl.split(',');
    const mimeMatch = arr[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/png';
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new File([u8arr], filename, { type: mime });
  }

  private loadSuggestedLogo(url: string | null | undefined, suggestedFilename?: string): void {
    if (!url) return;
    const baseName = suggestedFilename ? suggestedFilename.trim().replace(/\s+/g, '_') : 'logo';

    if (url.startsWith('data:')) {
      const ext = url.includes('image/svg') ? '.svg' : (url.includes('image/webp') ? '.webp' : '.png');
      const cleanName = baseName.endsWith(ext) ? baseName : baseName + ext;
      const file = this.dataUrlToFile(url, cleanName);
      this.processFile(file);
      return;
    }

    if (/^https?:\/\//i.test(url)) {
      this.isLoadingSuggestedLogo = true;
      fetch(url)
        .then(res => {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.blob();
        })
        .then(blob => {
          this.isLoadingSuggestedLogo = false;
          const mime = blob.type || 'image/png';
          const ext = mime.includes('svg') ? '.svg' : (mime.includes('webp') ? '.webp' : '.png');
          const cleanName = baseName.endsWith(ext) ? baseName : baseName + ext;
          const file = new File([blob], cleanName, { type: mime });
          this.processFile(file);
        })
        .catch(err => {
          this.isLoadingSuggestedLogo = false;
          console.warn('Could not auto-download image from external URL directly (likely CORS protected):', err);
          this.imagePreviewUrl = url;
          if (!this.filename && suggestedFilename) {
            this.filename = suggestedFilename;
          }
        });
    }
  }

  onCategoryChange(): void {
    this.isCustomFolder = false;
    this.loadFolders();
  }

  loadFolders(): void {
    this.logoUploadService.getAvailableFolders(this.selectedSport, this.selectedGender).subscribe({
      next: (folders: string[]) => {
        if (folders && folders.length > 0) {
          if (this.selectedSport === 'FOOTBALL' && this.selectedGender === 'MEN') {
            const set = new Set<string>([...folders, ...AdminLogoUploadComponent.DEFAULT_FOLDERS]);
            this.availableFolders = Array.from(set);
          } else {
            this.availableFolders = folders;
          }
          if (!this.availableFolders.includes(this.selectedFolder)) {
            this.selectedFolder = this.availableFolders[0];
          }
        }
      },
      error: (err: any) => {
        console.warn('Could not load dynamic folders from API, keeping default list', err);
      }
    });
  }

  setupTeamSearch(): void {
    this.teamSearchSub = this.teamSearchSubject.pipe(
      debounceTime(250),
      distinctUntilChanged(),
      switchMap((term: string) => {
        const cleanTerm = term.trim();
        if (!cleanTerm || cleanTerm.length < 1) {
          this.isSearchingTeams = false;
          return of({ content: [] });
        }
        this.isSearchingTeams = true;
        // Search by name with a light page size (15 results)
        return this.teamService.getTeams(undefined, cleanTerm, 0, 15).pipe(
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
        this.searchResults = [];
      }
    });
  }

  onTeamSearchInput(term: string): void {
    this.teamSearchTerm = term;
    this.teamSearchSubject.next(term);
  }

  selectTeam(team: Team): void {
    this.selectedTeam = team;
    this.selectedTeamId = team.id;
    this.searchResults = [];
    this.teamSearchTerm = '';
  }

  clearSelectedTeam(): void {
    this.selectedTeam = null;
    this.selectedTeamId = '';
    this.searchResults = [];
    this.teamSearchTerm = '';
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.processFile(input.files[0]);
    }
  }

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
    if (event.dataTransfer && event.dataTransfer.files.length > 0) {
      this.processFile(event.dataTransfer.files[0]);
    }
  }

  private processFile(file: File): void {
    if (!file.type.startsWith('image/')) {
      this.errorMessage = 'Please select a valid image file (.png, .svg, .webp, .jpg).';
      return;
    }

    this.selectedFile = file;
    this.errorMessage = null;
    this.uploadSuccess = false;
    this.uploadResult = null;

    // Auto populate clean filename without extension
    const nameWithoutExt = file.name.substring(0, file.name.lastIndexOf('.')) || file.name;
    this.filename = nameWithoutExt;

    // Detect year range if historical filename pattern is used (e.g. team-1980_1995)
    const yearMatch = nameWithoutExt.match(/-(\d{4})_(\d{4})$/);
    if (yearMatch) {
      this.isHistorical = true;
      this.startYear = parseInt(yearMatch[1], 10);
      this.endYear = parseInt(yearMatch[2], 10);
    }

    // Read and create preview URL
    const reader = new FileReader();
    reader.onload = (e: any) => {
      this.imagePreviewUrl = e.target.result;
      const img = new Image();
      img.onload = () => {
        this.imageDimensions = { width: img.width, height: img.height };
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  removeFile(): void {
    this.selectedFile = null;
    this.imagePreviewUrl = null;
    this.imageDimensions = null;
    this.filename = '';
    this.uploadSuccess = false;
    this.uploadResult = null;
    this.errorMessage = null;
  }

  onFolderChange(value: string): void {
    if (value === '__custom__') {
      this.isCustomFolder = true;
    } else {
      this.isCustomFolder = false;
      this.selectedFolder = value;
    }
  }

  uploadLogo(): void {
    if (!this.selectedFile) {
      this.errorMessage = 'Please choose an image file first.';
      return;
    }

    const folder = this.isCustomFolder ? this.customFolder.trim() : this.selectedFolder;
    if (!folder) {
      this.errorMessage = 'Please specify a target league / folder.';
      return;
    }

    this.isUploading = true;
    this.errorMessage = null;

    const formData = new FormData();
    formData.append('file', this.selectedFile);
    formData.append('league', folder);
    formData.append('sport', this.selectedSport);
    formData.append('gender', this.selectedGender);
    
    if (this.filename.trim()) {
      formData.append('filename', this.filename.trim());
    }

    if (this.linkToTeam && this.selectedTeamId) {
      formData.append('teamId', this.selectedTeamId);
      formData.append('isHistorical', this.isHistorical.toString());
      if (this.startYear) formData.append('startYear', this.startYear.toString());
      if (this.endYear) formData.append('endYear', this.endYear.toString());
    }

    this.logoUploadService.uploadLogo(formData).subscribe({
      next: (res: LogoUploadResponse) => {
        this.isUploading = false;
        if (res.success) {
          this.uploadSuccess = true;
          this.uploadResult = res;

          // If this upload originated from a user suggestion, auto-mark it as APPROVED
          if (this.sourceSuggestionId) {
            this.logoSuggestionService.updateSuggestionStatus(this.sourceSuggestionId, 'APPROVED').subscribe({
              next: () => {
                this.sourceSuggestionApproved = true;
                console.log(`Suggestion #${this.sourceSuggestionId} automatically marked as APPROVED.`);
              },
              error: (err) => console.warn('Could not auto-approve suggestion:', err)
            });
          }
        } else {
          this.errorMessage = res.message || 'Upload failed.';
        }
      },
      error: (err: any) => {
        this.isUploading = false;
        console.error('Upload error', err);
        const serverError = err.error?.message || err.message || 'Error uploading logo to GitHub';
        this.errorMessage = serverError;
      }
    });
  }

  resetForm(): void {
    this.removeFile();
    this.linkToTeam = false;
    this.clearSelectedTeam();
    this.isHistorical = false;
    this.startYear = null;
    this.endYear = null;
    this.sourceSuggestionId = null;
    this.sourceLogoUrl = null;
    this.sourceSuggestionApproved = false;
  }
}
