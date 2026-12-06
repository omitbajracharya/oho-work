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
  private isDragging = false;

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
    if (this.authService.hasPermission('projects.members') || this.authService.currentUser()?.role === 'manager') {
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
    const me = this.authService.currentUser();
    const isManagerScope =
      me?.role === 'manager' ||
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
    const me = this.authService.currentUser();
    if (!me) return false;

    if (me.role === 'manager' || this.authService.hasPermission('tasks.move_any')) {
      return true;
    }

    const canMoveOwn = me.role === 'employee' || this.authService.hasPermission('tasks.move_own');
    return canMoveOwn && task.assignee?.id === me.id;
  }

  onDragStarted(): void {
    this.isDragging = true;
  }

  onDragEnded(): void {
    setTimeout(() => {
      this.isDragging = false;
    }, 120);
  }

  openTaskCard(task: Task): void {
    if (this.isDragging) return;
    this.selectedTask.set(task);
  }

  onDrop(event: CdkDragDrop<Task[]>, targetColumn: WorkflowColumn): void {
    if (event.previousContainer === event.container && event.previousIndex === event.currentIndex) {
      return;
    }

    const movedTask: Task | undefined =
      (event.item.data as Task | undefined) ?? event.previousContainer.data[event.previousIndex];

    if (!movedTask || !this.canDragTask(movedTask)) {
      this.toast.error('You can only move tasks assigned to you.');
      return;
    }

    const sourceColumnId = movedTask.workflow_column_id;
    const changedColumn = sourceColumnId !== targetColumn.id;

    // Update visible list immediately for smooth CDK animation
    if (event.previousContainer === event.container) {
      moveItemInArray(event.container.data, event.previousIndex, event.currentIndex);
    } else {
      transferArrayItem(
        event.previousContainer.data,
        event.container.data,
        event.previousIndex,
        event.currentIndex
      );
    }

    // Determine target position in the underlying full column task list
    const targetColObj = this.columns().find((c) => c.id === targetColumn.id);
    const fullTargetTasks = (targetColObj?.tasks ?? []).filter((t) => t.id !== movedTask.id);
    const neighborAfter = event.container.data[event.currentIndex + 1];
    let fullTargetIndex = fullTargetTasks.length;
    if (neighborAfter) {
      const idx = fullTargetTasks.findIndex((t) => t.id === neighborAfter.id);
      if (idx !== -1) fullTargetIndex = idx;
    }

    // Update underlying columns signal cleanly
    this.columns.update((cols) =>
      cols.map((col) => {
        const remaining = (col.tasks ?? []).filter((t) => t.id !== movedTask.id);
        if (col.id === targetColumn.id) {
          const updatedTask: Task = { ...movedTask, workflow_column_id: targetColumn.id };
          const nextTasks = [...remaining];
          nextTasks.splice(fullTargetIndex, 0, updatedTask);
          return {
            ...col,
            tasks: nextTasks.map((t, idx) => ({ ...t, position: idx }))
          };
        }
        return {
          ...col,
          tasks: remaining.map((t, idx) => ({ ...t, position: idx }))
        };
      })
    );

    this.taskService.moveTask(movedTask.id, targetColumn.id, fullTargetIndex).subscribe({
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
    if (this.authService.hasPermission('projects.members') || this.authService.currentUser()?.role === 'manager') {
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