import { Injectable, signal } from '@angular/core';

export type ToastVariant = 'success' | 'danger' | 'info' | 'warning';

export interface ToastItem {
  id: number;
  variant: ToastVariant;
  title: string;
  message: string;
  durationMs: number;
  paused?: boolean;
  leaving?: boolean;
}

interface ToastTimer {
  timeoutId: ReturnType<typeof setTimeout> | null;
  startedAt: number;
  remainingMs: number;
}

const DEFAULT_TITLES: Record<ToastVariant, string> = {
  success: 'Success',
  danger: 'Error',
  warning: 'Warning',
  info: 'Notice'
};

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;
  private readonly maxVisible = 4;
  private readonly timers = new Map<number, ToastTimer>();

  readonly toasts = signal([] as ToastItem[]);

  success(message: string, durationMs = 3500, title?: string): void {
    this.push('success', message, durationMs, title);
  }

  error(message: string, durationMs = 5000, title?: string): void {
    this.push('danger', message, durationMs, title);
  }

  warning(message: string, durationMs = 4200, title?: string): void {
    this.push('warning', message, durationMs, title);
  }

  info(message: string, durationMs = 3500, title?: string): void {
    this.push('info', message, durationMs, title);
  }

  pause(id: number): void {
    const timer = this.timers.get(id);
    if (!timer || !timer.timeoutId) return;

    clearTimeout(timer.timeoutId);
    timer.timeoutId = null;
    timer.remainingMs = Math.max(400, timer.remainingMs - (Date.now() - timer.startedAt));

    this.toasts.update((list) =>
      list.map((item) => (item.id === id ? { ...item, paused: true } : item))
    );
  }

  resume(id: number): void {
    const timer = this.timers.get(id);
    if (!timer || timer.timeoutId) return;

    timer.startedAt = Date.now();
    timer.timeoutId = setTimeout(() => this.dismiss(id), timer.remainingMs);

    this.toasts.update((list) =>
      list.map((item) => (item.id === id ? { ...item, paused: false } : item))
    );
  }

  dismiss(id: number): void {
    const timer = this.timers.get(id);
    if (timer?.timeoutId) {
      clearTimeout(timer.timeoutId);
    }
    this.timers.delete(id);

    const exists = this.toasts().some((item) => item.id === id && !item.leaving);
    if (!exists) return;

    this.toasts.update((list) =>
      list.map((item) => (item.id === id ? { ...item, leaving: true } : item))
    );

    setTimeout(() => {
      this.toasts.update((list) => list.filter((item) => item.id !== id));
    }, 180);
  }

  private push(variant: ToastVariant, message: string, durationMs: number, title?: string): void {
    const id = this.nextId++;
    const toast: ToastItem = {
      id,
      variant,
      title: title || DEFAULT_TITLES[variant],
      message,
      durationMs
    };

    this.toasts.update((list) => {
      const next = [...list, toast];
      if (next.length > this.maxVisible) {
        const dropped = next.shift();
        if (dropped) {
          const oldTimer = this.timers.get(dropped.id);
          if (oldTimer?.timeoutId) clearTimeout(oldTimer.timeoutId);
          this.timers.delete(dropped.id);
        }
      }
      return next;
    });

    const timeoutId = setTimeout(() => this.dismiss(id), durationMs);
    this.timers.set(id, {
      timeoutId,
      startedAt: Date.now(),
      remainingMs: durationMs
    });
  }
}