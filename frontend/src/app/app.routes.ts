import { Routes } from '@angular/router';
import { authGuard, guestGuard, permissionGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Sign In · OHO Work',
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
        title: 'Dashboard · OHO Work',
        loadComponent: () => import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent)
      },
      {
        path: 'projects',
        title: 'Projects · OHO Work',
        loadComponent: () => import('./features/projects/project-list/project-list.component').then((m) => m.ProjectListComponent)
      },
      {
        path: 'projects/:id',
        title: 'Kanban Board · OHO Work',
        loadComponent: () => import('./features/projects/project-board/project-board.component').then((m) => m.ProjectBoardComponent)
      },
      {
        path: 'daily-updates',
        title: 'Daily Updates · OHO Work',
        loadComponent: () => import('./features/daily-updates/daily-updates.component').then((m) => m.DailyUpdatesComponent)
      },
      {
        path: 'timesheets',
        title: 'Timesheets · OHO Work',
        loadComponent: () => import('./features/timesheets/timesheets.component').then((m) => m.TimesheetsComponent)
      },
      {
        path: 'users',
        title: 'Users & Onboarding · OHO Work',
        canActivate: [permissionGuard('permissions.manage')],
        loadComponent: () =>
          import('./features/users/user-management/user-management.component').then((m) => m.UserManagementComponent)
      },
      {
        path: 'permissions',
        title: 'Role Permissions · OHO Work',
        canActivate: [permissionGuard('permissions.manage')],
        loadComponent: () =>
          import('./features/permissions/permission-matrix.component').then((m) => m.PermissionMatrixComponent)
      }
    ]
  },
  { path: '**', redirectTo: 'dashboard' }
];