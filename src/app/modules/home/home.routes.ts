import { Routes } from '@angular/router';
import { TRANSLOCO_SCOPE } from '@jsverse/transloco';

import { HomeComponent } from './pages/home/home.component';

export const HOME_ROUTES: Routes = [
  {
    path: '',
    component: HomeComponent,
    pathMatch: 'full',
    data: {
      title: 'home',
      siteTitle: true,
      description: 'home',
      fixedNavbarSpacing: false
    },
    providers: [
      {
        provide: TRANSLOCO_SCOPE,
        useValue: ['home', 'media']
      }
    ]
  }
];
