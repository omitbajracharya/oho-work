import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DatePipe, UpperCasePipe } from '@angular/common';
import {
  CdkDrag,
  CdkDragDrop,
  CdkDropList,
  CdkDropListGroup,
  moveItemInArray,
  transferArrayItem
} from '@angular/cdk/drag-drop';
import { HttpErrorResponse } from '@angular/common/http';
import { Subscription } from 'rxjs';
import { ProjectService } from '../../../core/services/project.service';
import { TaskService } from '../../../core/services/task.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { RealtimeService } from '../../../core/services/realtime.service';
import { HasPermissionDirective } from '../../../shared/directives/has-permission.directive';
import { InitialsPipe } from '../../../shared/pipes/initials.pipe';
import { PriorityBadgePipe } from '../../../shared/pipes/priority-badge.pipe';
import { TaskDetailModalComponent } from '../task-detail-modal/task-detail-modal.component';
import {
  ApiErrorBody,
  Project,
  Task,
  TaskPriority,
  User,
  WorkflowColumn
} from '../../../core/models/api.models';

@Component({
  selector: 'app-project-board',
  standalone: true,
  imports: [
    RouterLink,
    ReactiveFormsModule,
    DatePipe,
    UpperCasePipe,
    CdkDropListGroup,
    CdkDropList,
    CdkDrag,
    HasPermissionDirective,
    InitialsPipe,
    PriorityBadgePipe,
    TaskDetailModalComponent
  ],
  templateUrl: './project-board.component.html',
  styleUrl: './project-board.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProjectBoardComponent implements OnInit, OnDestroy {
  private readonly projectService = inject(ProjectService);
  private readonly taskService = inject(TaskService);
  readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly realtime = inject(RealtimeService);
  private readonly fb = inject(FormBuilder);

  private boardEventSub?: Subscription;

  readonly id = input.required<string>();

  readonly loading = signal(true);
  readonly loadError = signal(false);
  readonly project = signal(null as Project | null);
  readonly columns = signal([] as WorkflowColumn[]);
  readonly members = signal([] as User[]);
  readonly allUsers = signal([] as User[]);

  readonly searchQuery = signal('');
  readonly assigneeFilter = signal(this.defaultAssigneeFilter());
  readonly priorityFilter = signal('all');

  readonly showTaskModal = signal(false);
  readonly savingTask = signal(false);
  readonly addingMemberInline = signal(false);
  readonly showMembersModal = signal(false);
  readonly selectedTask = signal(null as Task | null);

  readonly hasActiveFilters = computed(
    () =>
      this.searchQuery().trim().length > 0 ||
      this.assigneeFilter() !== 'all' ||
      this.priorityFilter() !== 'all'
  );

  readonly isDragPausedByFilter = computed(
    () => this.searchQuery().trim().length > 0 || this.priorityFilter() !== 'all'
  );

  readonly visibleMembers = computed(() => this.members().slice(0, 4));
  readonly overflowMembersCount = computed(() => Math.max(0, this.members().length - 4));

  readonly filteredColumns = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const assignee = this.assigneeFilter();
    const priority = this.priorityFilter();
    const currentUserId = this.authService.currentUser()?.id;

    return this.columns().map((column) => {
      const allTasks = column.tasks ?? [];
      const visibleTasks = allTasks.filter((task) => {
        if (query && !task.title.toLowerCase().includes(query) && !task.key.toLowerCase().includes(query)) {
          return false;
        }
        if (priority !== 'all' && task.priority !== priority) {
          return false;
        }
        if (assignee === 'mine' && task.assignee?.id !== currentUserId) {
          return false;
        }
        if (assignee === 'unassigned' && task.assignee !== null) {
          return false;
        }
        if (
          assignee !== 'all' &&
          assignee !== 'mine' &&
          assignee !== 'unassigned' &&
          task.assignee?.id !== Number(assignee)
        ) {
          return false;
        }
        return true;
      });

      return {
        column,
        totalCount: allTasks.length,
        visibleTasks
      };
    });
  });

  readonly totalTasksCount = computed(() =>
    this.columns().reduce((sum, col) => sum + (col.tasks?.length ?? 0), 0)
  );

  readonly visibleTasksCount = computed(() =>
    this.filteredColumns().reduce((sum, entry) => sum + entry.visibleTasks.length, 0)
  );

  readonly availableUsers = computed(() => {
    const memberIds = new Set(this.members().map((m) => m.id));
    return this.allUsers().filter((u) => !memberIds.has(u.id));
  });

  readonly taskForm = this.fb.group({
    title: ['', [Validators.required]],
    description: [''],
    workflow_column_id: [0],
    priority: ['medium' as TaskPriority],
    assignee_id: [null as number | null],
    due_date: ['']
  });

  ngOnInit(): void {
    this.assigneeFilter.set(this.defaultAssigneeFilter());
    this.loadBoard();
    this.loadProjectDetails();
    if (this.authService.hasPermission('projects.members')) {
      this.ensureAllUsersLoaded();
    }

    const pid = Number(this.id());
    if (!Number.isNaN(pid) && pid > 0) {
      this.realtime.watchProject(pid);
      this.boardEventSub = this.realtime.boardEvents$.subscribe((ev) => {
        if (ev.project_id === pid) {
          this.loadBoard();
        }
      });
    }
  }

  ngOnDestroy(): void {
    this.boardEventSub?.unsubscribe();
    const pid = Number(this.id());
    if (!Number.isNaN(pid) && pid > 0) {
      this.realtime.unwatchProject(pid);
    }
  }

  private defaultAssigneeFilter(): string {
    const isManagerScope =
      this.authService.hasPermission('projects.view_all') ||
      this.authService.hasPermission('tasks.edit_any') ||
      this.authService.hasPermission('tasks.move_any');
    return isManagerScope ? 'all' : 'mine';
  }

  private ensureAllUsersLoaded(): void {
    if (this.allUsers().length === 0) {
      this.projectService.listUsers().subscribe({
        next: (users) => this.allUsers.set(users)
      });
    }
  }

  clearFilters(): void {
    this.searchQuery.set('');
    this.assigneeFilter.set('all');
    this.priorityFilter.set('all');
  }

  toggleMyTasksFilter(): void {
    this.assigneeFilter.set(this.assigneeFilter() === 'mine' ? 'all' : 'mine');
  }

  toggleMemberFilter(memberId: number): void {
    const target = memberId.toString();
    this.assigneeFilter.set(this.assigneeFilter() === target ? 'all' : target);
  }

  isWipExceeded(col: WorkflowColumn, count: number): boolean {
    return !!col.wip_limit && count > col.wip_limit;
  }

  wipBadgeClass(col: WorkflowColumn, count: number): string {
    if (!col.wip_limit) return 'text-bg-secondary';
    if (count > col.wip_limit) return 'text-bg-danger';
    if (count === col.wip_limit) return 'text-bg-warning';
    return 'text-bg-secondary';
  }

  loadBoard(): void {
    const projectId = Number(this.id());
    this.loadError.set(false);
    this.taskService.getBoard(projectId).subscribe({
      next: (res) => {
        this.project.set(res.project);
        this.columns.set(
          res.columns.map((c) => ({
            ...c,
            tasks: [...(c.tasks ?? [])].sort((a, b) => a.position - b.position)
          }))
        );
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.loadError.set(true);
        this.toast.error('Unable to load Kanban board. Please try again.');
      }
    });
  }

  loadProjectDetails(): void {
    const projectId = Number(this.id());
    this.projectService.getById(projectId).subscribe({
      next: (proj) => this.members.set(proj.members ?? [])
    });
  }

  canDragTask(task: Task): boolean {
    if (this.authService.hasPermission('tasks.move_any')) {
      return true;
    }
    const me = this.authService.currentUser();
    return this.authService.hasPermission('tasks.move_own') && !!me && task.assignee?.id === me.id;
  }

  onDrop(event: CdkDragDrop<Task[]>, targetColumn: WorkflowColumn): void {
    if (this.isDragPausedByFilter()) return;
    if (event.previousContainer === event.container && event.previousIndex === event.currentIndex) {
      return;
    }

    const movedTask = event.previousContainer.data[event.previousIndex];
    if (!movedTask || !this.canDragTask(movedTask)) return;

    const changedColumn = event.previousContainer !== event.container;

    if (!changedColumn) {
      moveItemInArray(event.container.data, event.previousIndex, event.currentIndex);
    } else {
      transferArrayItem(
        event.previousContainer.data,
        event.container.data,
        event.previousIndex,
        event.currentIndex
      );
      movedTask.workflow_column_id = targetColumn.id;
    }

    this.columns.update((cols) => [...cols]);

    this.taskService.moveTask(movedTask.id, targetColumn.id, event.currentIndex).subscribe({
      next: () => {
        if (changedColumn) {
          this.toast.success(`Moved ${movedTask.key} to ${targetColumn.name}.`);
        }
      },
      error: (err: HttpErrorResponse) => {
        const body = err.error as ApiErrorBody | undefined;
        this.toast.error(body?.error?.message || 'Could not move task.');
        this.loadBoard();
      }
    });
  }

  openCreateTaskModal(): void {
    const firstColId = this.columns()[0]?.id ?? 0;
    this.taskForm.reset({
      title: '',
      description: '',
      workflow_column_id: firstColId,
      priority: 'medium',
      assignee_id: null,
      due_date: ''
    });
    if (this.authService.hasPermission('projects.members')) {
      this.ensureAllUsersLoaded();
    }
    this.showTaskModal.set(true);
  }

  addAndAssignMember(userId: number): void {
    const proj = this.project();
    if (!proj || !userId) return;

    this.addingMemberInline.set(true);
    this.projectService.addMember(proj.id, userId).subscribe({
      next: (updated) => {
        this.members.set(updated.members ?? []);
        this.taskForm.patchValue({ assignee_id: userId });
        this.addingMemberInline.set(false);
        this.toast.success('Member added to project and selected as assignee.');
      },
      error: () => {
        this.addingMemberInline.set(false);
        this.toast.error('Could not add member to project.');
      }
    });
  }

  createTask(): void {
    if (this.taskForm.invalid) {
      this.taskForm.markAllAsTouched();
      return;
    }

    const proj = this.project();
    if (!proj) return;

    this.savingTask.set(true);
    const val = this.taskForm.getRawValue();
    this.taskService
      .createTask(proj.id, {
        title: (val.title ?? '').trim(),
        description: val.description ?? '',
        workflow_column_id: val.workflow_column_id || undefined,
        priority: (val.priority as TaskPriority) || 'medium',
        assignee_id: val.assignee_id,
        due_date: val.due_date || null
      })
      .subscribe({
        next: (created) => {
          this.savingTask.set(false);
          this.showTaskModal.set(false);
          this.toast.success(`Task ${created.key} created.`);
          this.loadBoard();
        },
        error: () => {
          this.savingTask.set(false);
          this.toast.error('Failed to create task.');
        }
      });
  }

  openMembersModal(): void {
    this.showMembersModal.set(true);
    this.ensureAllUsersLoaded();
  }

  addProjectMember(userId: number): void {
    const proj = this.project();
    if (!proj || !userId) return;

    this.projectService.addMember(proj.id, userId).subscribe({
      next: (updated) => {
        this.members.set(updated.members ?? []);
        this.toast.success('Member added to project.');
      }
    });
  }

  removeProjectMember(userId: number): void {
    const proj = this.project();
    if (!proj) return;

    this.projectService.removeMember(proj.id, userId).subscribe({
      next: (updated) => {
        this.members.set(updated.members ?? []);
        this.toast.info('Member removed from project.');
      }
    });
  }

  completedSubtasks(task: Task): number {
    return task.subtasks.filter((s) => s.completed).length;
  }
}