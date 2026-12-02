import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  Project,
  Subtask,
  Task,
  TaskComment,
  TaskPriority,
  TimeLog,
  WorkflowColumn
} from '../models/api.models';

export interface BoardResponse {
  project: Project;
  columns: WorkflowColumn[];
}

export interface TaskPayload {
  title: string;
  description?: string | null;
  priority: TaskPriority;
  due_date?: string | null;
  assignee_id?: number | null;
  workflow_column_id?: number;
}

@Injectable({ providedIn: 'root' })
export class TaskService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  getBoard(projectId: number): Observable<BoardResponse> {
    return this.http.get<BoardResponse>(`${this.apiUrl}/projects/${projectId}/board`);
  }

  getTask(idOrKey: number | string): Observable<Task> {
    return this.http
      .get<{ task: Task }>(`${this.apiUrl}/tasks/${idOrKey}`)
      .pipe(map((res) => res.task));
  }

  createTask(projectId: number, payload: TaskPayload): Observable<Task> {
    return this.http
      .post<{ task: Task }>(`${this.apiUrl}/projects/${projectId}/tasks`, { task: payload })
      .pipe(map((res) => res.task));
  }

  updateTask(taskId: number, payload: Partial<TaskPayload>): Observable<Task> {
    return this.http
      .patch<{ task: Task }>(`${this.apiUrl}/tasks/${taskId}`, { task: payload })
      .pipe(map((res) => res.task));
  }

  deleteTask(taskId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/tasks/${taskId}`);
  }

  moveTask(taskId: number, workflowColumnId: number, position: number): Observable<Task> {
    return this.http
      .patch<{ task: Task }>(`${this.apiUrl}/tasks/${taskId}/move`, {
        workflow_column_id: workflowColumnId,
        position
      })
      .pipe(map((res) => res.task));
  }

  addSubtask(taskId: number, title: string): Observable<Subtask> {
    return this.http
      .post<{ subtask: Subtask }>(`${this.apiUrl}/tasks/${taskId}/subtasks`, { subtask: { title } })
      .pipe(map((res) => res.subtask));
  }

  toggleSubtask(subtaskId: number, completed: boolean): Observable<Subtask> {
    return this.http
      .patch<{ subtask: Subtask }>(`${this.apiUrl}/subtasks/${subtaskId}`, { subtask: { completed } })
      .pipe(map((res) => res.subtask));
  }

  deleteSubtask(subtaskId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/subtasks/${subtaskId}`);
  }

  addComment(taskId: number, body: string): Observable<TaskComment> {
    return this.http
      .post<{ comment: TaskComment }>(`${this.apiUrl}/tasks/${taskId}/comments`, { comment: { body } })
      .pipe(map((res) => res.comment));
  }

  logTime(taskId: number, payload: { hours: number; logged_on: string; note?: string }): Observable<TimeLog> {
    return this.http
      .post<{ time_log: TimeLog }>(`${this.apiUrl}/tasks/${taskId}/time_logs`, { time_log: payload })
      .pipe(map((res) => res.time_log));
  }
}
