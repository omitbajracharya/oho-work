import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, map, of, shareReplay, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthResponse, User } from '../models/api.models';

const ACCESS_KEY = 'oho_access_token';
const REFRESH_KEY = 'oho_refresh_token';
const USER_KEY = 'oho_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly apiUrl = environment.apiUrl;

  private activeRefresh$: Observable<AuthResponse> | null = null;

  readonly currentUser = signal<User | null>(this.loadStoredUser());
  readonly isAuthenticated = computed(() => !!this.currentUser() && !!this.getAccessToken());
  readonly permissionSet = computed(() => new Set(this.currentUser()?.permissions ?? []));

  hasPermission(permissionKey: string): boolean {
    return this.permissionSet().has(permissionKey);
  }

  hasAnyPermission(permissionKeys: string[]): boolean {
    const perms = this.permissionSet();
    return permissionKeys.some((k) => perms.has(k));
  }

  getAccessToken(): string | null {
    return localStorage.getItem(ACCESS_KEY);
  }

  getRefreshToken(): string | null {
    return localStorage.getItem(REFRESH_KEY);
  }

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.apiUrl}/auth/login`, { email, password })
      .pipe(tap((res) => this.persistSession(res)));
  }

  refreshTokens(): Observable<AuthResponse> {
    const refreshToken = this.getRefreshToken();
    if (!refreshToken) {
      return throwError(() => new Error('No refresh token available'));
    }

    if (!this.activeRefresh$) {
      this.activeRefresh$ = this.http
        .post<AuthResponse>(`${this.apiUrl}/auth/refresh`, { refresh_token: refreshToken })
        .pipe(
          tap((res) => this.persistSession(res)),
          shareReplay(1),
          finalize(() => {
            this.activeRefresh$ = null;
          })
        );
    }

    return this.activeRefresh$;
  }

  fetchMe(): Observable<User> {
    return this.http.get<{ user: User }>(`${this.apiUrl}/auth/me`).pipe(
      map((res) => res.user),
      tap((user) => {
        localStorage.setItem(USER_KEY, JSON.stringify(user));
        this.currentUser.set(user);
      })
    );
  }

  logout(): void {
    const refreshToken = this.getRefreshToken();
    const request$ = refreshToken
      ? this.http.post(`${this.apiUrl}/auth/logout`, { refresh_token: refreshToken }).pipe(catchError(() => of(null)))
      : of(null);

    request$.subscribe(() => {
      this.clearSession();
      this.router.navigate(['/login']);
    });
  }

  changePassword(payload: {
    current_password: string;
    new_password: string;
    new_password_confirmation: string;
  }): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.apiUrl}/auth/change_password`, payload);
  }

  clearSession(): void {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(USER_KEY);
    this.currentUser.set(null);
  }

  private persistSession(res: AuthResponse): void {
    localStorage.setItem(ACCESS_KEY, res.access_token);
    localStorage.setItem(REFRESH_KEY, res.refresh_token);
    localStorage.setItem(USER_KEY, JSON.stringify(res.user));
    this.currentUser.set(res.user);
  }

  private loadStoredUser(): User | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as User) : null;
    } catch {
      return null;
    }
  }
}