import { inject } from '@angular/core';
import { CanActivateChildFn } from '@angular/router';

import { ViewTransitionService } from './view-transition.service';

export const viewTransitionGuard: CanActivateChildFn = (_route, state) => inject(ViewTransitionService).start(state);
