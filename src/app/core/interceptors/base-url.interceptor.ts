import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';

import { environment } from '../../../environments/environment';
import { AuthService } from '../services';
import { CAN_INTERCEPT } from '../tokens';

export const baseUrlInterceptor: HttpInterceptorFn = (request, next) => {
  const translocoService = inject(TranslocoService);
  const authService = inject(AuthService);

  const canIntercept = request.context.get(CAN_INTERCEPT);
  if (!canIntercept.includes('base-url')) {
    return next(request);
  }
  const canInsertBaseUrl = request.url.indexOf('http://') !== 0 && request.url.indexOf('https://') !== 0 && request.url.indexOf('/assets/i18n/') !== 0;
  const language = translocoService.getActiveLang();
  const headers: { [key: string]: string | string[] } = { 'Accept-Language': language };
  authService.accessTokenValue && (headers['Authorization'] = authService.accessTokenValue);
  authService.socketId && (headers['X-Socket-ID'] = authService.socketId);
  const apiReq = request.clone({
    url: canInsertBaseUrl ? `${environment.apiUrl}/${request.url}` : request.url,
    setHeaders: headers
  });
  return next(apiReq);
};
