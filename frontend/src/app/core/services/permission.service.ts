import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PermissionMatrixRow, UserRole } from '../models/api.models';

export interface PermissionMatrixResponse {
  roles: UserRole[];
  permissions: PermissionMatrixRow[];
}

export interface PermissionUpdateItem {
  permission_id: number;
  role: UserRole;
  allowed: boolean;
}

@Injectable({ providedIn: 'root' })
export class PermissionService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  getMatrix(): Observable<PermissionMatrixResponse> {
    return this.http.get<PermissionMatrixResponse>(`${this.apiUrl}/permissions`);
  }

  bulkUpdate(updates: PermissionUpdateItem[]): Observable<{ message: string }> {
    return this.http.patch<{ message: string }>(`${this.apiUrl}/permissions`, { updates });
  }
}
