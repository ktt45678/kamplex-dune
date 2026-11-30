import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { DialogService } from 'ashen-ui/dialog';
import { Button } from 'ashen-ui/button';
import { TranslocoService, TRANSLOCO_SCOPE, TranslocoDirective } from '@jsverse/transloco';

import { Media } from '../../../core/models';
import { AuthService } from '../../../core/services';
import { MediaType } from '../../../core/enums';
import { AddToPlaylistComponent } from '../../dialogs/add-to-playlist';
import { TimePipe } from '../../pipes/date-time-pipe';
import { MenuItemDirective, MenuDirective, MenuTriggerDirective } from '../../directives/cdk-menu-custom';
import { PosterCardComponent } from '../poster-card';
import { ImageSrcDirective } from '../../directives/image-src';

@Component({
  standalone: true,
  selector: 'app-media-list',
  templateUrl: './media-list.component.html',
  styleUrl: './media-list.component.scss',
  imports: [TranslocoDirective, NgTemplateOutlet, RouterLink, ImageSrcDirective, Button, MenuTriggerDirective,
    MenuDirective, MenuItemDirective, TimePipe, PosterCardComponent, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    DialogService,
    {
      provide: TRANSLOCO_SCOPE,
      useValue: ['media', 'languages']
    }
  ]
})
export class MediaListComponent {
  private readonly dialogService = inject(DialogService);
  private readonly translocoService = inject(TranslocoService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly MediaType = MediaType;
  readonly loading = input(false);
  readonly loadingMore = input(false);
  readonly mediaList = input<Media[]>();
  readonly viewMode = input(1);
  readonly skeletonItems = Array.from({ length: 12 }, (_, i) => i);
  readonly rowSkeletonItems = this.skeletonItems.slice(0, 4);
  readonly activeMenuItem = signal<Media | null>(null);

  showAddToPlaylistDialog(media: Media) {
    if (!this.authService.currentUser) {
      this.router.navigate(['/sign-in'], { queryParams: { continue: this.router.url } });
      return;
    }
    this.dialogService.open(AddToPlaylistComponent, {
      data: { ...media },
      header: this.translocoService.translate('media.playlists.addToPlaylists'),
      width: '320px',
    });
  }
}
