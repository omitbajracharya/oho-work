import { Component, inject, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { HasPermissionDirective } from './has-permission.directive';
import { AuthService } from '../../core/services/auth.service';

@Component({
  standalone: true,
  imports: [HasPermissionDirective],
  template: `<button *appHasPermission="'projects.create'" id="create-btn">New Project</button>`
})
class TestHostComponent {
  readonly auth = inject(AuthService);
}

describe('HasPermissionDirective', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [TestHostComponent],
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideRouter([])]
    });
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('reactively renders and hides content when user permissions signal updates', () => {
    const fixture = TestBed.createComponent(TestHostComponent);
    const auth = fixture.componentInstance.auth;

    auth.currentUser.set({
      id: 2,
      name: 'Sita',
      email: 'sita@oho.com.np',
      role: 'employee',
      permissions: ['tasks.move_own']
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#create-btn')).toBeNull();

    // Grant permission dynamically (simulating live Role-Permission Matrix update)
    auth.currentUser.set({
      id: 2,
      name: 'Sita',
      email: 'sita@oho.com.np',
      role: 'employee',
      permissions: ['tasks.move_own', 'projects.create']
    });
    fixture.detectChanges();

    const btn = fixture.nativeElement.querySelector('#create-btn') as HTMLButtonElement | null;
    expect(btn).not.toBeNull();
    expect(btn?.textContent?.trim()).toBe('New Project');
  });
});
