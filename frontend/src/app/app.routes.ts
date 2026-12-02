import { Routes } from '@angular/router';
import { authGuard, guestGuard, permissionGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login/login.component').then((m) => m.LoginComponent)
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell/shell.component').then((m) => m.ShellComponent),
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent)
      },
      {
        path: 'projects',
        loadComponent: () => import('./features/projects/project-list/project-list.component').then((m) => m.ProjectListComponent)
      },
      {
        path: 'projects/:id',
        loadComponent: () => import('./features/projects/project-board/project-board.component').then((m) => m.ProjectBoardComponent)
      },
      {
        path: 'daily-updates',
        loadComponent: () => import('./features/daily-updates/daily-updates.component').then((m) => m.DailyUpdatesComponent)
      },
      {
        path: 'timesheets',
        loadComponent: () => import('./features/timesheets/timesheets.component').then((m) => m.TimesheetsComponent)
      },
      {
        path: 'users',
        canActivate: [permissionGuard('permissions.manage')],
        loadComponent: () =>
          import('./features/users/user-management/user-management.component').then((m) => m.UserManagementComponent)
      },
      {
        path: 'permissions',
        canActivate: [permissionGuard('permissions.manage')],
        loadComponent: () =>
          import('./features/permissions/permission-matrix.component').then((m) => m.PermissionMatrixComponent)
      }
    ]
  },
  { path: '**', redirectTo: 'dashboard' }
];
