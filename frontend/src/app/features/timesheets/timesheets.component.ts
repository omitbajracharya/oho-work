import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe, TitleCasePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { TimesheetService } from '../../core/services/timesheet.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';
import { StatusBadgePipe } from '../../shared/pipes/status-badge.pipe';
import { ApiErrorBody, Timesheet, TimesheetStatus } from '../../core/models/api.models';

@Component({
  selector: 'app-timesheets',
  standalone: true,
  imports: [FormsModule, DatePipe, TitleCasePipe, HasPermissionDirective, StatusBadgePipe],
  templateUrl: './timesheets.component.html',
  styleUrl: './timesheets.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TimesheetsComponent implements OnInit {
  private readonly timesheetService = inject(TimesheetService);
  readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);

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
  readonly statusFilter = signal('' as TimesheetStatus | '');
  readonly timesheets = signal([] as Timesheet[]);
  readonly activeSheet = signal(null as Timesheet | null);
  readonly modalError = signal(null as string | null);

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
        this.toast.success('Timesheet submitted for manager review.');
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
        this.toast.success('Timesheet approved.');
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
        this.toast.info('Timesheet rejected and returned to employee.');
        this.loadTimesheets();
      },
      error: (err: HttpErrorResponse) => {
        const body = err.error as ApiErrorBody | undefined;
        this.modalError.set(body?.error?.message || 'Unable to reject timesheet.');
      }
    });
  }
}
