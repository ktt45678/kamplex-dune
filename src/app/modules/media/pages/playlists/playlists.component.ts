import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, linkedSignal, signal, untracked } from '@angular/core';
import { rxResource, takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { Button } from 'ashen-ui/button';
import { DialogService } from 'ashen-ui/dialog';
import { Tooltip } from 'ashen-ui/tooltip';
import { InfiniteScrollDirective } from 'ngx-infinite-scroll';
import { catchError, concatMap, EMPTY, filter, map, Subject, take } from 'rxjs';

import { MediaType, MediaVisibility } from '../../../../core/enums';
import { UpdatePlaylistItemDto } from '../../../../core/dto/playlists';
import { CursorPagePlaylistItems, Media, Playlist, PlaylistDetails } from '../../../../core/models';
import { AuthService, PlaylistsService, SeoService } from '../../../../core/services';
import { toHexColor, translocoEscape } from '../../../../core/utils';
import { createCursorPaginationList } from '../../../../core/utils/cursor-pagination-list';
import { AddAllToPlaylistComponent } from '../../../../shared/dialogs/add-all-to-playlist';
import { AddToPlaylistComponent } from '../../../../shared/dialogs/add-to-playlist';
import { PlaylistSettingsComponent } from '../../../../shared/dialogs/playlist-settings';
import { MenuItemDirective, MenuDirective, MenuTriggerDirective } from '../../../../shared/directives/cdk-menu-custom';
import { TimePipe } from '../../../../shared/pipes/date-time-pipe';
import { ErrorStateComponent } from '../../../../shared/components/error-state';
import { isNotFoundError } from '../../../../core/utils/http-error';
import { ImageSrcDirective } from '../../../../shared/directives/image-src';
import { withoutErrorToast } from '../../../../core/tokens';

type Item = CursorPagePlaylistItems['results'][number];
type Reorder = { itemId: string; dto: UpdatePlaylistItemDto };

@Component({
  standalone: true,
  selector: 'app-playlists',
  templateUrl: './playlists.component.html',
  styleUrls: ['./playlists.component.scss'],
  imports: [Tooltip, ErrorStateComponent, TranslocoDirective, RouterLink, ImageSrcDirective, InfiniteScrollDirective,
    CdkDropList, CdkDrag, CdkDragHandle, Button, MenuTriggerDirective, MenuDirective, MenuItemDirective, TimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [PlaylistsService]
})
export class PlaylistsComponent {
  private readonly pageSize = 30;

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly authService = inject(AuthService);
  private readonly dialogService = inject(DialogService);
  private readonly translocoService = inject(TranslocoService);
  private readonly playlistsService = inject(PlaylistsService);
  private readonly seoService = inject(SeoService);

  readonly MediaType = MediaType;
  readonly MediaVisibility = MediaVisibility;
  readonly skeletonRows = [1, 2, 3, 4, 5, 6];
  readonly activeMenuItem = signal<Item | null>(null);

  private readonly playlistId = toSignal(this.route.paramMap.pipe(map(params => params.get('id') ?? undefined)));
  private readonly currentUserId = toSignal(this.authService.currentUser$.pipe(map(user => user?._id)));

  private readonly playlistResource = rxResource({
    params: () => this.playlistId(),
    stream: ({ params }) => this.playlistsService.findOne(params, withoutErrorToast())
  });
  readonly playlist = linkedSignal(() => this.playlistResource.hasValue() ? this.playlistResource.value() : undefined);
  readonly loading = this.playlistResource.isLoading;
  readonly failed = computed(() => !!this.playlistResource.error());
  readonly notFound = computed(() => isNotFoundError(this.playlistResource.error()));

  readonly list = createCursorPaginationList<Item>(pageToken => this.playlistsService.findPageItems(untracked(this.playlistId)!,
    {
      sort: 'asc(position)',
      limit: this.pageSize,
      pageToken
    }, pageToken ? undefined : withoutErrorToast()), item => item._id);

  readonly canEdit = computed(() => {
    const authorId = this.playlist()?.author._id;
    return !!authorId && authorId === this.currentUserId();
  });

  readonly firstPlayable = computed(() => this.list.items().find(item => item.media)?.media ?? null);
  readonly thumbnail = computed(() => {
    const playlist = this.playlist();
    return playlist?.thumbnail ?? playlist?.thumbnailMedia?.backdrop ??
      this.list.items().find(item => item.media?.backdrop)?.media?.backdrop ?? null;
  });
  readonly tint = computed(() => {
    const playlist = this.playlist();
    return toHexColor(playlist?.thumbnail?.color ?? playlist?.thumbnailMedia?.backdrop?.color);
  });

  // Runs one at a time, each move applies to the previous order
  private readonly reorders = new Subject<Reorder>();

  constructor() {
    effect(() => {
      this.playlistId() && untracked(() => this.list.reload());
    });
    effect(() => {
      const playlist = this.playlist();
      if (!playlist) return;
      untracked(() => this.seoService.set({
        title: playlist.name,
        description: playlist.description || this.translocoService.translate('seo.playlist', { name: playlist.name }),
        image: playlist.thumbnailUrl,
        imageAlt: playlist.thumbnailUrl && playlist.name
      }));
    });
    this.reorders.pipe(
      concatMap(({ itemId, dto }) => this.playlistsService.reorderItem(this.playlistId()!, itemId, dto).pipe(
        // The error interceptor shows the toast, the list goes back to the saved order
        catchError(() => {
          this.list.reload();
          return EMPTY;
        })
      )),
      takeUntilDestroyed()
    ).subscribe();
  }

  drop(event: CdkDragDrop<unknown>): void {
    this.move(event.previousIndex, event.currentIndex);
  }

  move(from: number, to: number): void {
    const items = this.list.items();
    if (from === to || !items[from] || !items[to]) return;
    const reordered = [...items];
    moveItemInArray(reordered, from, to);
    this.list.update(() => reordered);
    this.reorders.next({
      itemId: items[from]._id,
      dto: { reorderType: to > from ? 1 : -1, reorderInsertTo: items[to]._id }
    });
  }

  remove(item: Item): void {
    const playlistId = this.playlistId();
    if (!playlistId) return;
    this.playlistsService.removePlaylistItem(playlistId,
      { itemId: item._id }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
        this.list.update(items => items.filter(i => i._id !== item._id));
        this.playlist.update(playlist => playlist && { ...playlist, itemCount: Math.max(0, playlist.itemCount - 1) });
      });
  }

  addToPlaylist(media: Media): void {
    if (!this.requireSignIn()) return;
    this.dialogService.open(AddToPlaylistComponent, {
      data: { ...media },
      header: this.translocoService.translate('media.playlists.addToPlaylists'),
      width: '320px'
    });
  }

  addAllToPlaylist(playlist: Playlist): void {
    if (!this.requireSignIn()) return;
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
      updated && this.playlist.update(current => current && { ...current, ...updated });
    });
  }

  confirmDelete(playlist: PlaylistDetails): void {
    this.dialogService.confirm({
      header: this.translocoService.translate('media.playlists.deleteConfirmationHeader'),
      message: this.translocoService.translate('media.playlists.deleteConfirmation', {
        name: translocoEscape(playlist.name)
      }),
      icon: 'delete',
      severity: 'error'
    }).pipe(take(1), filter(Boolean), concatMap(() => this.playlistsService.remove(playlist._id)))
      .subscribe(() => this.router.navigate(['/users', playlist.author._id, 'playlists']));
  }

  private requireSignIn(): boolean {
    if (this.authService.currentUser) return true;
    this.router.navigate(['/sign-in'], { queryParams: { continue: this.router.url } });
    return false;
  }
}
