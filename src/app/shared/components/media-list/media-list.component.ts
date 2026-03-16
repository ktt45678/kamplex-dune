import { Component, OnInit, ChangeDetectionStrategy, Input, Renderer2, OnDestroy } from '@angular/core';
import { NgTemplateOutlet, DecimalPipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { DialogService } from 'primeng/dynamicdialog';
import { ButtonModule } from 'primeng/button';
import { TranslocoService, TRANSLOCO_SCOPE, TranslocoDirective } from '@ngneat/transloco';
import { LazyLoadImageModule } from 'ng-lazyload-image';

import { Media } from '../../../core/models';
import { AuthService } from '../../../core/services';
import { MediaType } from '../../../core/enums';
import { track_Id } from '../../../core/utils';
import { AddToPlaylistComponent } from '../../dialogs/add-to-playlist';
import { ThumbhashUrlPipe } from '../../pipes/placeholder-pipe/thumbhash-url/thumbhash-url.pipe';
import { TimePipe } from '../../pipes/date-time-pipe/time/time.pipe';
import { ShortDatePipe } from '../../pipes/date-time-pipe/short-date/short-date.pipe';
import { MenuItemDirective } from '../../directives/cdk-menu-custom/menu-item/menu-item.directive';
import { MenuDirective } from '../../directives/cdk-menu-custom/menu/menu.directive';
import { MenuTriggerDirective } from '../../directives/cdk-menu-custom/menu-trigger/menu-trigger.directive';
import { AppOverlayOrigin, AppConnectedOverlay } from '../../directives/overlay-panel/overlay-panel/overlay-panel.directive';
import { SkeletonComponent } from '../skeleton/skeleton.component';

@Component({
    selector: 'app-media-list',
    templateUrl: './media-list.component.html',
    styleUrls: ['./media-list.component.scss'],
    imports: [TranslocoDirective, SkeletonComponent, NgTemplateOutlet, RouterLink, AppOverlayOrigin, LazyLoadImageModule, ButtonModule, MenuTriggerDirective, AppConnectedOverlay, MenuDirective, MenuItemDirective, DecimalPipe, ShortDatePipe, TimePipe, ThumbhashUrlPipe],
    changeDetection: ChangeDetectionStrategy.OnPush,
    providers: [
        DialogService,
        {
            provide: TRANSLOCO_SCOPE,
            useValue: 'media'
        }
    ]
})
export class MediaListComponent implements OnInit, OnDestroy {
  track_Id = track_Id;
  MediaType = MediaType;
  @Input() loading: boolean = false;
  @Input() loadingMore: boolean = false;
  @Input() mediaList?: Media[];
  @Input() itemLimit: number = 30;
  @Input() viewMode: number = 1;
  skeletonArray: Array<any>;

  constructor(private renderer: Renderer2, private dialogService: DialogService, private translocoService: TranslocoService,
    private authService: AuthService, private router: Router) {
    this.skeletonArray = new Array(this.itemLimit);
  }

  ngOnInit(): void {
  }

  onMediaMenuClick(button: HTMLButtonElement, opened: boolean): void {
    this.renderer[opened ? 'removeClass' : 'addClass'](button, 'tw-invisible');
    this.renderer[opened ? 'addClass' : 'removeClass'](button, 'tw-visible');
  }

  showAddToPlaylistDialog(media: Media) {
    if (!this.authService.currentUser) {
      this.router.navigate(['/sign-in']);
      return;
    }
    this.dialogService.open(AddToPlaylistComponent, {
      data: { ...media },
      header: this.translocoService.translate('media.playlists.addToPlaylists'),
      width: '320px',
      modal: true,
      dismissableMask: true,
      styleClass: 'p-dialog-header-sm'
    });
  }

  ngOnDestroy(): void {
    this.dialogService.dialogComponentRefMap.forEach(dialogRef => {
      dialogRef.instance.close();
    });
  }
}
