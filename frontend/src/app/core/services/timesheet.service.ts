import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Timesheet, TimesheetStatus } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class TimesheetService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  list(filters?: { status?: TimesheetStatus | ''; user_id?: number }): Observable<Timesheet[]> {
    let params = new HttpParams();
    if (filters?.status) params = params.set('status', filters.status);
    if (filters?.user_id) params = params.set('user_id', filters.user_id);

    return this.http
      .get<{ timesheets: Timesheet[] }>(`${this.apiUrl}/timesheets`, { params })
      .pipe(map((res) => res.timesheets));
  }

  getById(id: number): Observable<Timesheet> {
    return this.http
      .get<{ timesheet: Timesheet }>(`${this.apiUrl}/timesheets/${id}`)
      .pipe(map((res) => res.timesheet));
  }

  createOrFetch(weekStartDate: string): Observable<Timesheet> {
    return this.http
      .post<{ timesheet: Timesheet }>(`${this.apiUrl}/timesheets`, {
        timesheet: { week_start_date: weekStartDate }
      })
      .pipe(map((res) => res.timesheet));
  }

  submit(id: number): Observable<Timesheet> {
    return this.http
      .patch<{ timesheet: Timesheet }>(`${this.apiUrl}/timesheets/${id}/submit`, {})
      .pipe(map((res) => res.timesheet));
  }

  approve(id: number, reviewNote?: string): Observable<Timesheet> {
    return this.http
      .patch<{ timesheet: Timesheet }>(`${this.apiUrl}/timesheets/${id}/approve`, {
        review_note: reviewNote || null
      })
      .pipe(map((res) => res.timesheet));
  }

  reject(id: number, reviewNote: string): Observable<Timesheet> {
    return this.http
      .patch<{ timesheet: Timesheet }>(`${this.apiUrl}/timesheets/${id}/reject`, {
        review_note: reviewNote
      })
      .pipe(map((res) => res.timesheet));
  }
}
