import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { TaskService } from '../../../core/services/task.service';
import { ProjectService } from '../../../core/services/project.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmDialogService } from '../../../core/services/confirm-dialog.service';
import { HasPermissionDirective } from '../../../shared/directives/has-permission.directive';
import { InitialsPipe } from '../../../shared/pipes/initials.pipe';
import { Subtask, Task, TaskPriority, User, WorkflowColumn } from '../../../core/models/api.models';

@Component({
  selector: 'app-task-detail-modal',
  standalone: true,
  imports: [ReactiveFormsModule, DatePipe, HasPermissionDirective, InitialsPipe],
  templateUrl: './task-detail-modal.component.html',
  styleUrl: './task-detail-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TaskDetailModalComponent implements OnInit {
  private readonly taskService = inject(TaskService);
  private readonly projectService = inject(ProjectService);
  readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly fb = inject(FormBuilder);

  readonly taskId = input.required<number>();
  readonly taskKey = input.required<string>();
  readonly columns = input.required<WorkflowColumn[]>();
  readonly members = input.required<User[]>();
  readonly allUsers = input<User[]>([]);

  readonly closed = output<void>();
  readonly taskChanged = output<void>();

  readonly loading = signal(true);
  readonly savingDetails = signal(false);
  readonly addingMemberInline = signal(false);
  readonly task = signal(null as Task | null);

  readonly completedSubtaskCount = computed(() => {
    const t = this.task();
    return t ? t.subtasks.filter((s) => s.completed).length : 0;
  });

  readonly availableUsers = computed(() => {
    const memberIds = new Set(this.members().map((m) => m.id));
    return this.allUsers().filter((u) => !memberIds.has(u.id));
  });

  readonly editForm = this.fb.group({
    title: ['', [Validators.required]],
    description: [''],
    workflow_column_id: [0],
    assignee_id: [null as number | null],
    priority: ['medium' as TaskPriority],
    due_date: ['']
  });

  readonly subtaskForm = this.fb.nonNullable.group({
    title: ['', [Validators.required]]
  });

  readonly commentForm = this.fb.nonNullable.group({
    body: ['', [Validators.required]]
  });

  readonly timeForm = this.fb.nonNullable.group({
    hours: [1, [Validators.required, Validators.min(0.25)]],
    logged_on: [new Date().toISOString().slice(0, 10), [Validators.required]],
    note: ['']
  });

  ngOnInit(): void {
    if (!this.canEditTask()) {
      this.editForm.disable();
    }
    this.loadTask();
  }

  canEditTask(): boolean {
    return this.authService.hasPermission('tasks.edit_any');
  }

  loadTask(): void {
    this.loading.set(true);
    this.taskService.getTask(this.taskId()).subscribe({
      next: (t) => {
        this.task.set(t);
        this.editForm.patchValue({
          title: t.title,
          description: t.description ?? '',
          workflow_column_id: t.workflow_column_id,
          assignee_id: t.assignee?.id ?? null,
          priority: t.priority,
          due_date: t.due_date ?? ''
        });
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  addAndAssignMember(userId: number): void {
    const t = this.task();
    if (!t || !userId || !this.canEditTask()) return;

    this.addingMemberInline.set(true);
    this.projectService.addMember(t.project_id, userId).subscribe({
      next: () => {
        this.editForm.patchValue({ assignee_id: userId });
        this.addingMemberInline.set(false);
        this.toast.success('Member added to project.');
        this.taskChanged.emit();
        this.saveTaskDetails();
      },
      error: () => {
        this.addingMemberInline.set(false);
        this.toast.error('Could not add member to project.');
      }
    });
  }

  saveTaskDetails(): void {
    if (!this.canEditTask() || this.editForm.invalid) return;
    const t = this.task();
    if (!t) return;

    this.savingDetails.set(true);
    const val = this.editForm.getRawValue();
    this.taskService
      .updateTask(t.id, {
        title: val.title ?? t.title,
        description: val.description ?? '',
        workflow_column_id: val.workflow_column_id ?? t.workflow_column_id,
        assignee_id: val.assignee_id,
        priority: (val.priority as TaskPriority) ?? t.priority,
        due_date: val.due_date || null
      })
      .subscribe({
        next: (updated) => {
          this.task.set(updated);
          this.savingDetails.set(false);
          this.toast.success(`${updated.key} updated.`);
          this.taskChanged.emit();
        },
        error: () => this.savingDetails.set(false)
      });
  }

  async deleteCurrentTask(): Promise<void> {
    const t = this.task();
    if (!t) return;

    const ok = await this.confirmDialog.confirm({
      title: `Delete Task ${t.key}`,
      message: `Permanently delete "${t.title}" (${t.key})? This action cannot be undone.`,
      confirmLabel: 'Delete Task',
      variant: 'danger'
    });
    if (!ok) return;

    this.taskService.deleteTask(t.id).subscribe({
      next: () => {
        this.toast.info(`Deleted ${t.key}.`);
        this.taskChanged.emit();
        this.closed.emit();
      }
    });
  }

  createSubtask(): void {
    const t = this.task();
    if (!t || this.subtaskForm.invalid) return;

    const title = this.subtaskForm.getRawValue().title.trim();
    if (!title) return;

    this.taskService.addSubtask(t.id, title).subscribe({
      next: (sub) => {
        this.task.update((curr) => (curr ? { ...curr, subtasks: [...curr.subtasks, sub] } : null));
        this.subtaskForm.reset({ title: '' });
        this.taskChanged.emit();
      }
    });
  }

  toggleSubtask(sub: Subtask, completed: boolean): void {
    this.taskService.toggleSubtask(sub.id, completed).subscribe({
      next: (updated) => {
        this.task.update((curr) =>
          curr
            ? { ...curr, subtasks: curr.subtasks.map((s) => (s.id === updated.id ? updated : s)) }
            : null
        );
        this.taskChanged.emit();
      }
    });
  }

  removeSubtask(subtaskId: number): void {
    this.taskService.deleteSubtask(subtaskId).subscribe({
      next: () => {
        this.task.update((curr) =>
          curr ? { ...curr, subtasks: curr.subtasks.filter((s) => s.id !== subtaskId) } : null
        );
        this.taskChanged.emit();
      }
    });
  }

  postComment(): void {
    const t = this.task();
    if (!t || this.commentForm.invalid) return;

    const body = this.commentForm.getRawValue().body.trim();
    if (!body) return;

    this.taskService.addComment(t.id, body).subscribe({
      next: (comment) => {
        this.task.update((curr) =>
          curr ? { ...curr, comments: [...(curr.comments ?? []), comment] } : null
        );
        this.commentForm.reset({ body: '' });
      }
    });
  }

  submitTimeLog(): void {
    const t = this.task();
    if (!t || this.timeForm.invalid) return;

    const val = this.timeForm.getRawValue();
    this.taskService
      .logTime(t.id, {
        hours: Number(val.hours),
        logged_on: val.logged_on,
        note: val.note.trim()
      })
      .subscribe({
        next: (log) => {
          this.task.update((curr) =>
            curr ? { ...curr, time_logs: [...(curr.time_logs ?? []), log] } : null
          );
          this.timeForm.patchValue({ hours: 1, note: '' });
          this.toast.success(`Logged ${log.hours}h on ${t.key}.`);
        }
      });
  }

  totalLoggedHours(t: Task): number {
    return (t.time_logs ?? []).reduce((sum, item) => sum + Number(item.hours), 0);
  }
}