import { TestBed } from '@angular/core/testing';
import { describe, expect, it, beforeEach } from 'vitest';
import { ConfirmDialogService } from './confirm-dialog.service';

describe('ConfirmDialogService', () => {
  let service: ConfirmDialogService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ConfirmDialogService);
  });

  it('resolves true when confirm dialog is accepted', async () => {
    const promise = service.confirm({
      title: 'Delete Task',
      message: 'Confirm deletion?',
      variant: 'danger'
    });
    expect(service.state()?.title).toBe('Delete Task');
    service.resolve(true);
    await expect(promise).resolves.toBe(true);
    expect(service.state()).toBeNull();
  });

  it('resolves false when confirm dialog is cancelled', async () => {
    const promise = service.confirm({
      title: 'Delete Task',
      message: 'Confirm deletion?'
    });
    service.resolve(false);
    await expect(promise).resolves.toBe(false);
  });
});