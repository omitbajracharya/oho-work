import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { DailyUpdate, User } from '../models/api.models';

export interface PendingUpdatesResponse {
  date: string;
  submitted_count: number;
  pending_users: User[];
}

@Injectable({ providedIn: 'root' })
export class DailyUpdateService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  list(filters?: { date?: string; user_id?: number }): Observable<DailyUpdate[]> {
    let params = new HttpParams();
    if (filters?.date) params = params.set('date', filters.date);
    if (filters?.user_id) params = params.set('user_id', filters.user_id);

    return this.http
      .get<{ daily_updates: DailyUpdate[] }>(`${this.apiUrl}/daily_updates`, { params })
      .pipe(map((res) => res.daily_updates));
  }

  create(payload: { date?: string; yesterday: string; today: string; blockers?: string }): Observable<DailyUpdate> {
    return this.http
      .post<{ daily_update: DailyUpdate }>(`${this.apiUrl}/daily_updates`, { daily_update: payload })
      .pipe(map((res) => res.daily_update));
  }

  update(id: number, payload: { yesterday: string; today: string; blockers?: string }): Observable<DailyUpdate> {
    return this.http
      .patch<{ daily_update: DailyUpdate }>(`${this.apiUrl}/daily_updates/${id}`, { daily_update: payload })
      .pipe(map((res) => res.daily_update));
  }

  getPending(date?: string): Observable<PendingUpdatesResponse> {
    let params = new HttpParams();
    if (date) params = params.set('date', date);

    return this.http.get<PendingUpdatesResponse>(`${this.apiUrl}/daily_updates/pending`, { params });
  }
}
