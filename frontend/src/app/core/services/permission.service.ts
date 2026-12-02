import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PermissionMatrixRow, RoleDefinition, UserRole } from '../models/api.models';

export interface PermissionMatrixResponse {
  roles: UserRole[];
  role_details?: RoleDefinition[];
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

  listRoles(): Observable<RoleDefinition[]> {
    return this.http
      .get<{ roles: RoleDefinition[] }>(`${this.apiUrl}/roles`)
      .pipe(map((res) => res.roles));
  }

  createRole(payload: {
    name: string;
    key?: string;
    description?: string;
    clone_from_role?: string;
  }): Observable<{ message: string; role: RoleDefinition }> {
    return this.http.post<{ message: string; role: RoleDefinition }>(`${this.apiUrl}/roles`, {
      role: {
        name: payload.name,
        key: payload.key,
        description: payload.description
      },
      clone_from_role: payload.clone_from_role || null
    });
  }

  deleteRole(roleId: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.apiUrl}/roles/${roleId}`);
  }
}
