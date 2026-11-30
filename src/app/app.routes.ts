import { Routes } from '@angular/router';

import { HomeLayoutComponent } from './shared/layouts/home-layout';
import { viewTransitionGuard } from './shared/modules/view-transition';

export const routes: Routes = [
  {
    path: '',
    component: HomeLayoutComponent,
    canActivateChild: [viewTransitionGuard],
    children: [
      {
        path: '',
        loadChildren: () => import('./modules/home/home.routes').then(m => m.HOME_ROUTES)
      },
      {
        path: '',
        loadChildren: () => import('./modules/auth/auth.routes').then(m => m.AUTH_ROUTES)
      },
      {
        path: '',
        loadChildren: () => import('./modules/media/media.routes').then(m => m.MEDIA_ROUTES)
      },
      {
        path: 'schedule',
        loadChildren: () => import('./modules/schedule/schedule.routes').then(m => m.SCHEDULE_ROUTES)
      },
      {
        path: 'admin',
        loadChildren: () => import('./modules/admin/admin.routes').then(m => m.ADMIN_ROUTES)
      },
      {
        path: 'users',
        loadChildren: () => import('./modules/users/users.routes').then(m => m.USERS_ROUTES)
      },
      {
        path: '**',
        loadComponent: () => import('./modules/home/pages/not-found/not-found.component').then(m => m.NotFoundComponent)
      }
    ]
  }
];
