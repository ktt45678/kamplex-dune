import { ChangeDetectionStrategy, Component, computed, effect, inject, untracked } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { DOCUMENT } from '@angular/common';
import { ActivatedRoute, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Clipboard } from '@angular/cdk/clipboard';
import { Button } from 'ashen-ui/button';
import { TabLink, TabNav } from 'ashen-ui/tab-nav';
import { ToastService } from 'ashen-ui/toast';
import { Tooltip } from 'ashen-ui/tooltip';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { EMPTY, from, map, Observable } from 'rxjs';

import { UserDetails } from '../../../../core/models';
import { SeoService, UsersService } from '../../../../core/services';
import { toHexColor } from '../../../../core/utils';
import { DateAltPipe } from '../../../../shared/pipes/date-time-pipe';
import { AvatarComponent } from '../../../../shared/components/avatar';
import { LibraryDialogsService, UsersStateService } from '../../services';
import { catchError, of } from 'rxjs';
import { UserConnectionsService } from '../../../../core/services';
import { ProfileConnectionsComponent } from '../../components/profile-connections/profile-connections.component';
import { ErrorStateComponent } from '../../../../shared/components/error-state';
import { isNotFoundError } from '../../../../core/utils/http-error';
import { ImageSrcDirective } from '../../../../shared/directives/image-src';
import { withoutErrorToast } from '../../../../core/tokens';

@Component({
  standalone: true,
  selector: 'app-users-layout',
  templateUrl: './users-layout.component.html',
  styleUrls: ['./users-layout.component.scss'],
  imports: [Tooltip, ErrorStateComponent, TranslocoDirective, RouterLink, RouterLinkActive, RouterOutlet, Button,
    TabNav, TabLink, AvatarComponent, DateAltPipe, ImageSrcDirective, ProfileConnectionsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush, providers: [UsersStateService, LibraryDialogsService]
})
export class UsersLayoutComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly clipboard = inject(Clipboard);
  private readonly toastService = inject(ToastService);
  private readonly translocoService = inject(TranslocoService);
  private readonly seoService = inject(SeoService);
  private readonly usersService = inject(UsersService);
  private readonly usersStateService = inject(UsersStateService);
  private readonly connectionsService = inject(UserConnectionsService);

  readonly isOwnProfile = this.usersStateService.isOwnProfile;

  private readonly userId = toSignal(this.route.paramMap.pipe(map(params => params.get('id'))), { requireSync: true });

  readonly userResource = rxResource({
    params: () => this.userId() || undefined,
    stream: ({ params: id }): Observable<UserDetails> => this.usersService.findOne(id, withoutErrorToast())
  });

  readonly user = computed(() => this.userResource.hasValue() ? this.userResource.value() : null);
  readonly notFound = computed(() => isNotFoundError(this.userResource.error()));
  readonly connections = rxResource({
    params: () => this.user()?._id,
    stream: ({ params: id }) => this.connectionsService.findPublic(id).pipe(catchError(() => of([])))
  });
  readonly displayName = computed(() => {
    const user = this.user();
    return user ? user.nickname || user.username : '';
  });
  readonly initial = computed(() => this.displayName().charAt(0));
  readonly tint = computed(() => {
    const user = this.user();
    return toHexColor(user?.banner?.color ?? user?.avatar?.color);
  });

  constructor() {
    effect(() => {
      const user = this.user();
      untracked(() => {
        this.usersStateService.user.set(user);
        user && this.updateSeo(user);
      });
    });
  }

  share(): void {
    const user = this.user();
    if (!user) return;
    const path = this.router.serializeUrl(this.router.createUrlTree(['/users', user._id]));
    const url = this.document.location.origin + path;
    if (navigator.share) {
      from(navigator.share({ title: this.displayName(), url })).pipe(catchError(() => EMPTY)).subscribe();
      return;
    }
    if (this.clipboard.copy(url))
      this.toastService.show({
        severity: 'success',
        summary: this.translocoService.translate('users.profile.linkCopied')
      });
  }

  private updateSeo(user: UserDetails): void {
    const name = user.nickname || user.username;
    this.seoService.set({
      title: name,
      description: user.about || this.translocoService.translate('seo.profile', { name }),
      image: user.avatarUrl,
      imageAlt: user.avatarUrl && name,
      type: 'profile'
    });
  }
}
