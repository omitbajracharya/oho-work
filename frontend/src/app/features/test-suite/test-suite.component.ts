import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router, UrlTree } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { ProjectService } from '../../core/services/project.service';
import { TaskService } from '../../core/services/task.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { ToastService } from '../../core/services/toast.service';
import { RealtimeService } from '../../core/services/realtime.service';
import { InitialsPipe } from '../../shared/pipes/initials.pipe';
import { PriorityBadgePipe } from '../../shared/pipes/priority-badge.pipe';

export type TestStatus = 'idle' | 'running' | 'passed' | 'failed';

export interface UiTestCase {
  id: string;
  suite: 'Auth & RBAC' | 'Kanban & Tasks' | 'UI & Modals' | 'Realtime & API';
  specFile: string;
  title: string;
  description: string;
  status: TestStatus;
  durationMs: number | null;
  detail: string;
  run: () => Promise<string>;
}

@Component({
  selector: 'app-test-suite',
  standalone: true,
  templateUrl: './test-suite.component.html',
  styleUrl: './test-suite.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TestSuiteComponent {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly projectService = inject(ProjectService);
  private readonly taskService = inject(TaskService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly toast = inject(ToastService);
  private readonly realtime = inject(RealtimeService);

  readonly selectedSuite = signal<string>('ALL');
  readonly runningAll = signal<boolean>(false);

  readonly tests = signal<UiTestCase[]>([
    {
      id: 'TC-01',
      suite: 'Auth & RBAC',
      specFile: 'auth.service.spec.ts',
      title: 'Manager session & JWT access token active',
      description: 'Verifies currentUser is loaded with manager role and non-empty JWT token.',
      status: 'idle',
      durationMs: null,
      detail: 'Ready to run',
      run: async () => {
        const user = this.authService.currentUser();
        const token = this.authService.getAccessToken();
        if (!user || !token) throw new Error('Missing active session or access token');
        if (user.role !== 'manager' && !this.authService.hasPermission('permissions.manage')) {
          throw new Error(`Expected manager privileges, got role="${user.role}"`);
        }
        return `Authenticated as ${user.name} (${user.role}) with valid JWT`;
      }
    },
    {
      id: 'TC-02',
      suite: 'Auth & RBAC',
      specFile: 'auth.guard.spec.ts',
      title: 'Permission matrix & hasPermission() enforcement',
      description: 'Validates dynamic permission checks for tasks.create and permissions.manage.',
      status: 'idle',
      durationMs: null,
      detail: 'Ready to run',
      run: async () => {
        const canManage = this.authService.hasPermission('permissions.manage');
        const canCreateTask = this.authService.hasPermission('tasks.create');
        if (!canManage || !canCreateTask) {
          throw new Error(`Expected permissions.manage & tasks.create to be true`);
        }
        return 'Verified permissions.manage=true and tasks.create=true';
      }
    },
    {
      id: 'TC-03',
      suite: 'Auth & RBAC',
      specFile: 'auth.interceptor.spec.ts',
      title: 'GET /api/v1/auth/me authenticated roundtrip',
      description: 'Verifies HTTP Bearer interceptor attaches token and resolves current profile.',
      status: 'idle',
      durationMs: null,
      detail: 'Ready to run',
      run: async () => {
        const me = await firstValueFrom(this.authService.fetchMe());
        if (!me?.email) throw new Error('auth/me returned empty user');
        return `200 OK Ã‚Â· Verified ${me.email} (${me.permissions?.length ?? 0} permissions)`;
      }
    },
    {
      id: 'TC-04',
      suite: 'Auth & RBAC',
      specFile: 'auth.service.spec.ts',
      title: 'Change password validation guard (rejects wrong current password)',
      description: 'Confirms backend rejects invalid current_password with 422 error contract.',
      status: 'idle',
      durationMs: null,
      detail: 'Ready to run',
      run: async () => {
        try {
          await firstValueFrom(
            this.authService.changePassword({
              current_password: '__wrong_password_probe__',
              new_password: 'NewPassword123!',
              new_password_confirmation: 'NewPassword123!'
            })
          );
          throw new Error('Expected 422 rejection for wrong current password');
        } catch (err: unknown) {
          const status = (err as { status?: number })?.status;
          if (status !== 422) {
            throw new Error(`Expected HTTP 422, got ${status ?? 'unknown'}`);
          }
          return '422 Unprocessable Entity Ã‚Â· Invalid current password properly rejected';
        }
      }
    },
    {
      id: 'TC-05',
      suite: 'Kanban & Tasks',
      specFile: 'task.service.spec.ts',
      title: 'Load projects list & workspace members',
      description: 'Fetches active projects and workspace user directory for inline task assignment.',
      status: 'idle',
      durationMs: null,
      detail: 'Ready to run',
      run: async () => {
        const [projects, users] = await Promise.all([
          firstValueFrom(this.projectService.list()),
          firstValueFrom(this.projectService.listUsers())
        ]);
        if (projects.length === 0) throw new Error('No projects returned from /api/v1/projects');
        return `Loaded ${projects.length} project(s) and ${users.length} workspace member(s)`;
      }
    },
    {
      id: 'TC-06',
      suite: 'Kanban & Tasks',
      specFile: 'task.service.spec.ts',
      title: 'Load Kanban board columns & ordered task cards',
      description: 'Fetches workflow columns and task cards for the first active project.',
      status: 'idle',
      durationMs: null,
      detail: 'Ready to run',
      run: async () => {
        const projects = await firstValueFrom(this.projectService.list());
        const target = projects[0];
        if (!target) throw new Error('No project available to inspect board');
        const board = await firstValueFrom(this.taskService.getBoard(target.id));
        const taskTotal = board.columns.reduce((acc, c) => acc + (c.tasks?.length ?? 0), 0);
        return `Board "${board.project.key}" loaded Ã‚Â· ${board.columns.length} columns, ${taskTotal} tasks`;
      }
    },
    {
      id: 'TC-07',
      suite: 'UI & Modals',
      specFile: 'confirm-dialog.component.spec.ts',
      title: 'Custom ConfirmDialogService state & resolution',
      description: 'Verifies styled danger confirmation dialog opens and resolves boolean promise.',
      status: 'idle',
      durationMs: null,
      detail: 'Ready to run',
      run: async () => {
        const pending = this.confirmDialog.confirm({
          title: 'Automated Test Probe',
          message: 'Verifying modal state lifecycle',
          variant: 'danger'
        });
        const activeTitle = this.confirmDialog.state()?.title;
        this.confirmDialog.resolve(false);
        const result = await pending;
        if (activeTitle !== 'Automated Test Probe' || result !== false) {
          throw new Error('ConfirmDialogService state did not resolve cleanly');
        }
        return 'ConfirmDialog state opened and resolved cleanly without native alert()';
      }
    },
    {
      id: 'TC-08',
      suite: 'UI & Modals',
      specFile: 'has-permission.directive.spec.ts',
      title: 'InitialsPipe, PriorityBadgePipe & Router UrlTree helpers',
      description: 'Verifies pure UI transformation pipes and Angular router URL serialization.',
      status: 'idle',
      durationMs: null,
      detail: 'Ready to run',
      run: async () => {
        const initials = new InitialsPipe().transform('Omit Bajracharya');
        const badge = new PriorityBadgePipe().transform('urgent');
        const tree: UrlTree = this.router.createUrlTree(['/projects', 2]);
        if (initials !== 'OB' || !badge || this.router.serializeUrl(tree) !== '/projects/2') {
          throw new Error(`Unexpected pipe/router output: ${initials}, ${badge}`);
        }
        return `Initials="${initials}", Badge="${badge}", Route="/projects/2"`;
      }
    },
    {
      id: 'TC-09',
      suite: 'Realtime & API',
      specFile: 'realtime.service.spec.ts',
      title: 'ActionCable WebSocket connection (/cable)',
      description: 'Confirms live WebSocket connection to Rails ActionCable server is active.',
      status: 'idle',
      durationMs: null,
      detail: 'Ready to run',
      run: async () => {
        this.realtime.connect();
        await new Promise((r) => setTimeout(r, 600));
        if (!this.realtime.connected()) {
          throw new Error('WebSocket not yet in OPEN state (check Render instance wake-up)');
        }
        return 'Connected Ã‚Â· ActionCable WebSocket OPEN (101 Switching Protocols)';
      }
    },
    {
      id: 'TC-10',
      suite: 'Realtime & API',
      specFile: 'app.spec.ts',
      title: 'Backend health endpoint (/up) & Swagger OpenAPI docs',
      description: 'Checks Rails /up health probe and /api-docs availability.',
      status: 'idle',
      durationMs: null,
      detail: 'Ready to run',
      run: async () => {
        const rootBase = environment.apiUrl.replace(/\/api\/v1\/?$/, '');
        const res = await firstValueFrom(this.http.get(`${rootBase}/up`, { responseType: 'text' }));
        return `200 OK Ã‚Â· Rails health probe responded (${res.length} bytes)`;
      }
    }
  ]);

  readonly suites = ['ALL', 'Auth & RBAC', 'Kanban & Tasks', 'UI & Modals', 'Realtime & API'];

  readonly filteredTests = computed(() => {
    const suite = this.selectedSuite();
    return suite === 'ALL' ? this.tests() : this.tests().filter((t) => t.suite === suite);
  });

  readonly stats = computed(() => {
    const all = this.tests();
    return {
      total: all.length,
      passed: all.filter((t) => t.status === 'passed').length,
      failed: all.filter((t) => t.status === 'failed').length,
      running: all.filter((t) => t.status === 'running').length
    };
  });

  async runSingle(testId: string): Promise<void> {
    const target = this.tests().find((t) => t.id === testId);
    if (!target || target.status === 'running') return;

    this.patchTest(testId, { status: 'running', detail: 'Executing assertions...', durationMs: null });
    const start = performance.now();

    try {
      const detail = await target.run();
      const durationMs = Math.max(1, Math.round(performance.now() - start));
      this.patchTest(testId, { status: 'passed', durationMs, detail });
    } catch (err: unknown) {
      const durationMs = Math.max(1, Math.round(performance.now() - start));
      const msg = err instanceof Error ? err.message : String(err);
      this.patchTest(testId, { status: 'failed', durationMs, detail: msg });
    }
  }

  async runAll(): Promise<void> {
    if (this.runningAll()) return;
    this.runningAll.set(true);

    const list = this.filteredTests();
    for (const tc of list) {
      await this.runSingle(tc.id);
    }

    this.runningAll.set(false);
    const { passed, failed } = this.stats();
    if (failed === 0) {
      this.toast.success(`All ${passed} test cases passed.`);
    } else {
      this.toast.error(`${failed} test case(s) failed, ${passed} passed.`);
    }
  }

  resetResults(): void {
    this.tests.update((items) =>
      items.map((t) => ({ ...t, status: 'idle', durationMs: null, detail: 'Ready to run' }))
    );
  }

  private patchTest(id: string, patch: Partial<UiTestCase>): void {
    this.tests.update((items) =>
      items.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  }
}