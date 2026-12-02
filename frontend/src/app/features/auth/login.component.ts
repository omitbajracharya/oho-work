import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../core/services/auth.service';
import { ApiErrorBody } from '../../core/models/api.models';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <div class="min-vh-100 d-flex align-items-center justify-content-center bg-light p-3">
      <div class="card shadow-sm" style="max-width: 430px; width: 100%;">
        <div class="card-body p-4 p-md-5">
          <div class="text-center mb-4">
            <div class="d-inline-flex align-items-center justify-content-center bg-primary text-white rounded-3 mb-2" style="width: 48px; height: 48px;">
              <i class="bi bi-kanban fs-4"></i>
            </div>
            <h4 class="fw-bold mb-1">OHO Work</h4>
            <p class="text-muted small mb-0">Sign in to manage projects, tasks & timesheets</p>
          </div>

          @if (errorMessage()) {
            <div class="alert alert-danger py-2 small d-flex align-items-center gap-2" role="alert">
              <i class="bi bi-exclamation-triangle-fill"></i>
              <span>{{ errorMessage() }}</span>
            </div>
          }

          <form [formGroup]="form" (ngSubmit)="onSubmit()">
            <div class="mb-3">
              <label class="form-label small fw-semibold">Email Address</label>
              <input
                type="email"
                class="form-control"
                formControlName="email"
                placeholder="name@oho.com.np"
                [class.is-invalid]="form.controls.email.touched && form.controls.email.invalid"
              />
            </div>

            <div class="mb-3">
              <label class="form-label small fw-semibold">Password</label>
              <div class="input-group">
                <input
                  [type]="showPassword() ? 'text' : 'password'"
                  class="form-control"
                  formControlName="password"
                  placeholder="Enter password"
                  [class.is-invalid]="form.controls.password.touched && form.controls.password.invalid"
                />
                <button
                  type="button"
                  class="btn btn-outline-secondary"
                  (click)="showPassword.set(!showPassword())"
                >
                  <i class="bi" [class.bi-eye]="!showPassword()" [class.bi-eye-slash]="showPassword()"></i>
                </button>
              </div>
            </div>

            <button
              type="submit"
              class="btn btn-primary w-100 fw-semibold py-2 mt-2"
              [disabled]="loading()"
            >
              @if (loading()) {
                <span class="spinner-border spinner-border-sm me-2"></span>Signing in...
              } @else {
                Sign In
              }
            </button>
          </form>

          <hr class="my-4" />

          <div class="small text-muted mb-2 text-center">Quick Demo Login</div>
          <div class="d-flex gap-2">
            <button
              type="button"
              class="btn btn-outline-primary btn-sm w-50"
              (click)="fillDemo('manager@oho.com.np')"
            >
              <i class="bi bi-shield-lock me-1"></i>Manager
            </button>
            <button
              type="button"
              class="btn btn-outline-secondary btn-sm w-50"
              (click)="fillDemo('sita@oho.com.np')"
            >
              <i class="bi bi-person me-1"></i>Employee
            </button>
          </div>
        </div>
      </div>
    </div>
  `
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly showPassword = signal(false);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]]
  });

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
    this.errorMessage.set(null);

    const { email, password } = this.form.getRawValue();
    this.authService.login(email, password).subscribe({
      next: () => {
        this.loading.set(false);
        this.router.navigate(['/dashboard']);
      },
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        const body = err.error as ApiErrorBody | undefined;
        this.errorMessage.set(body?.error?.message || 'Unable to sign in. Please verify your credentials.');
      }
    });
  }
}
