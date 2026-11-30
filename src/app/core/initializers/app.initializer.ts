import { inject } from '@angular/core';
import { AppStartupService, AuthService } from '../services';

export function appInitializer(): Promise<boolean> {
  const startup = inject(AppStartupService).run();
  const authService = inject(AuthService);
  const auth = new Promise<boolean>(resolve => {
    const authenticated = document.cookie.indexOf('authenticated=true') > -1;
    if (authenticated) {
      // Attempt to refresh token on app start up to auto authenticate
      authService.refreshToken().subscribe().add(() => resolve(true));
    } else {
      resolve(true);
    }
  });
  return Promise.all([auth, startup]).then(() => true);
}
