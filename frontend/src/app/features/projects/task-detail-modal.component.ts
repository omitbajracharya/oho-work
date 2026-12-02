import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { TaskService } from '../../core/services/task.service';
import { AuthService } from '../../core/services/auth.service';
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';
import { Subtask, Task, TaskPriority, User, WorkflowColumn } from '../../core/models/api.models';

@Component({
  selector: 'app-task-detail-modal',
  standalone: true,
  imports: [ReactiveFormsModule, DatePipe, HasPermissionDirective],
  template: `
    <div class="modal d-block" tabindex="-1" style="background: rgba(9, 30, 66, 0.6);">
      <div class="modal-dialog modal-xl modal-dialog-scrollable">
        <div class="modal-content">
          <div class="modal-header">
            <div class="d-flex align-items-center gap-2">
              <span class="badge text-bg-primary">{{ taskKey() }}</span>
              @if (task(); as t) {
                <span class="text-muted small">Created by {{ t.creator.name }}</span>
              }
            </div>
            <div class="d-flex align-items-center gap-2">
              <button
                *appHasPermission="'tasks.delete'"
                type="button"
                class="btn btn-outline-danger btn-sm"
                (click)="deleteCurrentTask()"
              >
                <i class="bi bi-trash me-1"></i>Delete
              </button>
              <button type="button" class="btn-close" (click)="closed.emit()"></button>
            </div>
          </div>

          <div class="modal-body">
            @if (loading()) {
              <div class="text-center py-5">
                <div class="spinner-border text-primary"></div>
              </div>
            } @else if (task(); as t) {
              <div class="row g-4">
                <!-- Left Column: Details, Subtasks & Comments -->
                <div class="col-lg-8">
                  <form [formGroup]="editForm" (ngSubmit)="saveTaskDetails()">
                    <div class="mb-3">
                      <label class="form-label small fw-semibold text-muted">Title</label>
                      <input
                        type="text"
                        class="form-control fw-semibold"
                        formControlName="title"
                        [readonly]="!canEditTask()"
                      />
                    </div>

                    <div class="mb-3">
                      <label class="form-label small fw-semibold text-muted">Description</label>
                      <textarea
                        class="form-control"
                        rows="3"
                        formControlName="description"
                        placeholder="Add acceptance criteria or technical notes..."
                        [readonly]="!canEditTask()"
                      ></textarea>
                    </div>

                    @if (canEditTask()) {
                      <div class="d-flex justify-content-end mb-4">
                        <button type="submit" class="btn btn-primary btn-sm" [disabled]="savingDetails()">
                          @if (savingDetails()) {
                            <span class="spinner-border spinner-border-sm me-1"></span>Saving...
                          } @else {
                            Save Changes
                          }
                        </button>
                      </div>
                    }
                  </form>

                  <!-- Subtasks Section -->
                  <div class="mb-4">
                    <h6 class="fw-bold mb-2">
                      <i class="bi bi-check2-square me-1"></i>Subtasks ({{ t.subtasks.length }})
                    </h6>

                    <div class="list-group mb-2">
                      @for (sub of t.subtasks; track sub.id) {
                        <div class="list-group-item d-flex align-items-center justify-content-between py-2">
                          <div class="form-check mb-0">
                            <input
                              type="checkbox"
                              class="form-check-input cursor-pointer"
                              [checked]="sub.completed"
                              [disabled]="!authService.hasPermission('tasks.subtasks')"
                              (change)="toggleSubtask(sub, $any($event.target).checked)"
                            />
                            <label
                              class="form-check-label ms-1"
                              [class.text-decoration-line-through]="sub.completed"
                              [class.text-muted]="sub.completed"
                            >
                              {{ sub.title }}
                            </label>
                          </div>

                          <button
                            *appHasPermission="'tasks.subtasks'"
                            type="button"
                            class="btn btn-link text-danger btn-sm p-0"
                            (click)="removeSubtask(sub.id)"
                          >
                            <i class="bi bi-x-lg"></i>
                          </button>
                        </div>
                      } @empty {
                        <div class="text-muted small fst-italic">No subtasks yet.</div>
                      }
                    </div>

                    <form
                      *appHasPermission="'tasks.subtasks'"
                      [formGroup]="subtaskForm"
                      (ngSubmit)="createSubtask()"
                      class="d-flex gap-2"
                    >
                      <input
                        type="text"
                        class="form-control form-control-sm"
                        formControlName="title"
                        placeholder="Add a subtask..."
                      />
                      <button type="submit" class="btn btn-outline-primary btn-sm text-nowrap">
                        Add Subtask
                      </button>
                    </form>
                  </div>

                  <!-- Comments Section -->
                  <div>
                    <h6 class="fw-bold mb-2">
                      <i class="bi bi-chat-left-text me-1"></i>Comments ({{ t.comments?.length || 0 }})
                    </h6>

                    <form
                      *appHasPermission="'tasks.comment'"
                      [formGroup]="commentForm"
                      (ngSubmit)="postComment()"
                      class="mb-3"
                    >
                      <div class="input-group">
                        <input
                          type="text"
                          class="form-control form-control-sm"
                          formControlName="body"
                          placeholder="Write a comment..."
                        />
                        <button type="submit" class="btn btn-primary btn-sm">Comment</button>
                      </div>
                    </form>

                    <div class="d-flex flex-column gap-2">
                      @for (c of t.comments || []; track c.id) {
                        <div class="bg-light rounded p-2 px-3 border">
                          <div class="d-flex justify-content-between small mb-1">
                            <span class="fw-semibold">{{ c.user.name }}</span>
                            <span class="text-muted">{{ c.created_at | date: 'short' }}</span>
                          </div>
                          <div class="small">{{ c.body }}</div>
                        </div>
                      } @empty {
                        <div class="text-muted small fst-italic">No comments yet.</div>
                      }
                    </div>
                  </div>
                </div>

                <!-- Right Column: Metadata & Time Logging -->
                <div class="col-lg-4">
                  <div class="card bg-light mb-3" [formGroup]="editForm">
                    <div class="card-body">
                      <h6 class="fw-bold small text-uppercase text-muted mb-3">Task Properties</h6>

                      <div class="mb-3">
                        <label class="form-label small fw-semibold">Status Column</label>
                        <select
                          class="form-select form-select-sm"
                          formControlName="workflow_column_id"
                          (change)="saveTaskDetails()"
                        >
                          @for (col of columns(); track col.id) {
                            <option [ngValue]="col.id">{{ col.name }}</option>
                          }
                        </select>
                      </div>

                      <div class="mb-3">
                        <label class="form-label small fw-semibold">Assignee</label>
                        <select
                          class="form-select form-select-sm"
                          formControlName="assignee_id"
                          (change)="saveTaskDetails()"
                        >
                          <option [ngValue]="null">Unassigned</option>
                          @for (m of members(); track m.id) {
                            <option [ngValue]="m.id">{{ m.name }}</option>
                          }
                        </select>
                      </div>

                      <div class="mb-3">
                        <label class="form-label small fw-semibold">Priority</label>
                        <select
                          class="form-select form-select-sm"
                          formControlName="priority"
                          (change)="saveTaskDetails()"
                        >
                          <option value="low">Low</option>
                          <option value="medium">Medium</option>
                          <option value="high">High</option>
                          <option value="urgent">Urgent</option>
                        </select>
                      </div>

                      <div class="mb-0">
                        <label class="form-label small fw-semibold">Due Date</label>
                        <input
                          type="date"
                          class="form-control form-control-sm"
                          formControlName="due_date"
                          (change)="saveTaskDetails()"
                        />
                      </div>
                    </div>
                  </div>

                  <!-- Time Logs Card -->
                  <div class="card">
                    <div class="card-body">
                      <h6 class="fw-bold small text-uppercase text-muted mb-2">
                        <i class="bi bi-stopwatch me-1"></i>Time Logs ({{ totalLoggedHours(t) }}h)
                      </h6>

                      <form
                        *appHasPermission="'tasks.log_time'"
                        [formGroup]="timeForm"
                        (ngSubmit)="submitTimeLog()"
                        class="border-bottom pb-3 mb-3"
                      >
                        <div class="row g-2 mb-2">
                          <div class="col-5">
                            <input
                              type="number"
                              step="0.25"
                              min="0.25"
                              max="24"
                              class="form-control form-control-sm"
                              formControlName="hours"
                              placeholder="Hours"
                            />
                          </div>
                          <div class="col-7">
                            <input
                              type="date"
                              class="form-control form-control-sm"
                              formControlName="logged_on"
                            />
                          </div>
                        </div>
                        <div class="input-group input-group-sm">
                          <input
                            type="text"
                            class="form-control"
                            formControlName="note"
                            placeholder="Work note..."
                          />
                          <button type="submit" class="btn btn-success">Log</button>
                        </div>
                      </form>

                      <div class="d-flex flex-column gap-2" style="max-height: 200px; overflow-y: auto;">
                        @for (log of t.time_logs || []; track log.id) {
                          <div class="small border-bottom pb-1">
                            <div class="d-flex justify-content-between fw-semibold">
                              <span>{{ log.user?.name || 'Member' }}</span>
                              <span class="text-success">{{ log.hours }}h ({{ log.logged_on }})</span>
                            </div>
                            @if (log.note) {
                              <div class="text-muted">{{ log.note }}</div>
                            }
                          </div>
                        } @empty {
                          <div class="text-muted small fst-italic">No time logged yet.</div>
                        }
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            }
          </div>
        </div>
      </div>
    </div>
  `
})
export class TaskDetailModalComponent implements OnInit {
  private readonly taskService = inject(TaskService);
  readonly authService = inject(AuthService);
  private readonly fb = inject(FormBuilder);

  readonly taskId = input.required<number>();
  readonly taskKey = input.required<string>();
  readonly columns = input.required<WorkflowColumn[]>();
  readonly members = input.required<User[]>();

  readonly closed = output<void>();
  readonly taskChanged = output<void>();

  readonly loading = signal(true);
  readonly savingDetails = signal(false);
  readonly task = signal(null as Task | null);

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
          this.taskChanged.emit();
        },
        error: () => this.savingDetails.set(false)
      });
  }

  deleteCurrentTask(): void {
    const t = this.task();
    if (!t || !confirm(`Delete task ${t.key}?`)) return;

    this.taskService.deleteTask(t.id).subscribe({
      next: () => {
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
        }
      });
  }

  totalLoggedHours(t: Task): number {
    return (t.time_logs ?? []).reduce((sum, item) => sum + Number(item.hours), 0);
  }
}
