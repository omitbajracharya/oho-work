import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { describe, expect, it, beforeEach, vi } from 'vitest';
import { authGuard, guestGuard, permissionGuard } from './auth.guard';
import { AuthService } from '../services/auth.service';

describe('Route Guards', () => {
  let authServiceMock: {
    isAuthenticated: ReturnType<typeof vi.fn>;
    hasPermission: ReturnType<typeof vi.fn>;
  };
  let router: Router;
  const dummyRoute = {} as ActivatedRouteSnapshot;
  const dummyState = { url: '/dashboard' } as RouterStateSnapshot;

  beforeEach(() => {
    authServiceMock = {
      isAuthenticated: vi.fn(),
      hasPermission: vi.fn()
    };

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authServiceMock }
      ]
    });
    router = TestBed.inject(Router);
  });

  it('authGuard allows authenticated user', () => {
    authServiceMock.isAuthenticated.mockReturnValue(true);
    const result = TestBed.runInInjectionContext(() => authGuard(dummyRoute, dummyState));
    expect(result).toBe(true);
  });

  it('authGuard redirects unauthenticated user to /login', () => {
    authServiceMock.isAuthenticated.mockReturnValue(false);
    const result = TestBed.runInInjectionContext(() => authGuard(dummyRoute, dummyState));
    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login');
  });

  it('guestGuard redirects authenticated user to /dashboard', () => {
    authServiceMock.isAuthenticated.mockReturnValue(true);
    const result = TestBed.runInInjectionContext(() => guestGuard(dummyRoute, dummyState));
    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/dashboard');
  });

  it('permissionGuard permits user with required permission', () => {
    authServiceMock.hasPermission.mockReturnValue(true);
    const guard = permissionGuard('permissions.manage');
    const result = TestBed.runInInjectionContext(() => guard(dummyRoute, dummyState));
    expect(result).toBe(true);
  });

  it('permissionGuard blocks user lacking permission', () => {
    authServiceMock.hasPermission.mockReturnValue(false);
    const guard = permissionGuard('permissions.manage');
    const result = TestBed.runInInjectionContext(() => guard(dummyRoute, dummyState));
    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/dashboard');
  });
});