import { Injectable, signal } from '@angular/core';

export type ToastVariant = 'success' | 'danger' | 'info' | 'warning';

export interface ToastItem {
  id: number;
  variant: ToastVariant;
  message: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;
  readonly toasts = signal([] as ToastItem[]);

  success(message: string, durationMs = 3500): void {
    this.push('success', message, durationMs);
  }

  error(message: string, durationMs = 4500): void {
    this.push('danger', message, durationMs);
  }

  info(message: string, durationMs = 3500): void {
    this.push('info', message, durationMs);
  }

  dismiss(id: number): void {
    this.toasts.update((list) => list.filter((item) => item.id !== id));
  }

  private push(variant: ToastVariant, message: string, durationMs: number): void {
    const id = this.nextId++;
    this.toasts.update((list) => [...list, { id, variant, message }]);
    setTimeout(() => this.dismiss(id), durationMs);
  }
}
