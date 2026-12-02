import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { TitleCasePipe } from '@angular/common';
import { PermissionService, PermissionUpdateItem } from '../../core/services/permission.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { PermissionMatrixRow, UserRole } from '../../core/models/api.models';

@Component({
  selector: 'app-permission-matrix',
  standalone: true,
  imports: [TitleCasePipe],
  templateUrl: './permission-matrix.component.html',
  styleUrl: './permission-matrix.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PermissionMatrixComponent implements OnInit {
  private readonly permissionService = inject(PermissionService);
  private readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly roles = signal(['manager', 'employee'] as UserRole[]);
  readonly rows = signal([] as PermissionMatrixRow[]);
  readonly dirtyMap = signal({} as Record<string, PermissionUpdateItem>);

  readonly dirtyCount = computed(() => Object.keys(this.dirtyMap()).length);

  readonly groupedModules = computed(() => {
    const groups: Record<string, PermissionMatrixRow[]> = {};
    for (const row of this.rows()) {
      (groups[row.module_name] ??= []).push(row);
    }
    return Object.entries(groups).map(([moduleName, items]) => ({ moduleName, items }));
  });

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
  }

  saveChanges(): void {
    const updates = Object.values(this.dirtyMap());
    if (updates.length === 0) return;

    this.saving.set(true);
    this.permissionService.bulkUpdate(updates).subscribe({
      next: (res) => {
        this.saving.set(false);
        this.dirtyMap.set({});
        this.toast.success(res.message);
        this.authService.fetchMe().subscribe({ error: () => {} });
      },
      error: () => {
        this.saving.set(false);
        this.toast.error('Failed to save permissions.');
      }
    });
  }
}
