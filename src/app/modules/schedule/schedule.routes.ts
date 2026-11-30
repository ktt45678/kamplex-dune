import { Routes } from '@angular/router';
import { TRANSLOCO_SCOPE } from '@jsverse/transloco';

import { ScheduleFiltersStore } from './schedule-filters.store';
import { ScheduleComponent } from './schedule.component';
import { savedLaneGuard } from './guards/saved-lane.guard';

const ANIME = { lane: 'anime', title: 'scheduleAnime', description: 'scheduleAnime', fixedNavbarSpacing: false };
const TV = { lane: 'tv', title: 'scheduleTv', description: 'scheduleTv', fixedNavbarSpacing: false };

export const SCHEDULE_ROUTES: Routes = [
  {
    path: '',
    providers: [
      ScheduleFiltersStore,
      { provide: TRANSLOCO_SCOPE, useValue: ['home', 'media'] }
    ],
    children: [
      { path: '', pathMatch: 'full', canActivate: [savedLaneGuard], children: [] },
      { path: 'anime', component: ScheduleComponent, data: { ...ANIME, view: 'week' } },
      { path: 'anime/seasons', component: ScheduleComponent, data: { ...ANIME, view: 'seasons' } },
      { path: 'anime/upcoming', component: ScheduleComponent, data: { ...ANIME, view: 'upcoming' } },
      { path: 'tv', component: ScheduleComponent, data: { ...TV, view: 'week' } },
      { path: 'tv/upcoming', component: ScheduleComponent, data: { ...TV, view: 'upcoming' } },
      { path: '**', redirectTo: '/schedule' }
    ]
  }
];
