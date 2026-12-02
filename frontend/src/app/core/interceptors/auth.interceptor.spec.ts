import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideZonelessChangeDetection } from '@angular/core';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from '../services/auth.service';
import { STORAGE_KEYS } from '../constants/storage-keys';
import { environment } from '../../../environments/environment';

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let authService: AuthService;

  beforeEach(() => {
    localStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting()
      ]
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('attaches Bearer access token to protected API requests', () => {
    localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, 'valid-jwt-token');

    http.get(`${environment.apiUrl}/projects`).subscribe();

    const req = httpMock.expectOne(`${environment.apiUrl}/projects`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer valid-jwt-token');
    req.flush({ projects: [] });
  });

  it('performs a single-flight token refresh and replays queued requests on token_expired', () => {
    localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, 'expired-jwt');
    localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, 'refresh-token-1');

    let projectsResult: unknown;
    let dashboardResult: unknown;

    http.get(`${environment.apiUrl}/projects`).subscribe((res) => (projectsResult = res));
    http.get(`${environment.apiUrl}/dashboard`).subscribe((res) => (dashboardResult = res));

    const projectsReq = httpMock.expectOne(`${environment.apiUrl}/projects`);
    const dashboardReq = httpMock.expectOne(`${environment.apiUrl}/dashboard`);

    const expiredBody = {
      status: 401,
      error: { code: 'token_expired', message: 'Access token expired', details: [] }
    };

    projectsReq.flush(expiredBody, { status: 401, statusText: 'Unauthorized' });
    dashboardReq.flush(expiredBody, { status: 401, statusText: 'Unauthorized' });

    // Only ONE refresh request should be sent despite two concurrent 401s
    const refreshReq = httpMock.expectOne(`${environment.apiUrl}/auth/refresh`);
    expect(refreshReq.request.body).toEqual({ refresh_token: 'refresh-token-1' });

    refreshReq.flush({
      access_token: 'fresh-jwt-token',
      refresh_token: 'refresh-token-2',
      user: { id: 1, name: 'Manager', email: 'm@oho.com.np', role: 'manager', permissions: [] }
    });

    // Both original requests retry with the rotated access token
    const retryProjects = httpMock.expectOne(`${environment.apiUrl}/projects`);
    const retryDashboard = httpMock.expectOne(`${environment.apiUrl}/dashboard`);

    expect(retryProjects.request.headers.get('Authorization')).toBe('Bearer fresh-jwt-token');
    expect(retryDashboard.request.headers.get('Authorization')).toBe('Bearer fresh-jwt-token');

    retryProjects.flush({ projects: [{ id: 10 }] });
    retryDashboard.flush({ dashboard: { active_projects_count: 1 } });

    expect(projectsResult).toEqual({ projects: [{ id: 10 }] });
    expect(dashboardResult).toEqual({ dashboard: { active_projects_count: 1 } });
    expect(authService.getRefreshToken()).toBe('refresh-token-2');
  });
});
