import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { TitleCasePipe } from '@angular/common';
import { PermissionService, PermissionUpdateItem } from '../../core/services/permission.service';
import { AuthService } from '../../core/services/auth.service';
import { PermissionMatrixRow, UserRole } from '../../core/models/api.models';

@Component({
  selector: 'app-permission-matrix',
  standalone: true,
  imports: [TitleCasePipe],
  template: `
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
      <div>
        <h4 class="fw-bold mb-1">Role-Permission Matrix</h4>
        <p class="text-muted small mb-0">
          Configure feature access per role. Changes persist to PostgreSQL and enforce Pundit API policies immediately.
        </p>
      </div>

      <div class="d-flex align-items-center gap-2">
        @if (dirtyCount() > 0) {
          <span class="badge text-bg-warning">{{ dirtyCount() }} unsaved change(s)</span>
        }
        <button
          type="button"
          class="btn btn-primary"
          [disabled]="dirtyCount() === 0 || saving()"
          (click)="saveChanges()"
        >
          @if (saving()) {
            <span class="spinner-border spinner-border-sm me-2"></span>Saving...
          } @else {
            <i class="bi bi-check2-circle me-1"></i>Save Permissions
          }
        </button>
      </div>
    </div>

    @if (successMessage()) {
      <div class="alert alert-success py-2 small d-flex align-items-center justify-content-between">
        <span><i class="bi bi-check-circle-fill me-2"></i>{{ successMessage() }}</span>
        <button type="button" class="btn-close btn-sm" (click)="dismissSuccess()"></button>
      </div>
    }

    @if (loading()) {
      <div class="text-center py-5">
        <div class="spinner-border text-primary"></div>
      </div>
    } @else {
      <div class="card">
        <div class="table-responsive">
          <table class="table table-hover align-middle mb-0">
            <thead class="table-light">
              <tr>
                <th style="width: 45%;">Permission</th>
                <th>Key</th>
                @for (role of roles(); track role) {
                  <th class="text-center" style="width: 15%;">{{ role | titlecase }}</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (group of groupedModules(); track group.moduleName) {
                <tr class="table-secondary">
                  <td [attr.colspan]="2 + roles().length" class="fw-bold small text-uppercase py-2">
                    {{ group.moduleName }}
                  </td>
                </tr>
                @for (perm of group.items; track perm.id) {
                  <tr>
                    <td class="fw-medium">{{ perm.name }}</td>
                    <td><code class="small text-muted">{{ perm.key }}</code></td>
                    @for (role of roles(); track role) {
                      <td class="text-center">
                        <input
                          type="checkbox"
                          class="form-check-input cursor-pointer"
                          style="width: 1.2rem; height: 1.2rem;"
                          [checked]="perm.roles[role]"
                          [disabled]="perm.key === 'permissions.manage' && role === 'manager'"
                          (change)="toggleCell(perm.id, role, $any($event.target).checked)"
                        />
                      </td>
                    }
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
      </div>
    }
  `
})
export class PermissionMatrixComponent implements OnInit {
  private readonly permissionService = inject(PermissionService);
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  private successTimer: ReturnType<typeof setTimeout> | null = null;

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly successMessage = signal<string | null>(null);
  readonly roles = signal<UserRole[]>(['manager', 'employee']);
  readonly rows = signal<PermissionMatrixRow[]>([]);
  readonly dirtyMap = signal<Record<string, PermissionUpdateItem>>({});

  readonly dirtyCount = computed(() => Object.keys(this.dirtyMap()).length);

  readonly groupedModules = computed(() => {
    const groups: Record<string, PermissionMatrixRow[]> = {};
    for (const row of this.rows()) {
      (groups[row.module_name] ??= []).push(row);
    }
    return Object.entries(groups).map(([moduleName, items]) => ({ moduleName, items }));
  });

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.successTimer) clearTimeout(this.successTimer);
    });
  }

  ngOnInit(): void {
    this.loadMatrix();
  }

  loadMatrix(): void {
    this.loading.set(true);
    this.permissionService.getMatrix().subscribe({
      next: (res) => {
        this.roles.set(res.roles);
        this.rows.set(res.permissions);
        this.dirtyMap.set({});
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  toggleCell(permissionId: number, role: UserRole, allowed: boolean): void {
    this.rows.update((list) =>
      list.map((row) =>
        row.id === permissionId
          ? { ...row, roles: { ...row.roles, [role]: allowed } }
          : row
      )
    );

    this.dirtyMap.update((current) => ({
      ...current,
      [`${permissionId}:${role}`]: { permission_id: permissionId, role, allowed }
    }));
    this.dismissSuccess();
  }

  saveChanges(): void {
    const updates = Object.values(this.dirtyMap());
    if (updates.length === 0) return;

    this.saving.set(true);
    this.permissionService.bulkUpdate(updates).subscribe({
      next: (res) => {
        this.saving.set(false);
        this.dirtyMap.set({});
        this.showSuccess(res.message);
        this.authService.fetchMe().subscribe({ error: () => {} });
      },
      error: () => this.saving.set(false)
    });
  }

  dismissSuccess(): void {
    if (this.successTimer) {
      clearTimeout(this.successTimer);
      this.successTimer = null;
    }
    this.successMessage.set(null);
  }

  private showSuccess(message: string, durationMs = 3500): void {
    this.successMessage.set(message);
    if (this.successTimer) {
      clearTimeout(this.successTimer);
    }
    this.successTimer = setTimeout(() => {
      this.successMessage.set(null);
      this.successTimer = null;
    }, durationMs);
  }
}
