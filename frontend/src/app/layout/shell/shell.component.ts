import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { DatePipe, TitleCasePipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';
import { InitialsPipe } from '../../shared/pipes/initials.pipe';
import { ToastContainerComponent } from '../../shared/components/toast-container/toast-container.component';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    DatePipe,
    TitleCasePipe,
    HasPermissionDirective,
    InitialsPipe,
    ToastContainerComponent
  ],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ShellComponent implements OnInit {
  readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly today = new Date();
  readonly mobileNavOpen = signal(false);
  readonly quickMenuOpen = signal(false);
  readonly userMenuOpen = signal(false);

  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects)
    ),
    { initialValue: this.router.url }
  );

  readonly breadcrumb = computed(() => {
    const url = this.currentUrl().split('?')[0];
    if (url.startsWith('/projects/')) {
      return { section: 'Workspace', label: 'Kanban Board' };
    }
    if (url.startsWith('/projects')) {
      return { section: 'Workspace', label: 'Projects & Board' };
    }
    if (url.startsWith('/daily-updates')) {
      return { section: 'Workspace', label: 'Daily Updates' };
    }
    if (url.startsWith('/timesheets')) {
      return { section: 'Workspace', label: 'Timesheets' };
    }
    if (url.startsWith('/users')) {
      return { section: 'Administration', label: 'Users & Onboarding' };
    }
    if (url.startsWith('/permissions')) {
      return { section: 'Administration', label: 'Role Permissions' };
    }
    return { section: 'Workspace', label: 'Dashboard' };
  });

  ngOnInit(): void {
    this.authService.fetchMe().subscribe({ error: () => {} });
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    this.quickMenuOpen.set(false);
    this.userMenuOpen.set(false);
  }

  toggleQuickMenu(event: Event): void {
    event.stopPropagation();
    this.userMenuOpen.set(false);
    this.quickMenuOpen.update((v) => !v);
  }

  toggleUserMenu(event: Event): void {
    event.stopPropagation();
    this.quickMenuOpen.set(false);
    this.userMenuOpen.update((v) => !v);
  }

  closeAllMenus(): void {
    this.mobileNavOpen.set(false);
    this.quickMenuOpen.set(false);
    this.userMenuOpen.set(false);
  }
}
