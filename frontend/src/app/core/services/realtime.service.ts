import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';
import { ToastService } from './toast.service';

export interface RealtimeNotification {
  id: string;
  title: string;
  message: string;
  category: string;
  created_at: string;
  read: boolean;
}

export interface BoardSocketEvent {
  event: string;
  project_id: number;
  task_id?: number | null;
  actor_name?: string | null;
  timestamp: string;
}

@Injectable({ providedIn: 'root' })
export class RealtimeService implements OnDestroy {
  private readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);

  private socket: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private watchedProjectId: number | null = null;
  private manualClose = false;
  private retryAttempt = 0;
  private refreshingToken = false;

  readonly connected = signal(false);
  readonly notifications = signal<RealtimeNotification[]>([]);
  readonly boardEvents$ = new Subject<BoardSocketEvent>();

  readonly unreadCount = computed(
    () => this.notifications().filter((n) => !n.read).length
  );

  connect(): void {
    const token = this.authService.getAccessToken();
    if (!token) return;
    if (this.socket && (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.manualClose = false;
    const wsUrl = this.buildCableUrl(token);

    try {
      this.socket = new WebSocket(wsUrl);
    } catch {
      this.scheduleReconnect();
      return;
    }

    this.socket.onopen = () => {
      this.connected.set(true);
      this.retryAttempt = 0;
      this.sendSubscribe({ channel: 'NotificationsChannel' });
      if (this.watchedProjectId !== null) {
        this.sendSubscribe({ channel: 'ProjectBoardChannel', project_id: this.watchedProjectId });
      }
    };

    this.socket.onmessage = (event) => {
      this.handleMessage(event.data);
    };

    this.socket.onclose = () => {
      const wasConnected = this.connected();
      this.connected.set(false);
      this.socket = null;
      if (!this.manualClose) {
        if (!wasConnected && !this.refreshingToken && this.authService.getRefreshToken()) {
          this.refreshingToken = true;
          this.authService.refreshTokens().subscribe({
            next: () => {
              this.refreshingToken = false;
              this.scheduleReconnect();
            },
            error: () => {
              this.refreshingToken = false;
              this.scheduleReconnect();
            }
          });
        } else {
          this.scheduleReconnect();
        }
      }
    };

    this.socket.onerror = () => {
      this.connected.set(false);
    };
  }

  disconnect(): void {
    this.manualClose = true;
    this.retryAttempt = 0;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.watchedProjectId = null;
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
    this.connected.set(false);
  }

  watchProject(projectId: number): void {
    this.watchedProjectId = projectId;
    this.connect();
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.sendSubscribe({ channel: 'ProjectBoardChannel', project_id: projectId });
    }
  }

  unwatchProject(projectId?: number): void {
    if (projectId !== undefined && this.watchedProjectId !== projectId) return;
    if (this.watchedProjectId !== null && this.socket?.readyState === WebSocket.OPEN) {
      this.sendUnsubscribe({ channel: 'ProjectBoardChannel', project_id: this.watchedProjectId });
    }
    this.watchedProjectId = null;
  }

  markAllRead(): void {
    this.notifications.update((list) => list.map((n) => ({ ...n, read: true })));
  }

  clearNotifications(): void {
    this.notifications.set([]);
  }

  private buildCableUrl(token: string): string {
    const base = environment.apiUrl.replace(/\/api\/v1\/?$/, '');
    const wsBase = base.startsWith('https://')
      ? base.replace(/^https:\/\//, 'wss://')
      : base.replace(/^http:\/\//, 'ws://');
    return `${wsBase}/cable?token=${encodeURIComponent(token)}`;
  }

  private sendSubscribe(identifier: Record<string, unknown>): void {
    this.socket?.send(
      JSON.stringify({
        command: 'subscribe',
        identifier: JSON.stringify(identifier)
      })
    );
  }

  private sendUnsubscribe(identifier: Record<string, unknown>): void {
    this.socket?.send(
      JSON.stringify({
        command: 'unsubscribe',
        identifier: JSON.stringify(identifier)
      })
    );
  }

  private handleMessage(rawData: string): void {
    try {
      const packet = JSON.parse(rawData) as { type?: string; identifier?: string; message?: Record<string, unknown> };
      if (!packet.message || !packet.identifier) return;

      const idObj = JSON.parse(packet.identifier) as { channel?: string; project_id?: number };
      if (idObj.channel === 'ProjectBoardChannel') {
        const payload = packet.message as unknown as BoardSocketEvent;
        this.boardEvents$.next(payload);
      } else if (idObj.channel === 'NotificationsChannel') {
        const msg = packet.message as {
          id?: string;
          title?: string;
          message?: string;
          category?: string;
          created_at?: string;
        };
        const item: RealtimeNotification = {
          id: msg.id ?? `${Date.now()}`,
          title: msg.title ?? 'Update',
          message: msg.message ?? '',
          category: msg.category ?? 'info',
          created_at: msg.created_at ?? new Date().toISOString(),
          read: false
        };
        this.notifications.update((curr) => [item, ...curr].slice(0, 30));
        this.toast.info(`${item.title}: ${item.message}`);
      }
    } catch {
      // Ignore ping/welcome frames
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer || !this.authService.getAccessToken()) return;
    const delayMs = Math.min(30000, 3000 * Math.pow(2, this.retryAttempt));
    this.retryAttempt += 1;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delayMs);
  }

  ngOnDestroy(): void {
    this.disconnect();
  }
}