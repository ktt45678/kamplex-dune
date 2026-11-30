import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { DialogService } from 'ashen-ui/dialog';
import { TRANSLOCO_SCOPE } from '@jsverse/transloco';

import { AuthGuard, ConfirmDeactivateGuard, WsActivatorGuard } from '../../core/guards';
import { AuthService, QueueUploadService, UsersService } from '../../core/services';
import { WS_AUTH, WS_NAMESPACE, WsService } from '../../shared/modules/ws';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout';
import { GenresComponent } from './pages/genres/genres.component';
import { MediaComponent } from './pages/media/media.component';
import { ProductionsComponent } from './pages/productions/productions.component';
import { ReleaseScheduleComponent } from './pages/release-schedule/release-schedule.component';
import { UserPermission } from '../../core/enums';
import { hasGrantedPermission } from '../../core/utils';

export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    component: AdminLayoutComponent,
    canActivate: [AuthGuard, WsActivatorGuard],
    canDeactivate: [ConfirmDeactivateGuard, WsActivatorGuard],
    data: {
      withPermissions: [UserPermission.MANAGE_MEDIA, UserPermission.MANAGE_USERS, UserPermission.MANAGE_ROLES],
      noindex: true
    },
    providers: [
      DialogService,
      QueueUploadService,
      UsersService,
      AuthGuard,
      ConfirmDeactivateGuard,
      WsActivatorGuard,
      WsService,
      {
        provide: TRANSLOCO_SCOPE,
        useValue: ['admin', 'media']
      },
      {
        provide: WS_NAMESPACE,
        useValue: 'admin'
      },
      {
        provide: WS_AUTH,
        useValue: true
      }
    ],
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: () => {
          const user = inject(AuthService).currentUser;
          if (hasGrantedPermission(user, UserPermission.MANAGE_MEDIA)) return 'media';
          if (hasGrantedPermission(user, UserPermission.MANAGE_USERS)) return 'users';
          return 'roles';
        }
      },
      {
        path: 'genres',
        component: GenresComponent,
        canActivate: [AuthGuard],
        data: { withPermissions: [UserPermission.MANAGE_MEDIA] }
      },
      {
        path: 'productions',
        component: ProductionsComponent,
        canActivate: [AuthGuard],
        data: { withPermissions: [UserPermission.MANAGE_MEDIA] }
      },
      {
        path: 'media',
        component: MediaComponent,
        canActivate: [AuthGuard],
        data: { withPermissions: [UserPermission.MANAGE_MEDIA] }
      },
      {
        path: 'release-schedule',
        component: ReleaseScheduleComponent,
        canActivate: [AuthGuard],
        data: { withPermissions: [UserPermission.MANAGE_MEDIA] }
      },
      {
        path: 'users',
        loadComponent: () => import('./pages/users/users.component').then(m => m.UsersComponent),
        canActivate: [AuthGuard],
        data: { withPermissions: [UserPermission.MANAGE_USERS] }
      },
      {
        path: 'roles',
        loadComponent: () => import('./pages/roles/roles.component').then(m => m.RolesComponent),
        canActivate: [AuthGuard],
        data: { withPermissions: [UserPermission.MANAGE_ROLES] }
      },
      {
        path: 'audit-log',
        loadComponent: () => import('./pages/audit-log/audit-log.component').then(m => m.AuditLogComponent),
        canActivate: [AuthGuard],
        data: { withPermissions: [UserPermission.ADMINISTRATOR] }
      },
      {
        path: 'settings',
        loadComponent: () => import('./pages/server-settings/server-settings.component').then(m => m.ServerSettingsComponent),
        canActivate: [AuthGuard],
        data: { ownerOnly: true }
      }
    ]
  }
];
