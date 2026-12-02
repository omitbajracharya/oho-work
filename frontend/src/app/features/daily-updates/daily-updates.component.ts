import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DatePipe, TitleCasePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { DailyUpdateService, PendingUpdatesResponse } from '../../core/services/daily-update.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';
import { InitialsPipe } from '../../shared/pipes/initials.pipe';
import { ApiErrorBody, DailyUpdate } from '../../core/models/api.models';

@Component({
  selector: 'app-daily-updates',
  standalone: true,
  imports: [ReactiveFormsModule, DatePipe, TitleCasePipe, HasPermissionDirective, InitialsPipe],
  templateUrl: './daily-updates.component.html',
  styleUrl: './daily-updates.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DailyUpdatesComponent implements OnInit {
  private readonly dailyUpdateService = inject(DailyUpdateService);
  readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  readonly todayIso = new Date().toISOString().slice(0, 10);
  readonly selectedDate = signal(this.todayIso);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly formError = signal(null as string | null);

  readonly updates = signal([] as DailyUpdate[]);
  readonly pendingInfo = signal(null as PendingUpdatesResponse | null);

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
        this.toast.success(existing ? 'Standup updated successfully.' : 'Standup submitted successfully.');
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
    this.toast.success('Reminder message copied to clipboard!');
  }
}
