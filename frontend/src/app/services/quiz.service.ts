import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, BehaviorSubject, of, forkJoin } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { TeamService } from './team.service';
import { environment } from '../../environments/environment';
import {
  QuizQuestion,
  QuizGame,
  QuizMode,
  QuizSettings,
  QuizStats,
  QuizAnswer
} from '../models/quiz';
import { Team } from '../models/team';

@Injectable({
  providedIn: 'root'
})
export class QuizService {
  private currentGame$ = new BehaviorSubject<QuizGame | null>(null);
  private quizStats$ = new BehaviorSubject<QuizStats>(this.getDefaultStats());
  private apiUrl = `${environment.apiUrl}/quiz`;

  constructor(private TeamService: TeamService, private http: HttpClient) {
    this.loadStats();
  }

  getCurrentGame(): Observable<QuizGame | null> {
    return this.currentGame$.asObservable();
  }

  getQuizStats(): Observable<QuizStats> {
    return this.quizStats$.asObservable();
  }

  createNewGame(settings: QuizSettings): Observable<QuizGame> {
    console.log('Creating new game with settings:', settings);

    const sport = settings.sport || 'FOOTBALL';
    const gender = settings.gender || 'MEN';
    const url = `${this.apiUrl}/generate?mode=${settings.mode}&difficulty=${settings.difficulty}&count=${settings.questionCount}&sport=${sport}&gender=${gender}`;

    return forkJoin({
      questions: this.http.get<QuizQuestion[]>(url),
      paths: this.TeamService.getManifestPaths()
    }).pipe(
      map(({ questions, paths }) => {
        console.log('Loaded questions from backend:', questions.length);
        
        // Resolve actual logo paths from manifest using logoName (which backend now sends in logoPath field)
        questions.forEach(q => {
          q.logoPath = paths.get(`${sport}:${gender}:${q.logoPath}`) || paths.get(q.logoPath) || q.logoPath;
        });

        const game: QuizGame = {
          id: this.generateGameId(),
          mode: settings.mode,
          questions,
          currentQuestionIndex: 0,
          score: 0,
          totalQuestions: questions.length,
          timeStarted: new Date(),
          answers: []
        };

        console.log('Created game:', game);
        this.currentGame$.next(game);
        return game;
      })
    );
  }

  submitAnswer(questionId: string, selectedAnswer: string, timeSpent: number): void {
    const currentGame = this.currentGame$.value;
    if (!currentGame) return;

    const question = currentGame.questions.find(q => q.id === questionId);
    if (!question) return;

    const isCorrect = selectedAnswer === question.correctAnswer;
    const points = isCorrect ? question.points : 0;

    const answer: QuizAnswer = {
      questionId,
      selectedAnswer,
      correctAnswer: question.correctAnswer,
      isCorrect,
      timeSpent,
      points
    };

    const updatedGame: QuizGame = {
      ...currentGame,
      score: currentGame.score + points,
      answers: [...currentGame.answers, answer]
    };

    this.currentGame$.next(updatedGame);
  }

  nextQuestion(): void {
    const currentGame = this.currentGame$.value;
    if (!currentGame) return;

    console.log('Moving to next question. Current index:', currentGame.currentQuestionIndex);

    const updatedGame: QuizGame = {
      ...currentGame,
      currentQuestionIndex: currentGame.currentQuestionIndex + 1
    };

    console.log('Updated game with new index:', updatedGame.currentQuestionIndex);
    this.currentGame$.next(updatedGame);
  }

  finishGame(): void {
    const currentGame = this.currentGame$.value;
    if (!currentGame) return;

    const finishedGame: QuizGame = {
      ...currentGame,
      timeEnded: new Date()
    };

    this.currentGame$.next(finishedGame);
    this.updateStats(finishedGame);
    this.saveStats();
  }

  private updateStats(game: QuizGame): void {
    const currentStats = this.quizStats$.value;
    const gameDuration = game.timeEnded ?
      (game.timeEnded.getTime() - game.timeStarted.getTime()) / 1000 : 0;

    const newStats: QuizStats = {
      totalGames: currentStats.totalGames + 1,
      totalQuestions: currentStats.totalQuestions + game.totalQuestions,
      correctAnswers: currentStats.correctAnswers + game.answers.filter(a => a.isCorrect).length,
      averageScore: this.calculateAverageScore([...currentStats.gamesPlayed, game]),
      bestScore: Math.max(currentStats.bestScore, game.score),
      averageTime: this.calculateAverageTime([...currentStats.gamesPlayed, game]),
      favoriteMode: this.calculateFavoriteMode([...currentStats.gamesPlayed, game]),
      gamesPlayed: [...currentStats.gamesPlayed, game]
    };

    this.quizStats$.next(newStats);
  }

  private calculateAverageScore(games: QuizGame[]): number {
    if (games.length === 0) return 0;
    const totalScore = games.reduce((sum, game) => sum + game.score, 0);
    return Math.round(totalScore / games.length);
  }

  private calculateAverageTime(games: QuizGame[]): number {
    const completedGames = games.filter(game => game.timeEnded);
    if (completedGames.length === 0) return 0;

    const totalTime = completedGames.reduce((sum, game) => {
      try {
        if (!game.timeEnded || !game.timeStarted) return sum;
        const timeEnded = game.timeEnded instanceof Date ? game.timeEnded : new Date(game.timeEnded);
        const timeStarted = game.timeStarted instanceof Date ? game.timeStarted : new Date(game.timeStarted);
        return sum + (timeEnded.getTime() - timeStarted.getTime()) / 1000;
      } catch (error) {
        console.error('Error calculating game time:', error);
        return sum;
      }
    }, 0);

    return Math.round(totalTime / completedGames.length);
  }

  private calculateFavoriteMode(games: QuizGame[]): QuizMode {
    const modeCounts = games.reduce((counts, game) => {
      counts[game.mode] = (counts[game.mode] || 0) + 1;
      return counts;
    }, {} as Record<QuizMode, number>);

    return Object.entries(modeCounts).reduce((favorite, [mode, count]) =>
      count > (modeCounts[favorite] || 0) ? mode as QuizMode : favorite
      , 'guess-team' as QuizMode);
  }

  private getDefaultStats(): QuizStats {
    return {
      totalGames: 0,
      totalQuestions: 0,
      correctAnswers: 0,
      averageScore: 0,
      bestScore: 0,
      averageTime: 0,
      favoriteMode: 'guess-team',
      gamesPlayed: []
    };
  }

  private loadStats(): void {
    const savedStats = localStorage.getItem('quiz-stats');
    if (savedStats) {
      try {
        const stats = JSON.parse(savedStats);
        // Convert date strings back to Date objects
        if (stats.gamesPlayed) {
          stats.gamesPlayed = stats.gamesPlayed.map((game: any) => ({
            ...game,
            timeStarted: new Date(game.timeStarted),
            timeEnded: game.timeEnded ? new Date(game.timeEnded) : undefined
          }));
        }
        this.quizStats$.next(stats);
      } catch (error) {
        console.error('Error loading quiz stats:', error);
      }
    }
  }

  private saveStats(): void {
    const stats = this.quizStats$.value;
    localStorage.setItem('quiz-stats', JSON.stringify(stats));
  }

  private generateGameId(): string {
    return `game-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private shuffleArray<T>(array: T[]): T[] {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  resetStats(): void {
    this.quizStats$.next(this.getDefaultStats());
    localStorage.removeItem('quiz-stats');
  }
} 
