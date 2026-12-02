import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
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
import { ProjectService } from '../../core/services/project.service';
import { TaskService } from '../../core/services/task.service';
import { AuthService } from '../../core/services/auth.service';
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';
import { TaskDetailModalComponent } from './task-detail-modal.component';
import {
  ApiErrorBody,
  Project,
  Task,
  TaskPriority,
  User,
  WorkflowColumn
} from '../../core/models/api.models';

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
    TaskDetailModalComponent
  ],
  template: `
    @if (loading()) {
      <div class="text-center py-5">
        <div class="spinner-border text-primary"></div>
      </div>
    } @else if (project(); as proj) {
      <!-- Board Header -->
      <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div class="d-flex align-items-center gap-2">
          <a routerLink="/projects" class="btn btn-outline-secondary btn-sm">
            <i class="bi bi-arrow-left"></i>
          </a>
          <span class="badge text-bg-primary fs-6">{{ proj.key }}</span>
          <h4 class="fw-bold mb-0">{{ proj.name }}</h4>
        </div>

        <div class="d-flex flex-wrap align-items-center gap-2">
          <button
            *appHasPermission="'projects.members'"
            type="button"
            class="btn btn-outline-secondary btn-sm"
            (click)="openMembersModal()"
          >
            <i class="bi bi-people me-1"></i>Members ({{ members().length }})
          </button>

          <button
            *appHasPermission="'tasks.create'"
            type="button"
            class="btn btn-primary btn-sm"
            (click)="openCreateTaskModal()"
          >
            <i class="bi bi-plus-lg me-1"></i>New Task
          </button>
        </div>
      </div>

      <!-- Instant Signal Filter Bar -->
      <div class="card mb-3">
        <div class="card-body py-2 px-3 d-flex flex-wrap align-items-center gap-2">
          <div class="input-group input-group-sm" style="max-width: 260px;">
            <span class="input-group-text bg-white"><i class="bi bi-search text-muted"></i></span>
            <input
              type="text"
              class="form-control border-start-0"
              placeholder="Search key or title..."
              [value]="searchQuery()"
              (input)="searchQuery.set($any($event.target).value)"
            />
          </div>

          <select
            class="form-select form-select-sm"
            style="max-width: 190px;"
            [value]="assigneeFilter()"
            (change)="assigneeFilter.set($any($event.target).value)"
          >
            <option value="all">All Assignees</option>
            <option value="mine">Assigned to Me</option>
            <option value="unassigned">Unassigned</option>
            @for (m of members(); track m.id) {
              <option [value]="m.id.toString()">{{ m.name }}</option>
            }
          </select>

          <select
            class="form-select form-select-sm"
            style="max-width: 160px;"
            [value]="priorityFilter()"
            (change)="priorityFilter.set($any($event.target).value)"
          >
            <option value="all">All Priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          @if (hasActiveFilters()) {
            <button type="button" class="btn btn-outline-secondary btn-sm" (click)="clearFilters()">
              <i class="bi bi-x-circle me-1"></i>Clear Filters
            </button>
            <span class="small text-muted ms-auto">
              <i class="bi bi-info-circle me-1"></i>Drag-and-drop paused while filtered
            </span>
          }
        </div>
      </div>

      @if (boardError()) {
        <div class="alert alert-danger py-2 small d-flex justify-content-between align-items-center">
          <span>{{ boardError() }}</span>
          <button type="button" class="btn-close btn-sm" (click)="boardError.set(null)"></button>
        </div>
      }

      <!-- Kanban Columns -->
      <div class="d-flex gap-3 overflow-x-auto pb-3" cdkDropListGroup style="min-height: 68vh;">
        @for (entry of filteredColumns(); track entry.column.id) {
          <div
            class="border rounded-3 p-2 d-flex flex-column"
            [class.bg-light]="!isWipExceeded(entry.column, entry.totalCount)"
            [class.bg-danger-subtle]="isWipExceeded(entry.column, entry.totalCount)"
            [class.border-danger]="isWipExceeded(entry.column, entry.totalCount)"
            style="min-width: 280px; width: 280px; flex-shrink: 0;"
          >
            <div class="d-flex align-items-center justify-content-between px-2 py-1 mb-2">
              <span class="fw-bold small text-uppercase text-secondary">{{ entry.column.name }}</span>

              <div class="d-flex align-items-center gap-1">
                @if (isWipExceeded(entry.column, entry.totalCount)) {
                  <i
                    class="bi bi-exclamation-triangle-fill text-danger small"
                    title="WIP limit exceeded"
                  ></i>
                }
                <span
                  class="badge rounded-pill"
                  [class]="wipBadgeClass(entry.column, entry.totalCount)"
                >
                  @if (hasActiveFilters()) {
                    {{ entry.visibleTasks.length }}/{{ entry.totalCount }}
                  } @else if (entry.column.wip_limit) {
                    {{ entry.totalCount }}/{{ entry.column.wip_limit }}
                  } @else {
                    {{ entry.totalCount }}
                  }
                </span>
              </div>
            </div>

            <div
              cdkDropList
              [cdkDropListData]="entry.column.tasks || []"
              (cdkDropListDropped)="onDrop($event, entry.column)"
              class="flex-grow-1 d-flex flex-column gap-2 p-1 rounded"
              style="min-height: 120px;"
            >
              @for (task of entry.visibleTasks; track task.id) {
                <div
                  cdkDrag
                  [cdkDragDisabled]="!canDragTask(task) || hasActiveFilters()"
                  (click)="selectedTask.set(task)"
                  class="card cursor-pointer task-card border-start border-3"
                  [class]="priorityBorder(task.priority)"
                >
                  <div class="card-body p-2 px-3">
                    <div class="d-flex align-items-center justify-content-between mb-1">
                      <span class="small fw-semibold text-muted">{{ task.key }}</span>
                      <div class="d-flex align-items-center gap-1">
                        @if (!canDragTask(task)) {
                          <i class="bi bi-lock-fill text-muted small" title="Assigned to another member"></i>
                        }
                        <span class="badge" style="font-size: 0.65rem;" [class]="priorityBadge(task.priority)">
                          {{ task.priority | uppercase }}
                        </span>
                      </div>
                    </div>

                    <div class="fw-medium small mb-2">{{ task.title }}</div>

                    <div class="d-flex align-items-center justify-content-between small text-muted">
                      <span>
                        @if (task.subtasks.length > 0) {
                          <i class="bi bi-check2-square me-1"></i>{{ completedSubtasks(task) }}/{{ task.subtasks.length }}
                        }
                      </span>

                      <div class="d-flex align-items-center gap-2">
                        @if (task.due_date) {
                          <span><i class="bi bi-calendar-event me-1"></i>{{ task.due_date | date: 'MMM d' }}</span>
                        }
                        @if (task.assignee) {
                          <span
                            class="badge rounded-pill text-bg-dark"
                            [title]="task.assignee.name"
                          >
                            {{ initials(task.assignee.name) }}
                          </span>
                        }
                      </div>
                    </div>
                  </div>
                </div>
              } @empty {
                <div class="text-center text-muted small py-4 border border-dashed rounded">
                  {{ hasActiveFilters() ? 'No matching tasks' : 'Drop tasks here' }}
                </div>
              }
            </div>
          </div>
        }
      </div>
    }

    <!-- Create Task Modal -->
    @if (showTaskModal()) {
      <div class="modal d-block" tabindex="-1" style="background: rgba(9, 30, 66, 0.55);">
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title fw-bold">Create Task</h5>
              <button type="button" class="btn-close" (click)="showTaskModal.set(false)"></button>
            </div>
            <form [formGroup]="taskForm" (ngSubmit)="createTask()">
              <div class="modal-body">
                <div class="mb-3">
                  <label class="form-label small fw-semibold">Title *</label>
                  <input
                    type="text"
                    class="form-control"
                    formControlName="title"
                    placeholder="e.g. Implement Kanban board filter"
                  />
                </div>

                <div class="mb-3">
                  <label class="form-label small fw-semibold">Description</label>
                  <textarea class="form-control" rows="3" formControlName="description"></textarea>
                </div>

                <div class="row g-2 mb-3">
                  <div class="col-6">
                    <label class="form-label small fw-semibold">Column</label>
                    <select class="form-select" formControlName="workflow_column_id">
                      @for (col of columns(); track col.id) {
                        <option [ngValue]="col.id">{{ col.name }}</option>
                      }
                    </select>
                  </div>
                  <div class="col-6">
                    <label class="form-label small fw-semibold">Priority</label>
                    <select class="form-select" formControlName="priority">
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>
                </div>

                <div class="row g-2">
                  <div class="col-6">
                    <label class="form-label small fw-semibold">Assignee</label>
                    <select class="form-select" formControlName="assignee_id">
                      <option [ngValue]="null">Unassigned</option>
                      @for (m of members(); track m.id) {
                        <option [ngValue]="m.id">{{ m.name }}</option>
                      }
                    </select>
                  </div>
                  <div class="col-6">
                    <label class="form-label small fw-semibold">Due Date</label>
                    <input type="date" class="form-control" formControlName="due_date" />
                  </div>
                </div>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-light" (click)="showTaskModal.set(false)">Cancel</button>
                <button type="submit" class="btn btn-primary" [disabled]="savingTask()">
                  @if (savingTask()) {
                    <span class="spinner-border spinner-border-sm me-1"></span>Creating...
                  } @else {
                    Create Task
                  }
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    }

    <!-- Manage Project Members Modal -->
    @if (showMembersModal()) {
      <div class="modal d-block" tabindex="-1" style="background: rgba(9, 30, 66, 0.55);">
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title fw-bold">Project Members</h5>
              <button type="button" class="btn-close" (click)="showMembersModal.set(false)"></button>
            </div>
            <div class="modal-body">
              @if (availableUsers().length > 0) {
                <div class="input-group mb-3">
                  <select class="form-select" #userSelect>
                    @for (u of availableUsers(); track u.id) {
                      <option [value]="u.id">{{ u.name }} ({{ u.role }})</option>
                    }
                  </select>
                  <button
                    type="button"
                    class="btn btn-primary"
                    (click)="addProjectMember(+userSelect.value)"
                  >
                    Add Member
                  </button>
                </div>
              }

              <div class="list-group">
                @for (m of members(); track m.id) {
                  <div class="list-group-item d-flex align-items-center justify-content-between">
                    <div>
                      <div class="fw-semibold small">{{ m.name }}</div>
                      <div class="text-muted" style="font-size: 0.75rem;">{{ m.email }} · {{ m.role }}</div>
                    </div>
                    <button
                      type="button"
                      class="btn btn-outline-danger btn-sm"
                      (click)="removeProjectMember(m.id)"
                    >
                      Remove
                    </button>
                  </div>
                }
              </div>
            </div>
          </div>
        </div>
      </div>
    }

    <!-- Task Detail Modal -->
    @if (selectedTask(); as activeTask) {
      <app-task-detail-modal
        [taskId]="activeTask.id"
        [taskKey]="activeTask.key"
        [columns]="columns()"
        [members]="members()"
        (closed)="selectedTask.set(null)"
        (taskChanged)="loadBoard()"
      />
    }
  `,
  styles: [`
    .task-card {
      transition: transform 0.12s ease, box-shadow 0.12s ease;
    }
    .task-card:hover {
      box-shadow: 0 4px 10px rgba(9, 30, 66, 0.12);
    }
    .cdk-drag-preview {
      box-shadow: 0 8px 20px rgba(9, 30, 66, 0.22);
      border-radius: 6px;
    }
    .cdk-drag-placeholder {
      opacity: 0.35;
    }
    .cdk-drag-animating {
      transition: transform 200ms cubic-bezier(0, 0, 0.2, 1);
    }
  `]
})
export class ProjectBoardComponent implements OnInit {
  private readonly projectService = inject(ProjectService);
  private readonly taskService = inject(TaskService);
  readonly authService = inject(AuthService);
  private readonly fb = inject(FormBuilder);

  readonly id = input.required<string>();

  readonly loading = signal(true);
  readonly boardError = signal(null as string | null);
  readonly project = signal(null as Project | null);
  readonly columns = signal([] as WorkflowColumn[]);
  readonly members = signal([] as User[]);
  readonly allUsers = signal([] as User[]);

  readonly searchQuery = signal('' as string);
  readonly assigneeFilter = signal('all' as string);
  readonly priorityFilter = signal('all' as string);

  readonly showTaskModal = signal(false);
  readonly savingTask = signal(false);
  readonly showMembersModal = signal(false);
  readonly selectedTask = signal(null as Task | null);

  readonly hasActiveFilters = computed(
    () =>
      this.searchQuery().trim().length > 0 ||
      this.assigneeFilter() !== 'all' ||
      this.priorityFilter() !== 'all'
  );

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
    this.loadBoard();
    this.loadProjectDetails();
  }

  clearFilters(): void {
    this.searchQuery.set('');
    this.assigneeFilter.set('all');
    this.priorityFilter.set('all');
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
      error: () => this.loading.set(false)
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
    if (this.hasActiveFilters()) return;
    if (event.previousContainer === event.container && event.previousIndex === event.currentIndex) {
      return;
    }

    const movedTask = event.previousContainer.data[event.previousIndex];
    if (!movedTask) return;

    if (event.previousContainer === event.container) {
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

    // Trigger Signal recomputation for WIP counts and filtered views
    this.columns.update((cols) => [...cols]);

    this.taskService.moveTask(movedTask.id, targetColumn.id, event.currentIndex).subscribe({
      error: (err: HttpErrorResponse) => {
        const body = err.error as ApiErrorBody | undefined;
        this.boardError.set(body?.error?.message || 'Could not move task.');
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
    this.showTaskModal.set(true);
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
        next: () => {
          this.savingTask.set(false);
          this.showTaskModal.set(false);
          this.loadBoard();
        },
        error: () => this.savingTask.set(false)
      });
  }

  openMembersModal(): void {
    this.showMembersModal.set(true);
    if (this.allUsers().length === 0) {
      this.projectService.listUsers().subscribe({
        next: (users) => this.allUsers.set(users)
      });
    }
  }

  addProjectMember(userId: number): void {
    const proj = this.project();
    if (!proj || !userId) return;

    this.projectService.addMember(proj.id, userId).subscribe({
      next: (updated) => this.members.set(updated.members ?? [])
    });
  }

  removeProjectMember(userId: number): void {
    const proj = this.project();
    if (!proj) return;

    this.projectService.removeMember(proj.id, userId).subscribe({
      next: (updated) => this.members.set(updated.members ?? [])
    });
  }

  completedSubtasks(task: Task): number {
    return task.subtasks.filter((s) => s.completed).length;
  }

  initials(name: string): string {
    return name
      .split(' ')
      .map((p) => p[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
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

  priorityBorder(priority: TaskPriority): string {
    switch (priority) {
      case 'urgent':
        return 'border-danger';
      case 'high':
        return 'border-warning';
      case 'medium':
        return 'border-info';
      default:
        return 'border-secondary';
    }
  }
}
