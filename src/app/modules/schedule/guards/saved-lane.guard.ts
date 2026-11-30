import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { ScheduleLanesService } from '../services/schedule-lanes.service';

export const savedLaneGuard: CanActivateFn = () =>
  inject(Router).createUrlTree(['/schedule', inject(ScheduleLanesService).savedLane()]);
