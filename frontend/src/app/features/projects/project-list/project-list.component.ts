import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ProjectService } from '../../../core/services/project.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmDialogService } from '../../../core/services/confirm-dialog.service';
import { HasPermissionDirective } from '../../../shared/directives/has-permission.directive';
import { ApiErrorBody, Project } from '../../../core/models/api.models';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-project-list',
  standalone: true,
  imports: [RouterLink, ReactiveFormsModule, DatePipe, HasPermissionDirective],
  templateUrl: './project-list.component.html',
  styleUrl: './project-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProjectListComponent implements OnInit {
  private readonly projectService = inject(ProjectService);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly fb = inject(FormBuilder);
  public readonly authService = inject(AuthService);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly showArchived = signal(false);
  readonly showModal = signal(false);
  readonly formError = signal(null as string | null);
  readonly projects = signal([] as Project[]);

  readonly visibleProjects = computed(() =>
    this.showArchived() ? this.projects() : this.projects().filter((p) => !p.archived)
  );

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    key: ['', [Validators.required, Validators.pattern(/^[A-Za-z][A-Za-z0-9]{1,9}$/)]],
    description: ['']
  });

  ngOnInit(): void {
    this.loadProjects();
  }

  loadProjects(): void {
    this.loading.set(true);
    this.projectService.list(true).subscribe({
      next: (list) => {
        this.projects.set(list);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  openCreateModal(): void {
    this.form.reset({ name: '', key: '', description: '' });
    this.formError.set(null);
    this.showModal.set(true);
  }

  createProject(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    this.formError.set(null);

    const raw = this.form.getRawValue();
    this.projectService
      .create({
        name: raw.name.trim(),
        key: raw.key.trim().toUpperCase(),
        description: raw.description.trim()
      })
      .subscribe({
        next: (created) => {
          this.projects.update((list) => [created, ...list]);
          this.saving.set(false);
          this.showModal.set(false);
          this.toast.success(`Project ${created.key} created.`);
        },
        error: (err: HttpErrorResponse) => {
          this.saving.set(false);
          const body = err.error as ApiErrorBody | undefined;
          this.formError.set(body?.error?.details?.join(', ') || body?.error?.message || 'Failed to create project.');
        }
      });
  }

  archiveProject(project: Project): void {
    this.projectService.archive(project.id).subscribe({
      next: (updated) => {
        this.projects.update((list) => list.map((p) => (p.id === updated.id ? updated : p)));
        this.toast.info(`Project ${updated.key} ${updated.archived ? 'archived' : 'restored'}.`);
      }
    });
  }

  async deleteProject(project: Project): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: `Delete Project ${project.key}`,
      message: `Permanently delete "${project.name}" along with all its tasks, columns, and members? This action cannot be undone.`,
      confirmLabel: 'Delete Project',
      variant: 'danger'
    });
    if (!ok) return;

    this.projectService.delete(project.id).subscribe({
      next: (res) => {
        this.projects.update((list) => list.filter((p) => p.id !== project.id));
        this.toast.info(res.message || `Project ${project.key} deleted.`);
      },
      error: (err: HttpErrorResponse) => {
        const body = err.error as ApiErrorBody | undefined;
        this.toast.error(body?.error?.message || 'Could not delete project.');
      }
    });
  }
}