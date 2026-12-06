import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Project, User } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class ProjectService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  list(includeArchived = false): Observable<Project[]> {
    const query = includeArchived ? '?include_archived=true' : '';
    return this.http
      .get<{ projects: Project[] }>(`${this.apiUrl}/projects${query}`)
      .pipe(map((res) => res.projects));
  }

  getById(id: number): Observable<Project> {
    return this.http
      .get<{ project: Project }>(`${this.apiUrl}/projects/${id}`)
      .pipe(map((res) => res.project));
  }

  create(payload: { name: string; key: string; description?: string }): Observable<Project> {
    return this.http
      .post<{ project: Project }>(`${this.apiUrl}/projects`, { project: payload })
      .pipe(map((res) => res.project));
  }

  update(id: number, payload: { name?: string; description?: string }): Observable<Project> {
    return this.http
      .patch<{ project: Project }>(`${this.apiUrl}/projects/${id}`, { project: payload })
      .pipe(map((res) => res.project));
  }

  archive(id: number): Observable<Project> {
    return this.http
      .patch<{ project: Project }>(`${this.apiUrl}/projects/${id}/archive`, {})
      .pipe(map((res) => res.project));
  }

  delete(id: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.apiUrl}/projects/${id}`);
  }

  addMember(projectId: number, userId: number): Observable<Project> {
    return this.http
      .post<{ project: Project }>(`${this.apiUrl}/projects/${projectId}/members`, { user_id: userId })
      .pipe(map((res) => res.project));
  }

  removeMember(projectId: number, userId: number): Observable<Project> {
    return this.http
      .delete<{ project: Project }>(`${this.apiUrl}/projects/${projectId}/members/${userId}`)
      .pipe(map((res) => res.project));
  }

  listUsers(): Observable<User[]> {
    return this.http
      .get<{ users: User[] }>(`${this.apiUrl}/users`)
      .pipe(map((res) => res.users));
  }
}