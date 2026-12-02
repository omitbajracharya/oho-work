import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DatePipe, TitleCasePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { UserAdminService } from '../../../core/services/user-admin.service';
import { PermissionService } from '../../../core/services/permission.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { InitialsPipe } from '../../../shared/pipes/initials.pipe';
import { ApiErrorBody, RoleDefinition, User } from '../../../core/models/api.models';

@Component({
  selector: 'app-user-management',
  standalone: true,
  imports: [ReactiveFormsModule, DatePipe, TitleCasePipe, InitialsPipe],
  templateUrl: './user-management.component.html',
  styleUrl: './user-management.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class UserManagementComponent implements OnInit {
  private readonly userAdminService = inject(UserAdminService);
  private readonly permissionService = inject(PermissionService);
  readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly users = signal([] as User[]);
  readonly roles = signal([] as RoleDefinition[]);

  readonly searchQuery = signal('');
  readonly roleFilter = signal('all');

  readonly showModal = signal(false);
  readonly editingUser = signal(null as User | null);
  readonly modalError = signal(null as string | null);
  readonly createdCredentials = signal(null as { name: string; email: string; password: string } | null);

  readonly managerCount = computed(() => this.users().filter((u) => u.role === 'manager').length);

  readonly isEditingLastManager = computed(() => {
    const target = this.editingUser();
    return !!target && target.role === 'manager' && this.managerCount() <= 1;
  });

  readonly filteredUsers = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const role = this.roleFilter();

    return this.users().filter((u) => {
      if (role !== 'all' && u.role !== role) return false;
      if (q && !u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) return false;
      return true;
    });
  });

  readonly lockedCount = computed(() => this.users().filter((u) => u.locked).length);

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    role: ['employee', [Validators.required]],
    password: [''],
    unlock: [false]
  });

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    this.loading.set(true);
    this.permissionService.listRoles().subscribe({
      next: (r) => this.roles.set(r),
      error: () => {}
    });

    this.userAdminService.list().subscribe({
      next: (list) => {
        this.users.set(list);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  openCreateUser(defaultRole = 'employee'): void {
    this.editingUser.set(null);
    this.modalError.set(null);
    this.form.reset({
      name: '',
      email: '',
      role: defaultRole,
      password: this.generateRandomPassword(),
      unlock: false
    });
    this.form.controls.password.setValidators([Validators.required, Validators.minLength(6)]);
    this.form.controls.password.updateValueAndValidity();
    this.showModal.set(true);
  }

  openEditUser(user: User): void {
    this.editingUser.set(user);
    this.modalError.set(null);
    this.form.reset({
      name: user.name,
      email: user.email,
      role: user.role,
      password: '',
      unlock: false
    });
    this.form.controls.password.clearValidators();
    this.form.controls.password.updateValueAndValidity();
    this.showModal.set(true);
  }

  regeneratePassword(): void {
    this.form.patchValue({ password: this.generateRandomPassword() });
  }

  saveUser(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    this.modalError.set(null);
    const raw = this.form.getRawValue();
    const target = this.editingUser();

    if (!target) {
      this.userAdminService
        .create({
          name: raw.name.trim(),
          email: raw.email.trim(),
          password: raw.password,
          role: raw.role
        })
        .subscribe({
          next: (res) => {
            this.saving.set(false);
            this.showModal.set(false);
            this.createdCredentials.set({
              name: res.user.name,
              email: res.user.email,
              password: raw.password
            });
            this.toast.success(res.message);
            this.loadAll();
          },
          error: (err: HttpErrorResponse) => {
            this.saving.set(false);
            const body = err.error as ApiErrorBody | undefined;
            this.modalError.set(body?.error?.details?.join(', ') || body?.error?.message || 'Could not create user.');
          }
        });
    } else {
      const roleToSend = this.isEditingLastManager() ? 'manager' : raw.role;

      this.userAdminService
        .update(
          target.id,
          {
            name: raw.name.trim(),
            email: raw.email.trim(),
            role: roleToSend,
            password: raw.password || undefined
          },
          raw.unlock
        )
        .subscribe({
          next: (res) => {
            this.saving.set(false);
            this.showModal.set(false);
            this.toast.success(res.message);
            this.loadAll();

            if (target.id === this.authService.currentUser()?.id) {
              this.authService.fetchMe().subscribe({ error: () => {} });
            }
          },
          error: (err: HttpErrorResponse) => {
            this.saving.set(false);
            const body = err.error as ApiErrorBody | undefined;
            this.modalError.set(body?.error?.details?.join(', ') || body?.error?.message || 'Could not update user.');
          }
        });
    }
  }

  deleteUser(user: User): void {
    if (!confirm(`Delete user "${user.name}" (${user.email})?`)) return;

    this.userAdminService.remove(user.id).subscribe({
      next: (res) => {
        this.toast.info(res.message);
        this.loadAll();
      },
      error: (err: HttpErrorResponse) => {
        const body = err.error as ApiErrorBody | undefined;
        this.toast.error(body?.error?.message || 'Could not delete user.');
      }
    });
  }

  copyOnboardingInvite(creds: { name: string; email: string; password: string }): void {
    const text = [
      `Welcome to OHO Work, ${creds.name}!`,
      `Login URL: ${window.location.origin}/login`,
      `Email: ${creds.email}`,
      `Temporary Password: ${creds.password}`
    ].join('\n');

    navigator.clipboard?.writeText(text);
    this.toast.success('Onboarding credentials copied to clipboard!');
  }

  private generateRandomPassword(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$';
    let pwd = 'Oho';
    for (let i = 0; i < 8; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return pwd + '9!';
  }
}
