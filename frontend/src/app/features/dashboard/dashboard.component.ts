import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DatePipe, UpperCasePipe } from '@angular/common';
import { DashboardService } from '../../core/services/dashboard.service';
import { AuthService } from '../../core/services/auth.service';
import { DashboardSummary, TaskPriority } from '../../core/models/api.models';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, DatePipe, UpperCasePipe],
  template: `
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
      <div>
        <h4 class="fw-bold mb-1">Welcome back, {{ authService.currentUser()?.name }}</h4>
        <p class="text-muted small mb-0">Here is your current project and workload overview.</p>
      </div>
      <div class="d-flex gap-2">
        <a routerLink="/daily-updates" class="btn btn-outline-primary btn-sm">
          <i class="bi bi-journal-plus me-1"></i>Daily Standup
        </a>
        <a routerLink="/projects" class="btn btn-primary btn-sm">
          <i class="bi bi-kanban me-1"></i>Open Projects
        </a>
      </div>
    </div>

    @if (loading()) {
      <div class="text-center py-5">
        <div class="spinner-border text-primary"></div>
      </div>
    } @else if (data(); as summary) {
      <!-- Personal KPI Cards -->
      <div class="row g-3 mb-4">
        <div class="col-sm-6 col-xl-3">
          <div class="card h-100">
            <div class="card-body">
              <div class="text-muted small fw-semibold mb-1">Active Projects</div>
              <div class="fs-3 fw-bold text-primary">{{ summary.active_projects_count }}</div>
            </div>
          </div>
        </div>

        <div class="col-sm-6 col-xl-3">
          <div class="card h-100">
            <div class="card-body">
              <div class="text-muted small fw-semibold mb-1">My Open Tasks</div>
              <div class="fs-3 fw-bold">{{ summary.my_open_tasks_count }}</div>
              @if (summary.my_overdue_tasks_count > 0) {
                <div class="small text-danger fw-semibold mt-1">
                  <i class="bi bi-exclamation-circle me-1"></i>{{ summary.my_overdue_tasks_count }} overdue
                </div>
              }
            </div>
          </div>
        </div>

        <div class="col-sm-6 col-xl-3">
          <div class="card h-100">
            <div class="card-body">
              <div class="text-muted small fw-semibold mb-1">Hours Logged (This Week)</div>
              <div class="fs-3 fw-bold text-success">{{ summary.hours_logged_this_week }}h</div>
            </div>
          </div>
        </div>

        <div class="col-sm-6 col-xl-3">
          <div class="card h-100">
            <div class="card-body">
              <div class="text-muted small fw-semibold mb-1">Today's Standup</div>
              @if (summary.today_update_submitted) {
                <span class="badge text-bg-success fs-6 mt-1">
                  <i class="bi bi-check-circle me-1"></i>Submitted
                </span>
              } @else {
                <span class="badge text-bg-warning fs-6 mt-1">
                  <i class="bi bi-clock me-1"></i>Pending
                </span>
              }
            </div>
          </div>
        </div>
      </div>

      <!-- Manager Team Overview -->
      @if (summary.team; as team) {
        <div class="card mb-4 border-primary-subtle">
          <div class="card-header bg-primary-subtle text-primary-emphasis fw-semibold small">
            <i class="bi bi-people-fill me-1"></i>Team Pulse (Manager Overview)
          </div>
          <div class="card-body">
            <div class="row g-3 text-center">
              <div class="col-6 col-md-3">
                <div class="fs-4 fw-bold text-success">{{ team.standups_submitted_today }}</div>
                <div class="small text-muted">Standups Submitted Today</div>
              </div>
              <div class="col-6 col-md-3">
                <div class="fs-4 fw-bold text-warning">{{ team.standups_pending_today }}</div>
                <div class="small text-muted">Standups Pending Today</div>
              </div>
              <div class="col-6 col-md-3">
                <div class="fs-4 fw-bold text-info">{{ team.pending_timesheets_count }}</div>
                <div class="small text-muted">Timesheets Awaiting Review</div>
              </div>
              <div class="col-6 col-md-3">
                <div class="fs-4 fw-bold">{{ team.total_open_tasks_count }}</div>
                <div class="small text-muted">Total Open Project Tasks</div>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- My Assigned Tasks -->
      <div class="card">
        <div class="card-header bg-white fw-semibold d-flex justify-content-between align-items-center">
          <span>My Assigned Tasks</span>
          <a routerLink="/projects" class="small text-decoration-none">View All Boards &rarr;</a>
        </div>
        <div class="table-responsive">
          <table class="table table-hover align-middle mb-0">
            <thead class="table-light small">
              <tr>
                <th>Key</th>
                <th>Title</th>
                <th>Priority</th>
                <th>Due Date</th>
                <th class="text-end">Board</th>
              </tr>
            </thead>
            <tbody>
              @for (task of summary.my_tasks; track task.id) {
                <tr>
                  <td><span class="badge text-bg-light border text-dark">{{ task.key }}</span></td>
                  <td class="fw-medium">{{ task.title }}</td>
                  <td>
                    <span class="badge" [class]="priorityBadge(task.priority)">
                      {{ task.priority | uppercase }}
                    </span>
                  </td>
                  <td class="small text-muted">
                    {{ task.due_date ? (task.due_date | date: 'mediumDate') : '—' }}
                  </td>
                  <td class="text-end">
                    <a [routerLink]="['/projects', task.project_id]" class="btn btn-sm btn-outline-secondary">
                      Open Board
                    </a>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" class="text-center text-muted py-4">
                    No open tasks assigned to you right now.
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    }
  `
})
export class DashboardComponent implements OnInit {
  private readonly dashboardService = inject(DashboardService);
  readonly authService = inject(AuthService);

  readonly loading = signal(true);
  readonly data = signal<DashboardSummary | null>(null);

  ngOnInit(): void {
    this.dashboardService.getSummary().subscribe({
      next: (summary) => {
        this.data.set(summary);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  priorityBadge(priority: TaskPriority): string {
    switch (priority) {
      case 'urgent':
        return 'text-bg-danger';
      case 'high':
        return 'text-bg-warning';
      case 'medium':
        return 'text-bg-info';
      default:
        return 'text-bg-secondary';
    }
  }
}
