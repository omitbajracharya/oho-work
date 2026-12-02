import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DatePipe, TitleCasePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { DailyUpdateService, PendingUpdatesResponse } from '../../core/services/daily-update.service';
import { AuthService } from '../../core/services/auth.service';
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';
import { ApiErrorBody, DailyUpdate } from '../../core/models/api.models';

@Component({
  selector: 'app-daily-updates',
  standalone: true,
  imports: [ReactiveFormsModule, DatePipe, TitleCasePipe, HasPermissionDirective],
  template: `
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
      <div>
        <h4 class="fw-bold mb-1">Daily Standup Updates</h4>
        <p class="text-muted small mb-0">Share daily progress, plans, and blockers across the team.</p>
      </div>

      <div class="d-flex align-items-center gap-2">
        <label class="small text-muted fw-semibold mb-0">Filter Date:</label>
        <input
          type="date"
          class="form-control form-control-sm"
          style="width: auto;"
          [value]="selectedDate()"
          (change)="onDateFilterChange($any($event.target).value)"
        />
        @if (selectedDate()) {
          <button type="button" class="btn btn-outline-secondary btn-sm" (click)="onDateFilterChange('')">
            All Dates
          </button>
        }
      </div>
    </div>

    @if (feedbackMessage()) {
      <div class="alert alert-success py-2 small d-flex justify-content-between align-items-center">
        <span><i class="bi bi-check-circle-fill me-2"></i>{{ feedbackMessage() }}</span>
        <button type="button" class="btn-close btn-sm" (click)="dismissFeedback()"></button>
      </div>
    }

    <div class="row g-4">
      <!-- Submit / Edit Today's Standup (Employees) -->
      <div *appHasPermission="'updates.submit'" class="col-lg-5">
        <div class="card">
          <div class="card-header bg-white fw-bold d-flex align-items-center justify-content-between">
            <span>
              <i class="bi bi-pencil-square me-1 text-primary"></i>
              {{ todayOwnUpdate() ? "Edit Today's Standup" : "Submit Today's Standup" }}
            </span>
            <span class="badge text-bg-light border text-dark">{{ todayIso }}</span>
          </div>
          <div class="card-body">
            @if (formError()) {
              <div class="alert alert-danger py-2 small">{{ formError() }}</div>
            }

            <form [formGroup]="form" (ngSubmit)="saveStandup()">
              <div class="mb-3">
                <label class="form-label small fw-semibold">What did you complete yesterday? *</label>
                <textarea
                  class="form-control form-control-sm"
                  rows="3"
                  formControlName="yesterday"
                  placeholder="Completed API endpoints, fixed bugs..."
                ></textarea>
              </div>

              <div class="mb-3">
                <label class="form-label small fw-semibold">What are you working on today? *</label>
                <textarea
                  class="form-control form-control-sm"
                  rows="3"
                  formControlName="today"
                  placeholder="Building Kanban board UI, writing specs..."
                ></textarea>
              </div>

              <div class="mb-3">
                <label class="form-label small fw-semibold">Any blockers?</label>
                <textarea
                  class="form-control form-control-sm"
                  rows="2"
                  formControlName="blockers"
                  placeholder="None, or describe dependencies..."
                ></textarea>
              </div>

              <button type="submit" class="btn btn-primary w-100" [disabled]="saving()">
                @if (saving()) {
                  <span class="spinner-border spinner-border-sm me-1"></span>Saving...
                } @else {
                  {{ todayOwnUpdate() ? 'Update Standup' : 'Submit Standup' }}
                }
              </button>
            </form>
          </div>
        </div>
      </div>

      <!-- Team Pending Alert + Standup Feed -->
      <div [class]="authService.hasPermission('updates.submit') ? 'col-lg-7' : 'col-12'">
        @if (pendingInfo(); as pending) {
          <div *appHasPermission="'updates.view_team'" class="card mb-3 border-warning-subtle">
            <div class="card-header bg-warning-subtle text-warning-emphasis fw-semibold small d-flex justify-content-between align-items-center">
              <span>
                <i class="bi bi-bell-fill me-1"></i>
                Standup Status ({{ pending.date }}): {{ pending.submitted_count }} submitted, {{ pending.pending_users.length }} pending
              </span>

              @if (pending.pending_users.length > 0) {
                <button
                  *appHasPermission="'updates.remind'"
                  type="button"
                  class="btn btn-warning btn-sm py-0 px-2"
                  (click)="copyReminder(pending)"
                >
                  <i class="bi bi-clipboard me-1"></i>Copy Reminder
                </button>
              }
            </div>
            @if (pending.pending_users.length > 0) {
              <div class="card-body py-2 px-3 d-flex flex-wrap gap-2 align-items-center">
                <span class="small text-muted">Pending:</span>
                @for (u of pending.pending_users; track u.id) {
                  <span class="badge text-bg-light border text-dark">{{ u.name }}</span>
                }
              </div>
            }
          </div>
        }

        @if (loading()) {
          <div class="text-center py-5">
            <div class="spinner-border text-primary"></div>
          </div>
        } @else {
          <div class="d-flex flex-column gap-3">
            @for (item of updates(); track item.id) {
              <div class="card">
                <div class="card-header bg-white d-flex align-items-center justify-content-between py-2">
                  <div class="d-flex align-items-center gap-2">
                    <span class="fw-bold">{{ item.user.name }}</span>
                    <span class="badge text-bg-secondary">{{ item.user.role | titlecase }}</span>
                  </div>
                  <span class="small text-muted">{{ item.date | date: 'mediumDate' }}</span>
                </div>
                <div class="card-body py-3">
                  <div class="mb-2">
                    <div class="small fw-bold text-uppercase text-muted">Yesterday</div>
                    <div class="small">{{ item.yesterday }}</div>
                  </div>
                  <div class="mb-2">
                    <div class="small fw-bold text-uppercase text-primary">Today</div>
                    <div class="small">{{ item.today }}</div>
                  </div>
                  <div>
                    <div class="small fw-bold text-uppercase text-danger">Blockers</div>
                    <div class="small" [class.text-muted]="!item.blockers">
                      {{ item.blockers || 'None' }}
                    </div>
                  </div>
                </div>
              </div>
            } @empty {
              <div class="card p-5 text-center text-muted">
                <i class="bi bi-journal-x fs-1 mb-2"></i>
                <p class="mb-0">No standup updates found for this filter.</p>
              </div>
            }
          </div>
        }
      </div>
    </div>
  `
})
export class DailyUpdatesComponent implements OnInit {
  private readonly dailyUpdateService = inject(DailyUpdateService);
  readonly authService = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  private feedbackTimer: ReturnType<typeof setTimeout> | null = null;

  readonly todayIso = new Date().toISOString().slice(0, 10);
  readonly selectedDate = signal(this.todayIso);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly formError = signal<string | null>(null);
  readonly feedbackMessage = signal<string | null>(null);

  readonly updates = signal<DailyUpdate[]>([]);
  readonly pendingInfo = signal<PendingUpdatesResponse | null>(null);

  readonly todayOwnUpdate = computed(() => {
    const me = this.authService.currentUser();
    if (!me) return null;
    return this.updates().find((u) => u.user.id === me.id && u.date === this.todayIso) ?? null;
  });

  readonly form = this.fb.nonNullable.group({
    yesterday: ['', [Validators.required]],
    today: ['', [Validators.required]],
    blockers: ['']
  });

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.feedbackTimer) clearTimeout(this.feedbackTimer);
    });
  }

  ngOnInit(): void {
    this.loadData();
  }

  onDateFilterChange(dateStr: string): void {
    this.selectedDate.set(dateStr);
    this.loadData();
  }

  loadData(): void {
    this.loading.set(true);
    const dateFilter = this.selectedDate() || undefined;

    this.dailyUpdateService.list({ date: dateFilter }).subscribe({
      next: (list) => {
        this.updates.set(list);
        const own = this.todayOwnUpdate();
        if (own) {
          this.form.patchValue({
            yesterday: own.yesterday,
            today: own.today,
            blockers: own.blockers ?? ''
          });
        }
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });

    if (this.authService.hasPermission('updates.view_team')) {
      this.dailyUpdateService.getPending(dateFilter || this.todayIso).subscribe({
        next: (res) => this.pendingInfo.set(res),
        error: () => {}
      });
    }
  }

  saveStandup(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    this.formError.set(null);
    const raw = this.form.getRawValue();
    const existing = this.todayOwnUpdate();

    const request$ = existing
      ? this.dailyUpdateService.update(existing.id, {
          yesterday: raw.yesterday.trim(),
          today: raw.today.trim(),
          blockers: raw.blockers.trim()
        })
      : this.dailyUpdateService.create({
          date: this.todayIso,
          yesterday: raw.yesterday.trim(),
          today: raw.today.trim(),
          blockers: raw.blockers.trim()
        });

    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.showFeedback(existing ? 'Standup updated successfully.' : 'Standup submitted successfully.');
        this.loadData();
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        const body = err.error as ApiErrorBody | undefined;
        this.formError.set(body?.error?.details?.join(', ') || body?.error?.message || 'Failed to save standup.');
      }
    });
  }

  copyReminder(pending: PendingUpdatesResponse): void {
    const names = pending.pending_users.map((u) => `@${u.name}`).join(', ');
    const text = `Hi ${names} — friendly reminder to submit your daily standup update for ${pending.date} on OHO Work.`;
    navigator.clipboard?.writeText(text);
    this.showFeedback('Reminder message copied to clipboard!');
  }

  dismissFeedback(): void {
    if (this.feedbackTimer) {
      clearTimeout(this.feedbackTimer);
      this.feedbackTimer = null;
    }
    this.feedbackMessage.set(null);
  }

  private showFeedback(message: string, durationMs = 3500): void {
    this.feedbackMessage.set(message);
    if (this.feedbackTimer) {
      clearTimeout(this.feedbackTimer);
    }
    this.feedbackTimer = setTimeout(() => {
      this.feedbackMessage.set(null);
      this.feedbackTimer = null;
    }, durationMs);
  }
}
