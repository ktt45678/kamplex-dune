import { inject } from '@angular/core';
import { AuthService } from '../services';

export function appInitializer(): Promise<boolean> {
  document.documentElement.setAttribute('data-theme', 'kamplex');
  const authService = inject(AuthService);
  return new Promise<boolean>(resolve => {
    const authenticated = document.cookie.indexOf('authenticated=true') > -1;
    if (authenticated) {
      // Attempt to refresh token on app start up to auto authenticate
      authService.refreshToken().subscribe().add(() => resolve(true));
    } else {
      resolve(true);
    }
  });
}
