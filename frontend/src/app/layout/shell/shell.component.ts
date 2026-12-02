import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TitleCasePipe } from '@angular/common';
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
  readonly mobileNavOpen = signal(false);

  ngOnInit(): void {
    this.authService.fetchMe().subscribe({ error: () => {} });
  }

  closeMobileNav(): void {
    this.mobileNavOpen.set(false);
  }
}
