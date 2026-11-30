import { Routes } from '@angular/router';
import { DialogService } from 'ashen-ui/dialog';
import { TRANSLOCO_SCOPE } from '@jsverse/transloco';

import { BrowseComponent } from './pages/browse/browse.component';
import { DetailsComponent } from './pages/details/details.component';
import { PlaylistsComponent } from './pages/playlists/playlists.component';
import { WatchComponent } from './pages/watch/watch.component';
import { ListComponent } from './pages/list/list.component';

const mediaProviders = [
  DialogService,
  {
    provide: TRANSLOCO_SCOPE,
    useValue: 'media'
  }
];

export const MEDIA_ROUTES: Routes = [
  {
    path: 'browse',
    component: BrowseComponent,
    data: {
      disableTitleStrategy: true,
      shouldReuse: true,
      reuseRoutesFrom: ['details/:id']
    },
    providers: mediaProviders
  },
  {
    path: 'list/:path',
    component: ListComponent,
    data: {
      disableTitleStrategy: true,
      shouldReuse: true,
      reuseRoutesFrom: ['details/:id']
    },
    providers: mediaProviders
  },
  {
    path: 'list/:path/:sub_path',
    component: ListComponent,
    data: {
      disableTitleStrategy: true,
      shouldReuse: true,
      reuseRoutesFrom: ['details/:id']
    },
    providers: mediaProviders
  },
  {
    path: 'details/:id',
    component: DetailsComponent,
    data: {
      disableTitleStrategy: true,
      fixedNavbarSpacing: false,
      viewTransition: true
    },
    providers: mediaProviders
  },
  {
    path: 'playlists/:id',
    component: PlaylistsComponent,
    data: {
      disableTitleStrategy: true,
      shouldReuse: true,
      reuseRoutesFrom: ['watch/:id']
    },
    providers: mediaProviders
  },
  {
    path: 'watch/:id',
    component: WatchComponent,
    data: {
      disableTitleStrategy: true,
      viewTransition: true
    },
    providers: mediaProviders
  }
];
