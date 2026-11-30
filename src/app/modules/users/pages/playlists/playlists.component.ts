import { ChangeDetectionStrategy, Component, effect, inject, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { DialogService } from 'ashen-ui/dialog';
import { Button } from 'ashen-ui/button';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { InfiniteScrollDirective } from 'ngx-infinite-scroll';
import { take } from 'rxjs';

import { Playlist } from '../../../../core/models';
import { PlaylistsService } from '../../../../core/services';
import { translocoEscape } from '../../../../core/utils';
import { AddAllToPlaylistComponent } from '../../../../shared/dialogs/add-all-to-playlist';
import { PlaylistSettingsComponent } from '../../../../shared/dialogs/playlist-settings';
import { PlaylistCardComponent } from '../../components/playlist-card';
import { LibraryStatusComponent } from '../../components/library-status';
import { LoadingMoreComponent } from '../../components/loading-more';
import { CreatePlaylistComponent } from '../../dialogs/create-playlist';
import { LibraryDialogsService, UsersStateService } from '../../services';
import { createCursorPaginationList } from '../../../../core/utils/cursor-pagination-list';
import { withoutErrorToast } from '../../../../core/tokens';

@Component({
  standalone: true,
  selector: 'app-playlists',
  templateUrl: './playlists.component.html',
  styleUrls: ['./playlists.component.scss'],
  imports: [TranslocoDirective, Button, InfiniteScrollDirective, PlaylistCardComponent, LibraryStatusComponent,
    LoadingMoreComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [PlaylistsService]
})
export class PlaylistsComponent {
  private readonly pageSize = 30;

  private readonly router = inject(Router);
  private readonly dialogService = inject(DialogService);
  private readonly translocoService = inject(TranslocoService);
  private readonly playlistsService = inject(PlaylistsService);
  private readonly libraryDialogs = inject(LibraryDialogsService);
  private readonly usersStateService = inject(UsersStateService);

  readonly user = this.usersStateService.user;
  readonly isOwnProfile = this.usersStateService.isOwnProfile;

  readonly list = createCursorPaginationList<Playlist>(pageToken => this.playlistsService.findPage({
    author: untracked(this.user)?._id,
    sort: 'desc(updatedAt)',
    limit: this.pageSize,
    pageToken
  }, pageToken ? undefined : withoutErrorToast()));

  constructor() {
    effect(() => {
      const userId = this.user()?._id;
      userId && untracked(() => this.list.reload());
    });
  }

  create(): void {
    this.dialogService.open<CreatePlaylistComponent, Playlist>(CreatePlaylistComponent, { width: '500px' })
      .afterClosed().pipe(take(1))
      .subscribe(playlist => playlist && this.list.update(items => [playlist, ...items]));
  }

  addAllToPlaylist(playlist: Playlist): void {
    if (!this.usersStateService.currentUser()) {
      this.router.navigate(['/sign-in'], { queryParams: { continue: this.router.url } });
      return;
    }
    this.dialogService.open(AddAllToPlaylistComponent, {
      data: { ...playlist },
      header: this.translocoService.translate('media.playlists.addAllToPlaylists'),
      width: '320px'
    });
  }

  openSettings(playlist: Playlist): void {
    this.dialogService.open<PlaylistSettingsComponent, Playlist>(PlaylistSettingsComponent, {
      data: { ...playlist },
      header: this.translocoService.translate('media.playlists.settings'),
      width: '720px'
    }).afterClosed().pipe(take(1)).subscribe(updated => {
      if (!updated) return;
      this.list.update(items => items.map(p => p._id === playlist._id ? { ...p, ...updated } : p));
    });
  }

  confirmDelete(playlist: Playlist): void {
    const header = this.translocoService.translate('users.playlist.deleteConfirmationHeader');
    const message = this.translocoService.translate('users.playlist.deleteConfirmation',
      { name: translocoEscape(playlist.name) });
    this.libraryDialogs.confirmDelete(header, message).subscribe(confirmed => {
      if (!confirmed) return;
      this.playlistsService.remove(playlist._id)
        .subscribe(() => this.list.update(items => items.filter(p => p._id !== playlist._id)));
    });
  }
}
