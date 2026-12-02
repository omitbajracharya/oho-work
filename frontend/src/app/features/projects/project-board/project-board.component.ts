import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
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
import { ProjectService } from '../../../core/services/project.service';
import { TaskService } from '../../../core/services/task.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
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
export class ProjectBoardComponent implements OnInit {
  private readonly projectService = inject(ProjectService);
  private readonly taskService = inject(TaskService);
  readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  readonly id = input.required<string>();

  readonly loading = signal(true);
  readonly project = signal(null as Project | null);
  readonly columns = signal([] as WorkflowColumn[]);
  readonly members = signal([] as User[]);
  readonly allUsers = signal([] as User[]);

  readonly searchQuery = signal('');
  readonly assigneeFilter = signal('all');
  readonly priorityFilter = signal('all');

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

    this.columns.update((cols) => [...cols]);

    this.taskService.moveTask(movedTask.id, targetColumn.id, event.currentIndex).subscribe({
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
        next: (created) => {
          this.savingTask.set(false);
          this.showTaskModal.set(false);
          this.toast.success(`Task ${created.key} created.`);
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
