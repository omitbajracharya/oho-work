import { Component, OnInit, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TitleCasePipe } from '@angular/common';
import { AuthService } from '../core/services/auth.service';
import { HasPermissionDirective } from '../shared/directives/has-permission.directive';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TitleCasePipe, HasPermissionDirective],
  template: `
    <div class="d-flex min-vh-100">
      <!-- Sidebar -->
      <aside class="bg-dark text-white d-flex flex-column p-3" style="width: 250px; flex-shrink: 0;">
        <a routerLink="/dashboard" class="d-flex align-items-center gap-2 text-white text-decoration-none mb-4 px-2 pt-1">
          <span class="bg-primary rounded-2 d-inline-flex align-items-center justify-content-center" style="width: 34px; height: 34px;">
            <i class="bi bi-kanban"></i>
          </span>
          <span class="fs-5 fw-bold tracking-tight">OHO Work</span>
        </a>

        <nav class="nav nav-pills flex-column gap-1 mb-auto">
          <a
            routerLink="/dashboard"
            routerLinkActive="active"
            class="nav-link text-white-50 d-flex align-items-center gap-2"
          >
            <i class="bi bi-speedometer2"></i>
            <span>Dashboard</span>
          </a>

          <a
            routerLink="/projects"
            routerLinkActive="active"
            class="nav-link text-white-50 d-flex align-items-center gap-2"
          >
            <i class="bi bi-folder2-open"></i>
            <span>Projects & Board</span>
          </a>

          <a
            routerLink="/daily-updates"
            routerLinkActive="active"
            class="nav-link text-white-50 d-flex align-items-center gap-2"
          >
            <i class="bi bi-journal-check"></i>
            <span>Daily Updates</span>
          </a>

          <a
            routerLink="/timesheets"
            routerLinkActive="active"
            class="nav-link text-white-50 d-flex align-items-center gap-2"
          >
            <i class="bi bi-clock-history"></i>
            <span>Timesheets</span>
          </a>

          <ng-container *appHasPermission="'permissions.manage'">
            <div class="text-uppercase text-white-50 small fw-semibold px-3 mt-3 mb-1" style="font-size: 0.7rem;">
              Administration
            </div>
            <a
              routerLink="/permissions"
              routerLinkActive="active"
              class="nav-link text-white-50 d-flex align-items-center gap-2"
            >
              <i class="bi bi-shield-check"></i>
              <span>Role Permissions</span>
            </a>
          </ng-container>
        </nav>

        <div class="border-top border-secondary pt-3 mt-3 px-2">
          <div class="small text-white fw-semibold text-truncate">{{ authService.currentUser()?.name }}</div>
          <div class="small text-white-50 text-truncate">{{ authService.currentUser()?.email }}</div>
        </div>
      </aside>

      <!-- Main Area -->
      <div class="flex-grow-1 d-flex flex-column overflow-hidden">
        <header class="bg-white border-bottom px-4 py-2 d-flex align-items-center justify-content-between">
          <div class="d-flex align-items-center gap-2">
            <span class="badge text-bg-primary">{{ authService.currentUser()?.role | titlecase }}</span>
            <span class="text-muted small d-none d-sm-inline">Workspace</span>
          </div>

          <button type="button" class="btn btn-outline-danger btn-sm" (click)="authService.logout()">
            <i class="bi bi-box-arrow-right me-1"></i>Logout
          </button>
        </header>

        <main class="flex-grow-1 p-4 overflow-auto">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
  styles: [`
    .nav-pills .nav-link.active {
      background-color: #0d6efd;
      color: #fff !important;
    }
    .nav-pills .nav-link:hover:not(.active) {
      background-color: rgba(255, 255, 255, 0.08);
      color: #fff !important;
    }
  `]
})
export class ShellComponent implements OnInit {
  readonly authService = inject(AuthService);

  ngOnInit(): void {
    // Sync latest permissions from backend so live matrix edits reflect immediately
    this.authService.fetchMe().subscribe({ error: () => {} });
  }
}
