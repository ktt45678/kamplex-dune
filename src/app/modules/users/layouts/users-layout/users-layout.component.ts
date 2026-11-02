import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { NgStyle } from '@angular/common';
import { ActivatedRoute, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TabLink, TabNav } from 'ashen-ui/tab-nav';
import { Title } from '@angular/platform-browser';
import { TranslocoDirective } from '@jsverse/transloco';
import { LazyLoadImageModule } from 'ng-lazyload-image';
import { filter, map, switchMap, takeUntil } from 'rxjs';

import { UserDetails } from '../../../../core/models';
import { AuthService, DestroyService, UsersService } from '../../../../core/services';
import { ThumbhashUrlPipe } from '../../../../shared/pipes/placeholder-pipe/thumbhash-url/thumbhash-url.pipe';
import { SubstringPipe } from '../../../../shared/pipes/string-pipe/substring/substring.pipe';
import { RgbColorPipe } from '../../../../shared/pipes/number-pipe/rgb-color/rgb-color.pipe';
import { AvatarComponent } from '../../../../shared/components/avatar/avatar.component';
import { UsersStateService } from '../../services';
import { SITE_NAME } from '../../../../../environments/config';

@Component({
  standalone: true,
  selector: 'app-users-layout',
  templateUrl: './users-layout.component.html',
  styleUrls: ['./users-layout.component.scss'],
  imports: [TranslocoDirective, LazyLoadImageModule, NgStyle, AvatarComponent, RouterLink, RouterLinkActive, RouterOutlet, TabNav, TabLink, RgbColorPipe, SubstringPipe, ThumbhashUrlPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    UsersStateService,
    DestroyService
  ]
})
export class UsersLayoutComponent implements OnInit, OnDestroy {
  user?: UserDetails;
  isOwnProfile = false;

  constructor(private ref: ChangeDetectorRef, private title: Title, private usersStateService: UsersStateService,
    private authService: AuthService, private usersService: UsersService, private route: ActivatedRoute,
    private destroyService: DestroyService) { }

  ngOnInit(): void {
    this.route.paramMap.pipe(
      map(params => params.get('id')),
      filter((id): id is string => id != null),
      switchMap(id => this.usersService.findOne(id)),
      takeUntil(this.destroyService)
    ).subscribe(user => {
      this.user = user;
      this.usersStateService.user = user;
      this.title.setTitle(`${user.nickname || user.username} - ${SITE_NAME}`);
      this.isOwnProfile = !!this.authService.currentUser && this.authService.currentUser._id === user._id;
      this.ref.markForCheck();
    });
  }

  ngOnDestroy(): void {
    this.title.setTitle(SITE_NAME);
  }

}
