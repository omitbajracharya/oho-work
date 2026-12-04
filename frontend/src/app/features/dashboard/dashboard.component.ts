import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DatePipe, TitleCasePipe, UpperCasePipe } from '@angular/common';
import { DashboardService } from '../../core/services/dashboard.service';
import { AuthService } from '../../core/services/auth.service';
import { DashboardSummary } from '../../core/models/api.models';
import { PriorityBadgePipe } from '../../shared/pipes/priority-badge.pipe';
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';
import { TwitterStickyDirective } from '../../shared/directives/twitter-sticky.directive';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    RouterLink,
    DatePipe,
    TitleCasePipe,
    UpperCasePipe,
    PriorityBadgePipe,
    HasPermissionDirective,
    TwitterStickyDirective
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DashboardComponent implements OnInit {
  private readonly dashboardService = inject(DashboardService);
  readonly authService = inject(AuthService);

  readonly loading = signal(true);
  readonly data = signal(null as DashboardSummary | null);

  ngOnInit(): void {
    this.dashboardService.getSummary().subscribe({
      next: (summary) => {
        this.data.set(summary);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }
}
