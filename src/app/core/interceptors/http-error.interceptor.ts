import { inject, NgZone } from '@angular/core';
import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { catchError, retry, throwError, timer } from 'rxjs';
import { ToastService } from 'ashen-ui/toast';

import { AuthService } from '../services';
import { CAN_INTERCEPT, RETRY_COUNT, SHOW_ERROR_TOAST } from '../tokens';

export const httpErrorInterceptor: HttpInterceptorFn = (request, next) => {
  const zone = inject(NgZone);
  const toastService = inject(ToastService);
  const authService = inject(AuthService);
  const canIntercept = request.context.get(CAN_INTERCEPT);
  if (!canIntercept.includes('http-error')) {
    return next(request);
  }
  const retryCount = request.context.get(RETRY_COUNT);
  const showToast = request.context.get(SHOW_ERROR_TOAST);
  return next(request).pipe(
    retry({
      count: retryCount,
      delay: (error: HttpErrorResponse) => {
        if (error.status && error.status > 500) {
          return timer(3000);
        }
        throw error;
      }
    }),
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && document.cookie.indexOf('authenticated=true') > -1) {
        authService.signOut().subscribe().add(() => location.reload());
      }
      if (!showToast)
        return throwError(() => error);
      const severity = 'error';
      const life = 10000;
      if (error.status) {
        const summary = `${error.status} Error`;
        const detail = error.error.message || 'Request failed';
        switch (error.status) {
          default:
            zone.run(() => toastService.show({ severity, summary, detail, life }));
            break;
        }
      } else if (!navigator.onLine) {
        const summary = 'Network error';
        const detail = 'You are currently offline';
        zone.run(() => toastService.show({ severity, summary, detail, life }));
      } else {
        const summary = 'Unknown network error';
        const detail = error.error.message || 'Request failed';
        zone.run(() => toastService.show({ severity, summary, detail, life }));
      }
      return throwError(() => error);
    }));
};
