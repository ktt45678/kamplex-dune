import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit, Renderer2 } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DialogService } from 'ashen-ui/dialog';
import { TableStyle } from 'ashen-ui/table';
import { SelectButton, SelectOption } from 'ashen-ui/select-button';
import { Tooltip } from 'ashen-ui/tooltip';
import { Button } from 'ashen-ui/button';
import { TranslocoService, TranslocoDirective } from '@jsverse/transloco';
import { LazyLoadImageModule } from 'ng-lazyload-image';
import { InfiniteScrollDirective } from 'ngx-infinite-scroll';
import { take, takeUntil } from 'rxjs';

import { CursorPaginated, Playlist, UserDetails } from '../../../../core/models';
import { AuthService, DestroyService, PlaylistsService } from '../../../../core/services';
import { translocoEscape } from '../../../../core/utils';
import { MediaVisibility } from '../../../../core/enums';
import { AddAllToPlaylistComponent } from '../../../../shared/dialogs/add-all-to-playlist';
import { PlaylistSettingsComponent } from '../../../../shared/dialogs/playlist-settings';
import { ThumbhashUrlPipe } from '../../../../shared/pipes/placeholder-pipe/thumbhash-url/thumbhash-url.pipe';
import { DateAltPipe } from '../../../../shared/pipes/date-time-pipe/date-alt/date-alt.pipe';
import { MenuItemDirective } from '../../../../shared/directives/cdk-menu-custom/menu-item/menu-item.directive';
import { MenuDirective } from '../../../../shared/directives/cdk-menu-custom/menu/menu.directive';
import { MenuTriggerDirective } from '../../../../shared/directives/cdk-menu-custom/menu-trigger/menu-trigger.directive';
import { PlaylistCardComponent } from '../../components/playlist-card';
import { SkeletonComponent } from '../../../../shared/components/skeleton/skeleton.component';
import { CreatePlaylistComponent } from '../../dialogs/create-playlist';

@Component({
  standalone: true,
  selector: 'app-playlists',
  templateUrl: './playlists.component.html',
  styleUrls: ['./playlists.component.scss'],
  imports: [TranslocoDirective, Button, SelectButton, SelectOption, InfiniteScrollDirective, PlaylistCardComponent, SkeletonComponent, TableStyle, LazyLoadImageModule, Tooltip, RouterLink, MenuTriggerDirective, MenuDirective, MenuItemDirective, DecimalPipe, DateAltPipe, ThumbhashUrlPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [PlaylistsService, DestroyService]
})
export class PlaylistsComponent implements OnInit, OnDestroy {
  MediaVisibility = MediaVisibility;
  loadingPlaylists: boolean = false;
  loadingMorePlaylists: boolean = false;
  playlistLimit: number = 30;
  skeletonArray: Array<any>;
  currentUser!: UserDetails | null;
  playlistList?: CursorPaginated<Playlist>;
  listViewMode: 1 | 2 = 1;
  userId: string | null = null;

  constructor(private ref: ChangeDetectorRef,
    private route: ActivatedRoute, private router: Router, private dialogService: DialogService,
    private translocoService: TranslocoService, private authService: AuthService,
    private playlistsService: PlaylistsService, private destroyService: DestroyService) {
    this.skeletonArray = new Array(this.playlistLimit);
  }

  ngOnInit(): void {
    this.route.parent?.paramMap.pipe(takeUntil(this.destroyService)).subscribe(params => {
      this.userId = params.get('id');
      this.loadPlaylists(true);
    });
    this.authService.currentUser$.pipe(takeUntil(this.destroyService)).subscribe(user => {
      this.currentUser = user;
      this.ref.markForCheck();
    });
  }

  loadPlaylists(resetList?: boolean, pageToken?: string): void {
    if (resetList)
      this.loadingPlaylists = true;
    else
      this.loadingMorePlaylists = true;
    const sort = 'desc(_id)';
    this.playlistsService.findPage({
      pageToken: pageToken,
      sort: sort,
      limit: this.playlistLimit,
      author: this.userId
    }).subscribe(newList => {
      this.appendPlaylists(newList);
    }).add(() => {
      if (resetList)
        this.loadingPlaylists = false;
      else
        this.loadingMorePlaylists = false;
      this.ref.markForCheck();
    });
  }

  appendPlaylists(newList: CursorPaginated<Playlist>, resetList?: boolean): void {
    if (!this.playlistList || resetList) {
      this.playlistList = newList;
      return;
    }
    this.playlistList = {
      hasNextPage: newList.hasNextPage,
      nextPageToken: newList.nextPageToken,
      prevPageToken: newList.prevPageToken,
      totalResults: newList.totalResults,
      results: [...this.playlistList.results, ...newList.results]
    };
  }

  onScroll(): void {
    if (!this.playlistList || !this.playlistList.hasNextPage) return;
    this.loadPlaylists(false, this.playlistList.nextPageToken);
  }

  showCreatePlaylistDialog() {
    const dialogRef = this.dialogService.open(CreatePlaylistComponent, {
      width: '500px',
    });
    dialogRef.afterClosed().pipe(take(1)).subscribe((result: any) => {
      if (!result || !this.playlistList) return;
      this.playlistList.results.unshift({
        _id: result._id,
        name: result.name,
        itemCount: result.itemCount,
        visibility: result.visibility,
        createdAt: result.createdAt,
        updatedAt: result.updatedAt
      });
      this.ref.markForCheck();
    });
  }

  showAddAllToPlaylistDialog(playlist: Playlist) {
    if (!this.currentUser) {
      this.router.navigate(['/sign-in'], { queryParams: { continue: this.router.url } });
      return;
    }
    this.dialogService.open(AddAllToPlaylistComponent, {
      data: { ...playlist },
      header: this.translocoService.translate('media.playlists.addAllToPlaylists'),
      width: '320px',
    });
  }

  showPlaylistSettingsDialog(playlist: Playlist, playlistCard?: PlaylistCardComponent) {
    const dialogRef = this.dialogService.open(PlaylistSettingsComponent, {
      data: { ...playlist },
      header: this.translocoService.translate('media.playlists.settings'),
      width: '720px',
    });
    dialogRef.afterClosed().pipe(take(1)).subscribe((updatedPlaylist: any) => {
      if (!updatedPlaylist) return;
      Object.assign(playlist, {
        _id: updatedPlaylist._id,
        name: updatedPlaylist.name,
        thumbnailUrl: updatedPlaylist.thumbnailUrl,
        thumbnailThumbnailUrl: updatedPlaylist.thumbnailThumbnailUrl,
        smallThumbnailUrl: updatedPlaylist.smallThumbnailUrl,
        fullThumbnailUrl: updatedPlaylist.fullThumbnailUrl,
        thumbnailColor: updatedPlaylist.thumbnailColor,
        thumbnailMedia: updatedPlaylist.thumbnailMedia && { ...updatedPlaylist.thumbnailMedia },
        itemCount: updatedPlaylist.itemCount,
        visibility: updatedPlaylist.visibility,
        createdAt: updatedPlaylist.createdAt,
        updatedAt: updatedPlaylist.updatedAt
      });
      this.ref.markForCheck();
      playlistCard?.ref.markForCheck();
    });
  }

  showDeletePlaylistDialog(playlist: Playlist): void {
    const safePlaylistName = translocoEscape(playlist.name);
    this.dialogService.confirm({
      message: this.translocoService.translate('users.playlist.deleteConfirmation', { name: safePlaylistName }),
      header: this.translocoService.translate('users.playlist.deleteConfirmationHeader'),
      icon: 'delete',
      severity: 'error'
    }).pipe(take(1)).subscribe(confirmed => {
      if (confirmed) this.deletePlaylist(playlist);
    });
  }

  deletePlaylist(playlist: Playlist) {
    this.playlistsService.remove(playlist._id).subscribe(() => {
      if (!this.playlistList) return;
      const playlistIndex = this.playlistList.results.findIndex(p => p._id === playlist._id);
      this.playlistList.results.splice(playlistIndex, 1);
      this.ref.markForCheck();
    });
  }

  ngOnDestroy(): void {
  }
}
