import { Routes } from '@angular/router';
import { authGuard, guestGuard, permissionGuard } from './core/guards/auth.guard';
import { ShellComponent } from './layout/shell.component';
import { LoginComponent } from './features/auth/login.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { PermissionMatrixComponent } from './features/permissions/permission-matrix.component';
import { ProjectsComponent } from './features/projects/projects.component';
import { ProjectBoardComponent } from './features/projects/project-board.component';
import { DailyUpdatesComponent } from './features/daily-updates/daily-updates.component';
import { TimesheetsComponent } from './features/timesheets/timesheets.component';

export const routes: Routes = [
  { path: 'login', canActivate: [guestGuard], component: LoginComponent },
  {
    path: '',
    canActivate: [authGuard],
    component: ShellComponent,
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: DashboardComponent },
      { path: 'projects', component: ProjectsComponent },
      { path: 'projects/:id', component: ProjectBoardComponent },
      { path: 'daily-updates', component: DailyUpdatesComponent },
      { path: 'timesheets', component: TimesheetsComponent },
      {
        path: 'permissions',
        canActivate: [permissionGuard('permissions.manage')],
        component: PermissionMatrixComponent
      }
    ]
  },
  { path: '**', redirectTo: 'dashboard' }
];
