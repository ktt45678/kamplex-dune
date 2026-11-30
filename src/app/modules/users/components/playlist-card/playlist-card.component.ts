import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Button } from 'ashen-ui/button';
import { Tooltip } from 'ashen-ui/tooltip';
import { TranslocoDirective } from '@jsverse/transloco';

import { MediaVisibility } from '../../../../core/enums';
import { Playlist } from '../../../../core/models';
import { toHexColor } from '../../../../core/utils';
import { DistanceDatePipe } from '../../../../shared/pipes/date-time-pipe';
import { MenuItemDirective, MenuDirective, MenuTriggerDirective, ContextMenuTriggerDirective } from '../../../../shared/directives/cdk-menu-custom';
import { ImageSrcDirective } from '../../../../shared/directives/image-src';

@Component({
  standalone: true,
  selector: 'app-playlist-card',
  templateUrl: './playlist-card.component.html',
  styleUrls: ['./playlist-card.component.scss'],
  imports: [Tooltip, TranslocoDirective, RouterLink, ImageSrcDirective, Button, ContextMenuTriggerDirective,
    MenuTriggerDirective, MenuDirective, MenuItemDirective, DistanceDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'group/playlist relative block min-w-0' }
})
export class PlaylistCardComponent {
  readonly playlist = input.required<Playlist>();
  readonly editable = input(false);
  readonly MediaVisibility = MediaVisibility;
  readonly addAllToPlaylist = output<Playlist>();
  readonly openSettings = output<Playlist>();
  readonly delete = output<Playlist>();

  readonly image = computed(() => {
    const playlist = this.playlist();
    return playlist.thumbnail ?? playlist.thumbnailMedia?.backdrop ?? null;
  });

  readonly tint = computed(() => {
    const playlist = this.playlist();
    return toHexColor(playlist.thumbnail?.color ?? playlist.thumbnailMedia?.backdrop?.color);
  });

  onAddAllToPlaylist(playlist: Playlist): void {
    this.addAllToPlaylist.emit(playlist);
  }

  onOpenSettings(playlist: Playlist): void {
    this.openSettings.emit(playlist);
  }

  onDelete(playlist: Playlist): void {
    this.delete.emit(playlist);
  }
}
