import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../../core/services/auth.service';
import { ApiErrorBody } from '../../../core/models/api.models';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LoginComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private slowTimer: ReturnType<typeof setTimeout> | null = null;

  readonly loading = signal(false);
  readonly wakingServer = signal(false);
  readonly errorMessage = signal(null as string | null);
  readonly showPassword = signal(false);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]]
  });

  ngOnInit(): void {
    // Pre-warm Render free-tier API while the user enters credentials
    const healthUrl = environment.apiUrl.replace(/\/api\/v1\/?$/, '/up');
    fetch(healthUrl, { mode: 'no-cors' }).catch(() => undefined);

    this.destroyRef.onDestroy(() => this.clearSlowTimer());
  }

  fillDemo(email: string): void {
    this.form.setValue({ email, password: 'Password123!' });
    this.errorMessage.set(null);
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.wakingServer.set(false);
    this.errorMessage.set(null);

    this.clearSlowTimer();
    this.slowTimer = setTimeout(() => {
      if (this.loading()) {
        this.wakingServer.set(true);
      }
    }, 3500);

    const { email, password } = this.form.getRawValue();
    this.authService.login(email, password).subscribe({
      next: () => {
        this.clearSlowTimer();
        this.loading.set(false);
        this.wakingServer.set(false);
        this.router.navigate(['/dashboard']);
      },
      error: (err: HttpErrorResponse) => {
        this.clearSlowTimer();
        this.loading.set(false);
        this.wakingServer.set(false);
        const body = err.error as ApiErrorBody | undefined;
        this.errorMessage.set(body?.error?.message || 'Unable to sign in. Please verify your credentials.');
      }
    });
  }

  private clearSlowTimer(): void {
    if (this.slowTimer) {
      clearTimeout(this.slowTimer);
      this.slowTimer = null;
    }
  }
}