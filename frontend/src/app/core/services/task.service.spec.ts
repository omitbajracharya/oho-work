import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { TaskService } from './task.service';
import { environment } from '../../../environments/environment';

describe('TaskService', () => {
  let service: TaskService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(TaskService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('fetches Kanban board columns for a project', () => {
    service.getBoard(2).subscribe((board) => {
      expect(board.project.id).toBe(2);
      expect(board.columns.length).toBe(1);
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/projects/2/board`);
    expect(req.request.method).toBe('GET');
    req.flush({
      project: { id: 2, key: 'OAPI', name: 'OHO Core API' },
      columns: [{ id: 10, name: 'To Do', position: 0, tasks: [] }]
    });
  });

  it('moves a task via PATCH /tasks/:id/move', () => {
    service.moveTask(54, 12, 1).subscribe((task) => {
      expect(task.workflow_column_id).toBe(12);
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/tasks/54/move`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ workflow_column_id: 12, position: 1 });
    req.flush({ task: { id: 54, workflow_column_id: 12, position: 1 } });
  });
});