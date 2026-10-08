import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { TokenStorageService } from '../token-storage.service';
import { AuthService } from '../auth.service';

const PUBLIC_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/forgot-password',
  '/auth/reset-password',
];

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const tokenStorage = inject(TokenStorageService);
  const authService = inject(AuthService);

  const isPublic = PUBLIC_PATHS.some((path) => req.url.includes(path));

  const accessToken = tokenStorage.accessToken();

  const authorizedReq =
    !isPublic && accessToken
      ? req.clone({
          setHeaders: {
            Authorization: `Bearer ${accessToken}`,
          },
        })
      : req;

  return next(authorizedReq).pipe(
    catchError((error: HttpErrorResponse) => {
      // Not a 401 or it's a public endpoint.
      if (error.status !== 401 || isPublic) {
        return throwError(() => error);
      }

      // refreshAccessToken() returns Promise<string>.
      // from() converts the Promise into an Observable.
      return from(authService.refreshAccessToken()).pipe(
        switchMap((newAccessToken) => {
          const retriedReq = req.clone({
            setHeaders: {
              Authorization: `Bearer ${newAccessToken}`,
            },
          });

          return next(retriedReq);
        }),

        catchError((refreshError) => {
          // Refresh token is invalid/expired.
          // User needs to authenticate again.
          void authService.logout();

          return throwError(() => refreshError);
        }),
      );
    }),
  );
};
