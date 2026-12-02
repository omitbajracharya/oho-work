import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ProjectService } from '../../core/services/project.service';
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';
import { ApiErrorBody, Project } from '../../core/models/api.models';

@Component({
  selector: 'app-projects',
  standalone: true,
  imports: [RouterLink, ReactiveFormsModule, DatePipe, HasPermissionDirective],
  template: `
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
      <div>
        <h4 class="fw-bold mb-1">Projects</h4>
        <p class="text-muted small mb-0">Select a project to open its Kanban board and manage tasks.</p>
      </div>

      <div class="d-flex align-items-center gap-2">
        <div class="form-check form-switch me-2">
          <input
            id="showArchivedSwitch"
            class="form-check-input cursor-pointer"
            type="checkbox"
            [checked]="showArchived()"
            (change)="showArchived.set($any($event.target).checked)"
          />
          <label class="form-check-label small text-muted cursor-pointer" for="showArchivedSwitch">
            Show Archived
          </label>
        </div>

        <button
          *appHasPermission="'projects.create'"
          type="button"
          class="btn btn-primary btn-sm"
          (click)="openCreateModal()"
        >
          <i class="bi bi-plus-lg me-1"></i>New Project
        </button>
      </div>
    </div>

    @if (loading()) {
      <div class="text-center py-5">
        <div class="spinner-border text-primary"></div>
      </div>
    } @else {
      <div class="row g-3">
        @for (project of visibleProjects(); track project.id) {
          <div class="col-md-6 col-xl-4">
            <div class="card h-100" [class.opacity-75]="project.archived">
              <div class="card-body d-flex flex-column">
                <div class="d-flex align-items-center justify-content-between mb-2">
                  <span class="badge text-bg-primary">{{ project.key }}</span>
                  @if (project.archived) {
                    <span class="badge text-bg-secondary">Archived</span>
                  } @else {
                    <span class="small text-muted">{{ project.tasks_sequence }} tasks</span>
                  }
                </div>

                <h5 class="card-title fw-bold mb-1">{{ project.name }}</h5>
                <p class="card-text text-muted small flex-grow-1">
                  {{ project.description || 'No description provided.' }}
                </p>

                <div class="d-flex align-items-center justify-content-between pt-3 border-top mt-2">
                  <span class="small text-muted">
                    Created {{ project.created_at | date: 'mediumDate' }}
                  </span>

                  <div class="d-flex gap-2">
                    @if (!project.archived) {
                      <button
                        *appHasPermission="'projects.archive'"
                        type="button"
                        class="btn btn-outline-secondary btn-sm"
                        title="Archive Project"
                        (click)="archiveProject(project)"
                      >
                        <i class="bi bi-archive"></i>
                      </button>
                    }
                    <a [routerLink]="['/projects', project.id]" class="btn btn-primary btn-sm">
                      Open Board <i class="bi bi-arrow-right ms-1"></i>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        } @empty {
          <div class="col-12">
            <div class="card p-5 text-center text-muted">
              <i class="bi bi-folder2 fs-1 mb-2"></i>
              <p class="mb-0">No projects found.</p>
            </div>
          </div>
        }
      </div>
    }

    <!-- Create Project Modal -->
    @if (showModal()) {
      <div class="modal d-block" tabindex="-1" style="background: rgba(9, 30, 66, 0.55);">
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title fw-bold">Create New Project</h5>
              <button type="button" class="btn-close" (click)="showModal.set(false)"></button>
            </div>
            <form [formGroup]="form" (ngSubmit)="createProject()">
              <div class="modal-body">
                @if (formError()) {
                  <div class="alert alert-danger py-2 small">{{ formError() }}</div>
                }

                <div class="mb-3">
                  <label class="form-label small fw-semibold">Project Name *</label>
                  <input
                    type="text"
                    class="form-control"
                    formControlName="name"
                    placeholder="e.g. Mobile App Redesign"
                  />
                </div>

                <div class="mb-3">
                  <label class="form-label small fw-semibold">Project Key * (2–10 uppercase letters/numbers)</label>
                  <input
                    type="text"
                    class="form-control text-uppercase"
                    formControlName="key"
                    maxlength="10"
                    placeholder="e.g. MWEB"
                  />
                  <div class="form-text">Used as task prefix (e.g. MWEB-1, MWEB-2).</div>
                </div>

                <div class="mb-0">
                  <label class="form-label small fw-semibold">Description</label>
                  <textarea
                    class="form-control"
                    rows="3"
                    formControlName="description"
                    placeholder="Scope, goals, or deliverables..."
                  ></textarea>
                </div>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-light" (click)="showModal.set(false)">Cancel</button>
                <button type="submit" class="btn btn-primary" [disabled]="saving()">
                  @if (saving()) {
                    <span class="spinner-border spinner-border-sm me-1"></span>Creating...
                  } @else {
                    Create Project
                  }
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    }
  `
})
export class ProjectsComponent implements OnInit {
  private readonly projectService = inject(ProjectService);
  private readonly fb = inject(FormBuilder);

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
    this.projectService.list().subscribe({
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
      }
    });
  }
}
