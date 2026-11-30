import { Routes } from '@angular/router';
import { DialogService } from 'ashen-ui/dialog';
import { ConnectionsSettingsComponent } from './pages/settings/connections-settings/connections-settings.component';
import { TRANSLOCO_SCOPE } from '@jsverse/transloco';

import { UsersService } from '../../core/services';
import { settingsAccountGuard } from './guards/settings-account.guard';
import { UsersLayoutComponent } from './layouts/users-layout';
import { SettingsLayoutComponent } from './layouts/settings-layout';
import { HistoryComponent } from './pages/history/history.component';
import { PlaylistsComponent } from './pages/playlists/playlists.component';
import { ProfileComponent } from './pages/profile/profile.component';
import { RatedComponent } from './pages/rated/rated.component';
import { GeneralSettingsComponent } from './pages/settings/general-settings/general-settings.component';
import { AccountSettingsComponent } from './pages/settings/account-settings/account-settings.component';
import { ProfileSettingsComponent } from './pages/settings/profile-settings/profile-settings.component';
import { PrivacySettingsComponent } from './pages/settings/privacy-settings/privacy-settings.component';
import { MediaSettingsComponent } from './pages/settings/media-settings/media-settings.component';
import { SubtitleSettingsComponent } from './pages/settings/subtitle-settings/subtitle-settings.component';

const usersProviders = [
  UsersService,
  DialogService,
  {
    provide: TRANSLOCO_SCOPE,
    useValue: ['users', 'media']
  }
];

export const USERS_ROUTES: Routes = [
  {
    path: 'settings',
    component: SettingsLayoutComponent,
    data: {
      noindex: true
    },
    providers: usersProviders,
    children: [
      {
        path: '',
        component: GeneralSettingsComponent,
        pathMatch: 'full',
        data: {
          title: 'settings'
        }
      },
      {
        path: 'account',
        component: AccountSettingsComponent,
        canActivate: [settingsAccountGuard],
        data: {
          title: 'accountSettings'
        }
      },
      {
        path: 'profile',
        component: ProfileSettingsComponent,
        canActivate: [settingsAccountGuard],
        data: {
          title: 'profileSettings'
        }
      },
      {
        path: 'privacy',
        component: PrivacySettingsComponent,
        canActivate: [settingsAccountGuard],
        data: {
          title: 'privacySettings'
        }
      },
      {
        path: 'connections',
        component: ConnectionsSettingsComponent,
        canActivate: [settingsAccountGuard],
        data: {
          title: 'connectionsSettings'
        }
      },
      {
        path: 'media',
        component: MediaSettingsComponent,
        data: {
          title: 'mediaSettings'
        }
      },
      {
        path: 'subtitle',
        component: SubtitleSettingsComponent,
        data: {
          title: 'subtitleSettings'
        }
      }
    ]
  },
  {
    path: ':id',
    component: UsersLayoutComponent,
    data: {
      applyToChildren: true,
      disableTitleStrategy: true,
      fixedNavbarSpacing: false,
      keepScrollPosition: true
    },
    providers: usersProviders,
    children: [
      {
        path: '',
        component: ProfileComponent,
        pathMatch: 'full'
      },
      {
        path: 'history',
        component: HistoryComponent,
        data: {
          shouldReuse: true
        }
      },

      {
        path: 'playlists',
        component: PlaylistsComponent,
        data: {
          shouldReuse: true
        }
      },
      {
        path: 'rated',
        component: RatedComponent,
        data: {
          shouldReuse: true
        }
      }
    ]
  }
];
