import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ConfirmDialogComponent } from './confirm-dialog.component';
import { ConfirmDialogService } from '../../../core/services/confirm-dialog.service';

describe('ConfirmDialogComponent', () => {
  it('renders dialog title and message when triggered', () => {
    TestBed.configureTestingModule({
      imports: [ConfirmDialogComponent]
    });
    const service = TestBed.inject(ConfirmDialogService);
    const fixture = TestBed.createComponent(ConfirmDialogComponent);

    void service.confirm({
      title: 'Delete Task OAPI-29',
      message: 'Permanently delete this task?',
      confirmLabel: 'Delete Task',
      variant: 'danger'
    });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Delete Task OAPI-29');
    expect(el.textContent).toContain('Permanently delete this task?');
  });
});