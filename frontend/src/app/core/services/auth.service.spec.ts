import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { AuthService } from './auth.service';
import { environment } from '../../../environments/environment';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('persists tokens and user permissions on login', () => {
    service.login('manager@oho.com.np', 'Password123!').subscribe((res) => {
      expect(res.user.email).toBe('manager@oho.com.np');
      expect(service.isAuthenticated()).toBe(true);
      expect(service.hasPermission('tasks.create')).toBe(true);
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/login`);
    expect(req.request.method).toBe('POST');
    req.flush({
      access_token: 'acc-123',
      refresh_token: 'ref-456',
      user: {
        id: 1,
        name: 'Aarav Shrestha',
        email: 'manager@oho.com.np',
        role: 'manager',
        permissions: ['tasks.create', 'permissions.manage']
      }
    });
  });

  it('calls change_password endpoint with payload', () => {
    service
      .changePassword({
        current_password: 'OldPassword1!',
        new_password: 'NewPassword1!',
        new_password_confirmation: 'NewPassword1!'
      })
      .subscribe((res) => {
        expect(res.message).toBe('Password updated successfully.');
      });

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/change_password`);
    expect(req.request.method).toBe('POST');
    req.flush({ message: 'Password updated successfully.' });
  });

  it('clears tokens and user state on clearSession', () => {
    localStorage.setItem('oho_access_token', 'tok');
    service.clearSession();
    expect(service.getAccessToken()).toBeNull();
    expect(service.currentUser()).toBeNull();
  });
});