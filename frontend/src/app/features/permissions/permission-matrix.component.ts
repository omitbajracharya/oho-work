import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TitleCasePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { PermissionService, PermissionUpdateItem } from '../../core/services/permission.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { ApiErrorBody, PermissionMatrixRow, RoleDefinition, UserRole } from '../../core/models/api.models';

@Component({
  selector: 'app-permission-matrix',
  standalone: true,
  imports: [ReactiveFormsModule, TitleCasePipe],
  templateUrl: './permission-matrix.component.html',
  styleUrl: './permission-matrix.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PermissionMatrixComponent implements OnInit {
  private readonly permissionService = inject(PermissionService);
  private readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  readonly loading = signal(true);
  readonly loadError = signal(null as string | null);
  readonly saving = signal(false);
  readonly creatingRole = signal(false);
  readonly showNewRoleModal = signal(false);
  readonly roleModalError = signal(null as string | null);

  readonly roleDetails = signal([] as RoleDefinition[]);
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

  readonly roleForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    key: [''],
    description: [''],
    clone_from_role: ['employee']
  });

  ngOnInit(): void {
    this.loadMatrix();
  }

  loadMatrix(): void {
    this.loading.set(true);
    this.loadError.set(null);

    this.permissionService.getMatrix().subscribe({
      next: (res) => {
        const fallbackDetails: RoleDefinition[] = (res.roles ?? []).map((key, idx) => ({
          id: idx + 1,
          key,
          name: key.replace(/_/g, ' '),
          description: null,
          is_system: key === 'employee' || key === 'manager'
        }));
        this.roleDetails.set(res.role_details ?? fallbackDetails);
        this.rows.set(res.permissions ?? []);
        this.dirtyMap.set({});
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        const body = err.error as ApiErrorBody | undefined;
        this.loadError.set(
          body?.error?.message || `Failed to load roles & permissions (HTTP ${err.status || 'Network Error'}).`
        );
      }
    });
  }

  openNewRoleModal(): void {
    this.roleForm.reset({
      name: '',
      key: '',
      description: '',
      clone_from_role: 'employee'
    });
    this.roleModalError.set(null);
    this.showNewRoleModal.set(true);
  }

  onRoleNameInput(nameValue: string): void {
    const slug = nameValue
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    this.roleForm.patchValue({ key: slug }, { emitEvent: false });
  }

  submitNewRole(): void {
    if (this.roleForm.invalid) {
      this.roleForm.markAllAsTouched();
      return;
    }

    this.creatingRole.set(true);
    this.roleModalError.set(null);
    const raw = this.roleForm.getRawValue();

    this.permissionService
      .createRole({
        name: raw.name.trim(),
        key: raw.key.trim(),
        description: raw.description.trim(),
        clone_from_role: raw.clone_from_role
      })
      .subscribe({
        next: (res) => {
          this.creatingRole.set(false);
          this.showNewRoleModal.set(false);
          this.toast.success(res.message);
          this.loadMatrix();
        },
        error: (err: HttpErrorResponse) => {
          this.creatingRole.set(false);
          const body = err.error as ApiErrorBody | undefined;
          this.roleModalError.set(body?.error?.details?.join(', ') || body?.error?.message || 'Failed to create role.');
        }
      });
  }

  deleteCustomRole(role: RoleDefinition): void {
    if (role.is_system || !confirm(`Delete custom role "${role.name}"?`)) return;

    this.permissionService.deleteRole(role.id).subscribe({
      next: (res) => {
        this.toast.info(res.message);
        this.loadMatrix();
      },
      error: (err: HttpErrorResponse) => {
        const body = err.error as ApiErrorBody | undefined;
        this.toast.error(body?.error?.message || 'Could not delete role.');
      }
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
