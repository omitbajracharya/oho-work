import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, map, shareReplay, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { ApiErrorBody } from '../models/api.models';

let activeRefresh$: Observable<string> | null = null;

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const isAuthPublicEndpoint = req.url.includes('/auth/login') || req.url.includes('/auth/refresh');
  const token = authService.getAccessToken();

  const authReq =
    !isAuthPublicEndpoint && token
      ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : req;

  return next(authReq).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || isAuthPublicEndpoint) {
        return throwError(() => error);
      }

      const body = error.error as ApiErrorBody | undefined;
      const errorCode = body?.error?.code;

      if (error.status === 401 && errorCode === 'token_expired') {
        if (!activeRefresh$) {
          activeRefresh$ = authService.refreshTokens().pipe(
            map((res) => res.access_token),
            shareReplay(1),
            finalize(() => {
              activeRefresh$ = null;
            })
          );
        }

        return activeRefresh$.pipe(
          switchMap((newToken) => {
            const retryReq = req.clone({
              setHeaders: { Authorization: `Bearer ${newToken}` }
            });
            return next(retryReq);
          }),
          catchError((refreshErr) => {
            authService.clearSession();
            router.navigate(['/login']);
            return throwError(() => refreshErr);
          })
        );
      }

      if (error.status === 401 && (errorCode === 'invalid_token' || errorCode === 'missing_token')) {
        authService.clearSession();
        router.navigate(['/login']);
      }

      return throwError(() => error);
    })
  );
};
