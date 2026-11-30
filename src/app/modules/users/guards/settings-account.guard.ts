import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthService } from '../../../core/services';

export const settingsAccountGuard: CanActivateFn = () =>
  inject(AuthService).currentUser ? true : inject(Router).createUrlTree(['/users/settings']);
