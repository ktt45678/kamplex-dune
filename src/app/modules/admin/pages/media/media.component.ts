import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, Renderer2, Inject, OnDestroy, DOCUMENT, computed, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslocoService, TranslocoDirective } from '@jsverse/transloco';
import { DialogService } from 'ashen-ui/dialog';
import { Table, TableLoadEvent, TableColumn, TableCellDef } from 'ashen-ui/table';
import { Menu, MenuItem, MenuSeparator, MenuTrigger } from 'ashen-ui/menu';
import { Button } from 'ashen-ui/button';
import { Tooltip } from 'ashen-ui/tooltip';
import { Paginator, PaginatorReport } from 'ashen-ui/paginator';
import { InputText } from 'ashen-ui/input-text';
import { take, merge, of, takeUntil, tap } from 'rxjs';

import { DestroyService, MediaService, QueueUploadService } from '../../../../core/services';
import { WsService } from '../../../../shared/modules/ws';
import { Media, MediaDetails, Paginated } from '../../../../core/models';
import { OffsetPageMediaDto } from '../../../../core/dto/media';
import { MediaChange } from '../../../../core/interfaces/ws';
import { CreateMediaComponent } from '../../dialogs/create-media';
import { ConfigureMediaComponent } from '../../dialogs/configure-media';
import { MediaPStatus, MediaSourceStatus, MediaType, SocketMessage, SocketRoom } from '../../../../core/enums';
import { AddVideoComponent } from '../../dialogs/add-video';
import { AddSubtitleComponent } from '../../dialogs/add-subtitle';
import { AddSourceComponent } from '../../dialogs/add-source';
import { translocoEscape } from '../../../../core/utils';
import { TimePipe, ShortDatePipe } from '../../../../shared/pipes/date-time-pipe';
import { ErrorStateComponent } from '../../../../shared/components/error-state';
import { ImageSrcDirective } from '../../../../shared/directives/image-src';
import { withoutErrorToast } from '../../../../core/tokens';

@Component({
  standalone: true,
  selector: 'app-media',
  templateUrl: './media.component.html',
  styleUrls: ['./media.component.scss'],
  imports: [ErrorStateComponent, TranslocoDirective, InputText, Button, Table, TableColumn, TableCellDef,
    ImageSrcDirective, Tooltip, Menu, MenuItem, MenuSeparator, MenuTrigger, ShortDatePipe, TimePipe, Paginator,
    PaginatorReport],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [DestroyService]
})
export class MediaComponent implements OnInit, OnDestroy {
  MediaType = MediaType;
  MediaPStatus = MediaPStatus;
  MediaSourceStatus = MediaSourceStatus;

  loadingMediaList: boolean = false;
  rowsPerPage: number = 10;
  searchQuery: string = '';
  currentMenuMedia = signal<Media | undefined>(undefined);
  movieUploadDisabled = computed(() => {
    const media = this.currentMenuMedia();
    return !!media &&
      (media.movie.status !== MediaSourceStatus.PENDING || this.queueUploadService.activeUploadIds().has(media._id));
  });
  mediaList?: Paginated<Media>;
  cachedMediaDetails?: MediaDetails;
  private lastEvent?: TableLoadEvent;

  loadFailed = false;

  constructor(@Inject(DOCUMENT) private document: Document, private ref: ChangeDetectorRef, private renderer: Renderer2,
    private route: ActivatedRoute, private router: Router, public dialogService: DialogService,
    private mediaService: MediaService, private queueUploadService: QueueUploadService, private wsService: WsService,
    private translocoService: TranslocoService, private destroyService: DestroyService) { }

  ngOnInit(): void {
    this.initSocket();
    this.loadMedia();
  }

  initSocket(): void {
    const connect$ = this.wsService.fromEvent('connect').pipe(tap(() => {
      this.wsService.joinRoom(SocketRoom.ADMIN_MEDIA_LIST);
    }));
    const refreshMedia$ = this.wsService.fromEvent<MediaChange>(SocketMessage.REFRESH_MEDIA).pipe(tap(data => {
      if (!data) return this.loadMedia();
      if (!this.mediaList) return;
      const mediaIndex = this.mediaList.results.findIndex(m => m._id === data.mediaId);
      if (mediaIndex === -1) return;
      this.loadMedia();
    }));
    const saveMovieSource$ = this.wsService.fromEvent<MediaChange>(SocketMessage.SAVE_MOVIE_SOURCE)
      .pipe(tap(data => this.updateMediaStatus(data.mediaId, MediaPStatus.PROCESSING)));
    const addMovieStream$ = this.wsService.fromEvent<MediaChange>(SocketMessage.ADD_MOVIE_STREAM)
      .pipe(tap(data => this.updateMediaStatus(data.mediaId, MediaPStatus.DONE)));
    const saveTVSource$ = this.wsService.fromEvent<MediaChange>(SocketMessage.SAVE_TV_SOURCE)
      .pipe(tap(data => this.updateMediaStatus(data.mediaId, MediaPStatus.PROCESSING)));
    const addTVStream$ = this.wsService.fromEvent<MediaChange>(SocketMessage.ADD_TV_STREAM)
      .pipe(tap(data => this.updateMediaStatus(data.mediaId, MediaPStatus.DONE)));
    merge(connect$, refreshMedia$, saveMovieSource$, addMovieStream$, saveTVSource$, addTVStream$)
      .pipe(takeUntil(this.destroyService)).subscribe();
  }

  updateMediaStatus(id: string, pStatus: MediaPStatus): void {
    if (!this.mediaList) return;
    const mediaIndex = this.mediaList.results.findIndex(m => m._id === id);
    if (mediaIndex === -1) return;
    this.mediaList.results[mediaIndex].pStatus = pStatus;
    this.ref.markForCheck();
  }

  loadMedia(event?: TableLoadEvent): void {
    if (event) this.lastEvent = event;
    const e = this.lastEvent;
    const params: OffsetPageMediaDto = {
      includeHidden: true,
      includeUnprocessed: true,
      page: (e?.page ?? 0) + 1,
      limit: e?.rows ?? this.rowsPerPage,
      sort: e?.sortField ? `${e.sortOrder}(${e.sortField})` : 'desc(createdAt)'
    };
    if (this.searchQuery.length >= 2) params.search = this.searchQuery;
    this.loadingMediaList = true;
    this.mediaService.findPage(params, withoutErrorToast()).subscribe({
      next: (mediaList) => {
        this.mediaList = mediaList;
        this.loadFailed = false;
        this.ref.markForCheck();
      },
      error: () => {
        this.loadFailed = true;
        this.ref.markForCheck();
      }
    }).add(() => {
      this.loadingMediaList = false;
    });
  }

  onSearch(value: string): void {
    this.searchQuery = value;
    this.lastEvent = undefined;
    this.loadMedia();
  }

  findMediaDetails(mediaId: string) {
    if (this.cachedMediaDetails?._id === mediaId)
      return of(this.cachedMediaDetails);
    return this.mediaService.findOne(mediaId).pipe(tap(media => this.cachedMediaDetails = media));
  }

  showCreateMediaDialog(type: string): void {
    const dialogRef = this.dialogService.open(CreateMediaComponent, {
      data: { type },
      width: '1024px',
      panelClass: 'max-h-full',
      bodyClass: 'p-0 overflow-y-hidden'
    });
    dialogRef.afterClosed().pipe(take(1)).subscribe((result: any) => {
      if (!result) return;
      this.loadMedia();
    });
  }

  showConfigureMediaDialog(media: Media): void {
    const dialogRef = this.dialogService.open(ConfigureMediaComponent, {
      data: { ...media },
      fullscreen: true,
      closable: false,
      bodyClass: 'p-0 overflow-y-hidden',
    });
    dialogRef.afterClosed().pipe(take(1)).subscribe((result: any) => {
      if (!result) return;
      this.loadMedia();
    });
  }

  showAddMediaVideoDialog(media: Media): void {
    this.findMediaDetails(media._id).pipe(tap(mediaDetails => {
      this.dialogService.open(AddVideoComponent, {
        data: { ...mediaDetails },
        width: '700px'
      });
    })).subscribe();
  }

  showAddSubtitleDialog(media: Media): void {
    this.findMediaDetails(media._id).pipe(tap(mediaDetails => {
      this.dialogService.open(AddSubtitleComponent, {
        data: { media: { ...mediaDetails } },
        width: '500px',
      });
    })).subscribe();
  }

  showAddSourceDialog(media: Media): void {
    this.findMediaDetails(media._id).pipe(tap(mediaDetails => {
      this.dialogService.open(AddSourceComponent, {
        data: { media: { ...mediaDetails } },
        width: '500px',
      });
    })).subscribe();
  }

  showDeleteMediaDialog(media: Media): void {
    const safeMediaTitle = translocoEscape(media.title).replace(/{/g, '&#123;').replace(/}/g, '&#125;');
    this.dialogService.confirm({
      message: this.translocoService.translate('admin.media.deleteConfirmation', { name: safeMediaTitle }),
      header: this.translocoService.translate('admin.media.deleteConfirmationHeader'),
      icon: 'delete',
      severity: 'error'
    }).subscribe((accepted: boolean) => {
      if (!accepted) return;
      this.removeMedia(media._id);
    })
  }

  removeMedia(id: string): void {
    this.loadingMediaList = true;
    this.mediaService.remove(id).subscribe().add(() => {
      this.loadMedia();
    });
  }

  uploadPoster(media: Media, event: Event) {
    const element = <HTMLInputElement>event.target;
    if (!element.files?.length) return;
    this.renderer.setProperty(element, 'disabled', true);
    this.mediaService.uploadPoster(media._id, element.files[0]).subscribe({
      next: () => this.loadMedia()
    }).add(() => {
      if (this.document.body.contains(element)) {
        this.renderer.setProperty(element, 'disabled', false);
      }
    });
  }

  deletePoster(media: Media, event: Event) {
    const safeMediaTitle = translocoEscape(media.title);
    this.dialogService.confirm({
      message: this.translocoService.translate('admin.media.deletePosterConfirmation', { name: safeMediaTitle }),
      header: this.translocoService.translate('admin.media.deletePosterConfirmationHeader'),
      icon: 'delete',
      severity: 'error'
    }).subscribe((accepted: boolean) => {
      if (!accepted) return;
      const element = <HTMLButtonElement>event.target;
      this.renderer.setProperty(element, 'disabled', true);
      this.mediaService.deletePoster(media._id).subscribe().add(() => {
        this.renderer.setProperty(element, 'disabled', false);
        this.loadMedia();
      });
    })
  }

  uploadBackdrop(media: Media, event: Event) {
    const element = <HTMLInputElement>event.target;
    if (!element.files?.length) return;
    this.renderer.setProperty(element, 'disabled', true);
    this.mediaService.uploadBackdrop(media._id, element.files[0]).subscribe({
      next: () => this.loadMedia()
    }).add(() => {
      if (this.document.body.contains(element)) {
        this.renderer.setProperty(element, 'disabled', false);
      }
    });
  }

  deleteBackdrop(media: Media, event: Event) {
    const safeMediaTitle = translocoEscape(media.title);
    this.dialogService.confirm({
      message: this.translocoService.translate('admin.media.deleteBackdropConfirmation', { name: safeMediaTitle }),
      header: this.translocoService.translate('admin.media.deleteBackdropConfirmationHeader'),
      icon: 'delete',
      severity: 'error'
    }).subscribe((accepted: boolean) => {
      if (!accepted) return;
      const element = <HTMLButtonElement>event.target;
      this.renderer.setProperty(element, 'disabled', true);
      this.mediaService.deleteBackdrop(media._id).subscribe().add(() => {
        this.renderer.setProperty(element, 'disabled', false);
        this.loadMedia();
      });
    })
  }

  ngOnDestroy(): void {
    this.wsService.leaveRoom(SocketRoom.ADMIN_MEDIA_LIST);
  }

}
