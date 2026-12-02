import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe, TitleCasePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { TimesheetService } from '../../core/services/timesheet.service';
import { AuthService } from '../../core/services/auth.service';
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';
import { ApiErrorBody, Timesheet, TimesheetStatus } from '../../core/models/api.models';

@Component({
  selector: 'app-timesheets',
  standalone: true,
  imports: [FormsModule, DatePipe, TitleCasePipe, HasPermissionDirective],
  template: `
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
      <div>
        <h4 class="fw-bold mb-1">Weekly Timesheets</h4>
        <p class="text-muted small mb-0">
          Review task hours logged per week, submit timesheets, and manage approvals.
        </p>
      </div>

      <!-- Create / Open Week Sheet (Employees) -->
      <div *appHasPermission="'timesheets.submit'" class="d-flex align-items-center gap-2">
        <input
          type="date"
          class="form-control form-control-sm"
          style="width: auto;"
          [(ngModel)]="selectedWeekDate"
        />
        <button
          type="button"
          class="btn btn-primary btn-sm text-nowrap"
          [disabled]="creating()"
          (click)="openOrCreateWeek()"
        >
          <i class="bi bi-calendar-plus me-1"></i>Open Week Sheet
        </button>
      </div>
    </div>

    @if (feedbackMessage()) {
      <div class="alert alert-success py-2 small d-flex justify-content-between align-items-center">
        <span><i class="bi bi-check-circle-fill me-2"></i>{{ feedbackMessage() }}</span>
        <button type="button" class="btn-close btn-sm" (click)="dismissFeedback()"></button>
      </div>
    }

    <!-- Status Filter Tabs -->
    <ul class="nav nav-pills mb-3 gap-1">
      @for (tab of statusTabs; track tab.value) {
        <li class="nav-item">
          <button
            type="button"
            class="nav-link btn-sm py-1 px-3"
            [class.active]="statusFilter() === tab.value"
            (click)="setStatusFilter(tab.value)"
          >
            {{ tab.label }}
          </button>
        </li>
      }
    </ul>

    @if (loading()) {
      <div class="text-center py-5">
        <div class="spinner-border text-primary"></div>
      </div>
    } @else {
      <div class="card">
        <div class="table-responsive">
          <table class="table table-hover align-middle mb-0">
            <thead class="table-light small">
              <tr>
                <th>Employee</th>
                <th>Week Starting (Mon)</th>
                <th>Total Hours</th>
                <th>Status</th>
                <th>Reviewer / Note</th>
                <th class="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (ts of timesheets(); track ts.id) {
                <tr>
                  <td>
                    <div class="fw-semibold">{{ ts.user.name }}</div>
                    <div class="small text-muted">{{ ts.user.email }}</div>
                  </td>
                  <td class="fw-medium">{{ ts.week_start_date | date: 'mediumDate' }}</td>
                  <td>
                    <span class="badge text-bg-light border text-dark fs-6">{{ ts.total_hours }}h</span>
                  </td>
                  <td>
                    <span class="badge" [class]="statusBadge(ts.status)">
                      {{ ts.status | titlecase }}
                    </span>
                  </td>
                  <td class="small">
                    @if (ts.reviewer) {
                      <div class="fw-semibold">{{ ts.reviewer.name }}</div>
                    }
                    @if (ts.review_note) {
                      <div class="text-muted">{{ ts.review_note }}</div>
                    } @else if (!ts.reviewer) {
                      <span class="text-muted">—</span>
                    }
                  </td>
                  <td class="text-end">
                    <div class="d-inline-flex gap-1">
                      <button
                        type="button"
                        class="btn btn-outline-primary btn-sm"
                        (click)="inspectTimesheet(ts.id)"
                      >
                        <i class="bi bi-eye me-1"></i>Details
                      </button>

                      @if (canSubmit(ts)) {
                        <button
                          type="button"
                          class="btn btn-success btn-sm"
                          (click)="submitSheet(ts.id)"
                        >
                          Submit
                        </button>
                      }
                    </div>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6" class="text-center text-muted py-4">
                    No timesheets found for this filter.
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    }

    <!-- Timesheet Detail & Review Modal -->
    @if (activeSheet(); as sheet) {
      <div class="modal d-block" tabindex="-1" style="background: rgba(9, 30, 66, 0.6);">
        <div class="modal-dialog modal-lg modal-dialog-scrollable">
          <div class="modal-content">
            <div class="modal-header">
              <div>
                <h5 class="modal-title fw-bold mb-0">
                  Timesheet: {{ sheet.user.name }} (Week of {{ sheet.week_start_date | date: 'mediumDate' }})
                </h5>
                <span class="badge mt-1" [class]="statusBadge(sheet.status)">
                  {{ sheet.status | titlecase }}
                </span>
              </div>
              <button type="button" class="btn-close" (click)="activeSheet.set(null)"></button>
            </div>

            <div class="modal-body">
              @if (modalError()) {
                <div class="alert alert-danger py-2 small">{{ modalError() }}</div>
              }

              @if (sheet.review_note) {
                <div class="alert alert-warning py-2 small">
                  <strong>Review Note ({{ sheet.reviewer?.name }}):</strong> {{ sheet.review_note }}
                </div>
              }

              <div class="d-flex justify-content-between align-items-center mb-2">
                <h6 class="fw-bold mb-0">Logged Task Hours</h6>
                <span class="fw-bold text-success fs-5">Total: {{ sheet.total_hours }}h</span>
              </div>

              <div class="table-responsive border rounded mb-3">
                <table class="table table-sm align-middle mb-0">
                  <thead class="table-light small">
                    <tr>
                      <th>Date</th>
                      <th>Task</th>
                      <th>Note</th>
                      <th class="text-end">Hours</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (log of sheet.time_logs || []; track log.id) {
                      <tr>
                        <td class="small">{{ log.logged_on | date: 'MMM d, y' }}</td>
                        <td class="small">
                          <span class="badge text-bg-light border text-dark me-1">{{ log.task?.key }}</span>
                          {{ log.task?.title }}
                        </td>
                        <td class="small text-muted">{{ log.note || '—' }}</td>
                        <td class="text-end fw-semibold">{{ log.hours }}h</td>
                      </tr>
                    } @empty {
                      <tr>
                        <td colspan="4" class="text-center text-muted py-3 small">
                          No hours logged on tasks during this week yet. Open a task card on the Kanban board to log time.
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>

              <!-- Manager Review Controls -->
              @if (sheet.status === 'submitted' && authService.hasPermission('timesheets.review')) {
                <div class="bg-light border rounded p-3">
                  <label class="form-label small fw-semibold">
                    Review Note (optional for approval, required for rejection)
                  </label>
                  <input
                    type="text"
                    class="form-control form-control-sm mb-3"
                    [(ngModel)]="reviewNoteInput"
                    placeholder="e.g. Approved for payroll, or please clarify Thursday hours..."
                  />
                  <div class="d-flex justify-content-end gap-2">
                    <button type="button" class="btn btn-outline-danger btn-sm" (click)="rejectSheet(sheet.id)">
                      <i class="bi bi-x-circle me-1"></i>Reject Timesheet
                    </button>
                    <button type="button" class="btn btn-success btn-sm" (click)="approveSheet(sheet.id)">
                      <i class="bi bi-check-circle me-1"></i>Approve Timesheet
                    </button>
                  </div>
                </div>
              }
            </div>

            <div class="modal-footer">
              @if (canSubmit(sheet)) {
                <button type="button" class="btn btn-success" (click)="submitSheet(sheet.id)">
                  <i class="bi bi-send me-1"></i>Submit Timesheet
                </button>
              }
              <button type="button" class="btn btn-secondary" (click)="activeSheet.set(null)">Close</button>
            </div>
          </div>
        </div>
      </div>
    }
  `
})
export class TimesheetsComponent implements OnInit {
  private readonly timesheetService = inject(TimesheetService);
  readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  private feedbackTimer: ReturnType<typeof setTimeout> | null = null;

  readonly statusTabs: { label: string; value: TimesheetStatus | '' }[] = [
    { label: 'All', value: '' },
    { label: 'Draft', value: 'draft' },
    { label: 'Submitted', value: 'submitted' },
    { label: 'Approved', value: 'approved' },
    { label: 'Rejected', value: 'rejected' }
  ];

  selectedWeekDate = new Date().toISOString().slice(0, 10);
  reviewNoteInput = '';

  readonly loading = signal(true);
  readonly creating = signal(false);
  readonly statusFilter = signal<TimesheetStatus | ''>('');
  readonly timesheets = signal<Timesheet[]>([]);
  readonly activeSheet = signal<Timesheet | null>(null);
  readonly feedbackMessage = signal<string | null>(null);
  readonly modalError = signal<string | null>(null);

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.feedbackTimer) clearTimeout(this.feedbackTimer);
    });
  }

  ngOnInit(): void {
    this.loadTimesheets();
  }

  setStatusFilter(status: TimesheetStatus | ''): void {
    this.statusFilter.set(status);
    this.loadTimesheets();
  }

  loadTimesheets(): void {
    this.loading.set(true);
    this.timesheetService.list({ status: this.statusFilter() }).subscribe({
      next: (list) => {
        this.timesheets.set(list);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  openOrCreateWeek(): void {
    if (!this.selectedWeekDate) return;
    this.creating.set(true);
    this.timesheetService.createOrFetch(this.selectedWeekDate).subscribe({
      next: (sheet) => {
        this.creating.set(false);
        this.activeSheet.set(sheet);
        this.modalError.set(null);
        this.loadTimesheets();
      },
      error: () => this.creating.set(false)
    });
  }

  inspectTimesheet(id: number): void {
    this.modalError.set(null);
    this.reviewNoteInput = '';
    this.timesheetService.getById(id).subscribe({
      next: (sheet) => this.activeSheet.set(sheet)
    });
  }

  canSubmit(ts: Timesheet): boolean {
    const me = this.authService.currentUser();
    return (
      this.authService.hasPermission('timesheets.submit') &&
      !!me &&
      ts.user.id === me.id &&
      (ts.status === 'draft' || ts.status === 'rejected')
    );
  }

  submitSheet(id: number): void {
    this.timesheetService.submit(id).subscribe({
      next: (updated) => {
        this.activeSheet.set(updated);
        this.showFeedback('Timesheet submitted for manager review.');
        this.loadTimesheets();
      },
      error: (err: HttpErrorResponse) => {
        const body = err.error as ApiErrorBody | undefined;
        this.modalError.set(body?.error?.message || 'Unable to submit timesheet.');
      }
    });
  }

  approveSheet(id: number): void {
    this.timesheetService.approve(id, this.reviewNoteInput.trim()).subscribe({
      next: (updated) => {
        this.activeSheet.set(updated);
        this.showFeedback('Timesheet approved.');
        this.loadTimesheets();
      },
      error: (err: HttpErrorResponse) => {
        const body = err.error as ApiErrorBody | undefined;
        this.modalError.set(body?.error?.message || 'Unable to approve timesheet.');
      }
    });
  }

  rejectSheet(id: number): void {
    const note = this.reviewNoteInput.trim();
    if (!note) {
      this.modalError.set('Please enter a review note explaining why the timesheet is rejected.');
      return;
    }

    this.timesheetService.reject(id, note).subscribe({
      next: (updated) => {
        this.activeSheet.set(updated);
        this.showFeedback('Timesheet rejected and returned to employee.');
        this.loadTimesheets();
      },
      error: (err: HttpErrorResponse) => {
        const body = err.error as ApiErrorBody | undefined;
        this.modalError.set(body?.error?.message || 'Unable to reject timesheet.');
      }
    });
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

  statusBadge(status: TimesheetStatus): string {
    switch (status) {
      case 'approved':
        return 'text-bg-success';
      case 'submitted':
        return 'text-bg-primary';
      case 'rejected':
        return 'text-bg-danger';
      default:
        return 'text-bg-secondary';
    }
  }
}
