import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DatePipe, TitleCasePipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { filter, map } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { RealtimeService } from '../../core/services/realtime.service';
import { ApiErrorBody } from '../../core/models/api.models';
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';
import { InitialsPipe } from '../../shared/pipes/initials.pipe';
import { ToastContainerComponent } from '../../shared/components/toast-container/toast-container.component';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    ReactiveFormsModule,
    DatePipe,
    TitleCasePipe,
    HasPermissionDirective,
    InitialsPipe,
    ToastContainerComponent
  ],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ShellComponent implements OnInit {
  readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);
  readonly realtime = inject(RealtimeService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);

  readonly today = new Date();
  readonly mobileNavOpen = signal(false);
  readonly quickMenuOpen = signal(false);
  readonly userMenuOpen = signal(false);
  readonly notifMenuOpen = signal(false);
  readonly showNotificationsBell = computed(() => {
    const u = this.authService.currentUser();
    if (!u) return false;
    return u.role !== 'manager' && !this.authService.hasPermission('projects.view_all');
  });
  readonly passwordModalOpen = signal(false);
  readonly changingPassword = signal(false);
  readonly passwordError = signal<string | null>(null);

  readonly passwordForm = this.fb.nonNullable.group({
    current_password: ['', [Validators.required]],
    new_password: ['', [Validators.required, Validators.minLength(8)]],
    new_password_confirmation: ['', [Validators.required]]
  });

  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects)
    ),
    { initialValue: this.router.url }
  );

  readonly breadcrumb = computed(() => {
    const url = this.currentUrl().split('?')[0];
    if (url.startsWith('/projects/')) {
      return { section: 'Workspace', label: 'Kanban Board' };
    }
    if (url.startsWith('/projects')) {
      return { section: 'Workspace', label: 'Projects & Board' };
    }
    if (url.startsWith('/daily-updates')) {
      return { section: 'Workspace', label: 'Daily Updates' };
    }
    if (url.startsWith('/timesheets')) {
      return { section: 'Workspace', label: 'Timesheets' };
    }
    if (url.startsWith('/users')) {
      return { section: 'Administration', label: 'Users & Onboarding' };
    }
    if (url.startsWith('/permissions')) {
      return { section: 'Administration', label: 'Role Permissions' };
    }
    if (url.startsWith('/test-suite')) {
      return { section: 'Administration', label: 'Test Suite' };
    }
    return { section: 'Workspace', label: 'Dashboard' };
  });

  ngOnInit(): void {
    this.authService.fetchMe().subscribe({ error: () => {} });
    this.realtime.connect();
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    this.quickMenuOpen.set(false);
    this.userMenuOpen.set(false);
    this.notifMenuOpen.set(false);
    this.notifMenuOpen.set(false);
  }

  toggleQuickMenu(event: Event): void {
    event.stopPropagation();
    this.userMenuOpen.set(false);
    this.notifMenuOpen.set(false);
    this.notifMenuOpen.set(false);
    this.quickMenuOpen.update((v) => !v);
  }

  toggleUserMenu(event: Event): void {
    event.stopPropagation();
    this.quickMenuOpen.set(false);
    this.userMenuOpen.update((v) => !v);
  }

  toggleNotifMenu(event: Event): void {
    event.stopPropagation();
    this.quickMenuOpen.set(false);
    this.userMenuOpen.set(false);
    this.notifMenuOpen.set(false);
    this.notifMenuOpen.update((v) => !v);
    this.realtime.markAllRead();
  }

  closeAllMenus(): void {
    this.mobileNavOpen.set(false);
    this.quickMenuOpen.set(false);
    this.userMenuOpen.set(false);
    this.notifMenuOpen.set(false);
    this.notifMenuOpen.set(false);
  }

  openChangePasswordModal(): void {
    this.closeAllMenus();
    this.passwordForm.reset({
      current_password: '',
      new_password: '',
      new_password_confirmation: ''
    });
    this.passwordError.set(null);
    this.passwordModalOpen.set(true);
  }

  submitChangePassword(): void {
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      this.passwordError.set('Please fill all fields (new password must be at least 8 characters).');
      return;
    }

    const raw = this.passwordForm.getRawValue();
    if (raw.new_password !== raw.new_password_confirmation) {
      this.passwordError.set('New password and confirmation do not match.');
      return;
    }

    this.changingPassword.set(true);
    this.passwordError.set(null);

    this.authService.changePassword(raw).subscribe({
      next: (res) => {
        this.changingPassword.set(false);
        this.passwordModalOpen.set(false);
        this.toast.success(res.message || 'Password updated successfully.');
      },
      error: (err: HttpErrorResponse) => {
        this.changingPassword.set(false);
        const body = err.error as ApiErrorBody | undefined;
        this.passwordError.set(body?.error?.message || 'Could not update password.');
      }
    });
  }
}