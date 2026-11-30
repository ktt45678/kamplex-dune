import { Component, OnInit, ChangeDetectionStrategy, OnDestroy, ChangeDetectorRef, ViewChild, ElementRef, Injector, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { Location, DecimalPipe } from '@angular/common';
import { BreakpointObserver } from '@angular/cdk/layout';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslocoService, TranslocoDirective } from '@jsverse/transloco';
import { DialogService } from 'ashen-ui/dialog';
import { Button } from 'ashen-ui/button';
import { Observable, Subscription, catchError, combineLatest, filter, first, interval, map, of, switchMap, takeUntil, timer } from 'rxjs';

import { UpdateWatchTimeDto } from '../../../../core/dto/history';
import { AuthService, MediaService, HistoryService, PlaylistsService, RatingsService, DestroyService } from '../../../../core/services';
import { CursorPaginated, Media, MediaDetails, MediaStream, Rating, TVEpisode, UserDetails } from '../../../../core/models';
import { VideoPlayerComponent } from '../../../../shared/components/video-player';
import { AddToPlaylistComponent } from '../../../../shared/dialogs/add-to-playlist';
import { ShareMediaLinkComponent, SharingOption } from '../../../../shared/dialogs/share-media-link';
import { MediaBreakpoints, MediaType } from '../../../../core/enums';
import { MediaSeoService } from '../../services/media-seo.service';
import { findResumeState, ResumeState, toHexColor } from '../../../../core/utils';
import { ShortDatePipe, TimePipe } from '../../../../shared/pipes/date-time-pipe';
import { MediaListComponent } from '../../../../shared/components/media-list';
import { EpisodeRowComponent } from '../../../../shared/components/episode-row';
import { RatingInputComponent } from '../../../../shared/components/rating-input';
import { PosterCardComponent } from '../../../../shared/components/poster-card';
import { SectionHeadComponent } from '../../../../shared/components/section-head';
import { PlaylistQueueComponent } from '../../components/playlist-queue/playlist-queue.component';
import { SelectButton, SelectOption } from 'ashen-ui/select-button';
import { PlaylistQueueService } from '../../services/playlist-queue.service';
import { ErrorStateComponent } from '../../../../shared/components/error-state';
import { isNotFoundError } from '../../../../core/utils/http-error';
import { ImageSrcDirective } from '../../../../shared/directives/image-src';
import { withoutErrorToast } from '../../../../core/tokens';

@Component({
  standalone: true,
  selector: 'app-watch',
  templateUrl: './watch.component.html',
  styleUrl: './watch.component.scss',
  imports: [ErrorStateComponent, TranslocoDirective, VideoPlayerComponent, Button, ImageSrcDirective, RouterLink,
    EpisodeRowComponent, RatingInputComponent, PosterCardComponent, SectionHeadComponent, MediaListComponent,
    PlaylistQueueComponent, SelectButton, SelectOption, DecimalPipe, ShortDatePipe, TimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [HistoryService, RatingsService, DestroyService, PlaylistsService, PlaylistQueueService]
})
export class WatchComponent implements OnInit, OnDestroy {
  @ViewChild('videoPlayer') videoPlayer?: VideoPlayerComponent;
  private readonly injector = inject(Injector);
  private readonly episodeList = viewChild<ElementRef<HTMLElement>>('episodeList');
  MediaType = MediaType;
  loading = signal(false);
  loadingMoreRelatedMedia = signal(false);
  currentUser = signal<UserDetails | null>(null);
  playerPreviewThumbnail = signal<string | undefined>(undefined);
  media = signal<MediaDetails | undefined>(undefined);
  relatedMediaList = signal<CursorPaginated<Media> | undefined>(undefined);
  episodes = signal<TVEpisode[] | undefined>(undefined);
  streams = signal<MediaStream | undefined>(undefined);
  userRating = signal<Rating | undefined>(undefined);
  initPlayTime = signal(0);
  ratingAverage = signal(0);
  ratingScore = signal(0);
  ratingCount = signal(0);
  readonly tint = computed(() => {
    const media = this.media();
    return media ? toHexColor(media.backdrop?.color ?? media.poster?.color) : undefined;
  });
  autoNext = signal(false);
  canFitWindow = signal(true);
  fitWindow = signal(false);
  loadingRating = signal(false);
  episodeIndex = signal(-1);
  prevEpIndex = signal(-1);
  nextEpIndex = signal(-1);
  readonly queue = inject(PlaylistQueueService);
  readonly listId = this.queue.listId;
  readonly panel = signal<'queue' | 'episodes'>('queue');
  readonly canRequestNext = computed(() => this.nextEpIndex() > -1 || !!this.queue.next());
  readonly canRequestPrevious = computed(() => this.prevEpIndex() > -1 || !!this.queue.previous());
  relatedMediaLimit: number = 20;
  watchTimeUpdateSub?: Subscription;
  serverWatchTimeUpdateSub?: Subscription;

  readonly watchError = signal<'error' | 'not-found' | null>(null);
  private watchSub?: Subscription;

  constructor(private ref: ChangeDetectorRef, private mediaSeo: MediaSeoService, private location: Location,
    private breakpointObserver: BreakpointObserver, private dialogService: DialogService,
    private authService: AuthService, private mediaService: MediaService, private historyService: HistoryService,
    private ratingsService: RatingsService, private route: ActivatedRoute, readonly router: Router,
    private translocoService: TranslocoService, private destroyService: DestroyService) { }

  ngOnInit(): void {
    this.initWatch();
    this.initWatchTimeUpdater();
    this.authService.currentUser$.pipe(takeUntil(this.destroyService)).subscribe(user => {
      this.currentUser.set(user);
      this.initServerWatchTimeUpdater();
      this.ref.markForCheck();
    });
    this.breakpointObserver.observe(MediaBreakpoints.MEDIUM_2).pipe(takeUntil(this.destroyService)).subscribe(state => {
      this.canFitWindow.set(state.matches);
      this.ref.markForCheck();
    });
  }

  retryWatch(): void {
    this.watchError.set(null);
    this.initWatch();
  }

  private showWatchError(error: unknown): void {
    this.watchError.set(isNotFoundError(error) ? 'not-found' : 'error');
    this.loading.set(false);
    this.ref.markForCheck();
  }

  initWatch(): void {
    this.watchSub?.unsubscribe();
    this.watchSub = combineLatest([this.route.paramMap, this.route.queryParamMap]).pipe(
      map(([params, queryParams]) => ({
        id: params.get('id'),
        epNumber: queryParams.get('ep'),
        time: Number(queryParams.get('t')),
        list: queryParams.get('list')
      })),
      filter((params): params is { id: string, epNumber: string | null, time: number,
        list: string | null } => params.id !== null),
      switchMap(params => {
        // Unset current source and start loading
        this.watchError.set(null);
        this.streams.set(undefined);
        this.initPlayTime.set(params.time);
        this.loading.set(true);
        this.ref.markForCheck();
        if (params.id === this.media()?._id) return of(this.media()!).pipe(map(media => ({ media, params })));
        const mediaId = params.id.split('-')[0];
        return this.mediaService.findOne(mediaId, { appendToResponse: 'inCollections' }, withoutErrorToast())
          .pipe(map(media => ({ media, params })));
      }),
      switchMap(({ media, params }) => this.findQueueStart(media, params).pipe(map(start => ({
        media,
        params,
        start
      })))),
      takeUntil(this.destroyService)
    ).subscribe({
      next: ({ media, params, start }) => {
        if (this.media()?._id !== media._id) {
          this.userRating.set(undefined);
          this.findMediaRating(media);
        }
        start?.time && this.initPlayTime.set(start.time);
        // Assign media
        this.media.set(media);
        this.ratingCount.set(media.ratingCount);
        this.ratingScore.set(media.ratingScore);
        this.ratingAverage.set(media.ratingAverage);
        // Find relasted media list
        this.findRelatedMedia(true);
        // Start watching
        if (media.type === MediaType.MOVIE) {
          const replacedUrlParams = new URLSearchParams({ ...this.route.snapshot.queryParams }).toString();
          // Keep the router's history state to restore the scroll position on Back
          this.location.replaceState('/watch/' + media._id + '-' + media.slug.substring(0, 100), replacedUrlParams,
            this.location.getState());
          this.episodes.set(undefined);
          this.findPrevAndNextEpisodes([], 0);
          this.watchMovie(media);
        } else if (media.type === MediaType.TV) {
          if (!media.tv.episodes.length) {
            this.loading.set(false);
            return;
          }
          this.episodes.set(media.tv.episodes);
          // Play first episode by default
          if (!params.epNumber) {
            const ep = start?.epNumber ?? media.tv.episodes[0].epNumber;
            const replacedUrlParams = new URLSearchParams({ ...this.route.snapshot.queryParams,
              ep: ep.toString() }).toString();
            this.location.replaceState('/watch/' + media._id + '-' + media.slug.substring(0, 100), replacedUrlParams,
              this.location.getState());
            this.watchTVEpisode(media, ep);
            this.loading.set(false);
            this.ref.markForCheck();
            return;
          }
          this.watchTVEpisode(media, params.epNumber);
        }
        this.loading.set(false);
        this.ref.markForCheck();
      },
      error: error => this.showWatchError(error)
    });
  }

  private findQueueStart(media: MediaDetails,
    params: { epNumber: string | null, time: number, list: string | null }): Observable<ResumeState | undefined> {
    if (!params.list || params.epNumber || params.time || !this.authService.currentUser) return of(undefined);
    return this.historyService.findMediaProgress(media._id).pipe(
      map(progress => findResumeState(media, progress.episodes ?? (progress.progress ? [progress.progress] : []))),
      catchError(() => of(undefined))
    );
  }

  initWatchTimeUpdater(): void {
    if (this.watchTimeUpdateSub && !this.watchTimeUpdateSub.closed)
      this.watchTimeUpdateSub.unsubscribe();
    this.watchTimeUpdateSub = interval(2000).subscribe(() => {
      this.updateLocalWatchTime();
    });
  }

  initServerWatchTimeUpdater(): void {
    if (this.currentUser()) {
      if (this.currentUser()!.settings?.history.paused) {
        this.watchTimeUpdateSub?.unsubscribe();
        return
      };
      if (this.serverWatchTimeUpdateSub && !this.serverWatchTimeUpdateSub.closed)
        this.serverWatchTimeUpdateSub.unsubscribe();
      this.serverWatchTimeUpdateSub = timer(5000, 60000).subscribe(() => {
        this.updateWatchTimeToServer();
      });
    }
  }

  updateLocalWatchTime() {
    if (!this.loading() && this.media() && this.videoPlayer?.player) {
      const updateWatchTimeDto: UpdateWatchTimeDto = {
        media: this.media()!._id,
        time: ~~(this.videoPlayer.player()?.currentTime || 0)
      };
      if (this.streams()?.episode)
        updateWatchTimeDto.episode = this.streams()!.episode!._id;
      this.historyService.updateLocal(updateWatchTimeDto);
    }
  }

  updateWatchTimeToServer() {
    if (!this.currentUser() || this.loading()) return;
    this.historyService.updateToServer();
  }

  watchMovie(media: MediaDetails): void {
    this.mediaSeo.setWatch(media, media.title);
    this.mediaService.findMovieStreams(media._id, {}, withoutErrorToast()).subscribe({
      next: movieStreams => {
        this.streams.set(movieStreams);
        this.ref.markForCheck();
      },
      error: error => this.showWatchError(error)
    });
  }

  watchTVEpisode(media: MediaDetails, epNumber: string | number): void {
    epNumber = Number(epNumber);
    if (this.media() && media._id === this.media()!._id && this.streams()?.episode
      && this.streams()!.episode!.epNumber === epNumber) return;
    const ep = epNumber;
    this.translocoService.selectTranslation('media').pipe(first()).subscribe(t => {
      this.mediaSeo.setWatch(media, `${media.title} ${t['episode.episodePrefix']} ${ep}`, ep);
    });
    this.findPrevAndNextEpisodes(media.tv.episodes, epNumber);
    this.mediaService.findTVStreams(media._id, epNumber, {}, withoutErrorToast()).subscribe({
      next: episodeStreams => {
        this.streams.set(episodeStreams);
        this.ref.markForCheck();
        this.scrollCurrentEpisodeIntoView();
      },
      error: error => this.showWatchError(error)
    });
  }

  findPrevAndNextEpisodes(episodes: TVEpisode[], epNumber: number): void {
    // Neighbours by list position: episode numbers can have gaps
    const index = episodes.findIndex(e => e.epNumber === epNumber);
    this.episodeIndex.set(index);
    this.prevEpIndex.set(index > 0 ? index - 1 : -1);
    this.nextEpIndex.set(index > -1 && index < episodes.length - 1 ? index + 1 : -1);
  }

  private scrollCurrentEpisodeIntoView(): void {
    afterNextRender(() => {
      const list = this.episodeList()?.nativeElement;
      const current = list?.querySelector<HTMLElement>('[aria-current]');
      if (!list || !current) return;
      list.scrollTop = current.offsetTop - list.offsetTop - list.clientHeight / 2 + current.clientHeight / 2;
    }, { injector: this.injector });
  }

  changeEpisode(episodeIndex: number): void {
    if (!this.episodes()) return;
    const ep = this.episodes()![episodeIndex].epNumber;
    const list = this.listId();
    this.router.navigate([], { queryParams: list ? { ep, list } : { ep } });
  }

  private playTitle(media: Media | undefined): void {
    media && this.router.navigate(['/watch', media._id], { queryParams: { list: this.listId() } });
  }

  playQueuePrevious(): void {
    this.playTitle(this.queue.previous());
  }

  playQueueNext(): void {
    this.playTitle(this.queue.next());
  }

  requestNext(): void {
    this.nextEpIndex() > -1 ? this.changeEpisode(this.nextEpIndex()) : this.playQueueNext();
  }

  requestPrevious(): void {
    this.prevEpIndex() > -1 ? this.changeEpisode(this.prevEpIndex()) : this.playQueuePrevious();
  }

  toggleFitWindow(event: boolean): void {
    this.fitWindow.set(event);
  }

  showAddToPlaylistDialog() {
    if (!this.media()) return;
    if (!this.authService.currentUser) {
      this.router.navigate(['/sign-in'], { queryParams: { continue: this.router.url } });
      return;
    }
    this.dialogService.open(AddToPlaylistComponent, {
      data: { ...this.media() },
      header: this.translocoService.translate('media.playlists.addToPlaylists'),
      width: '320px',
    });
  }

  showShareMediaLinkDialog() {
    if (!this.media()) return;
    const currentTimeUrl = new URL(window.location.href);
    currentTimeUrl.searchParams.append('t', Math.trunc(this.videoPlayer?.playerStore().currentTime || 0).toString());
    const sharingOptions: SharingOption[] = [{
      label: this.translocoService.translate('media.sharing.url'),
      content: window.location.href,
      type: 'url'
    }, {
      label: this.translocoService.translate('media.sharing.currentTimeUrl'),
      content: currentTimeUrl.toString(),
      type: 'url'
    }];
    this.dialogService.open(ShareMediaLinkComponent, {
      data: sharingOptions,
      header: this.translocoService.translate('media.sharing.shareMedia'),
      width: '500px',
    });
  }

  findMediaRating(media: MediaDetails): void {
    if (!this.authService.currentUser) return;
    this.ratingsService.findMedia({ media: media._id }).subscribe({
      next: (rating) => {
        if (!rating) return;
        this.userRating.set(rating);
        this.ref.markForCheck();
      }
    });
  }

  onRating(score: number): void {
    if (!this.media() || this.loadingRating()) return;
    this.loadingRating.set(true);
    this.ratingsService.create({ media: this.media()!._id, score }).subscribe({
      next: (rating) => {
        // Update client side rating
        let score = rating.score;
        if (!this.userRating()) {
          this.ratingCount.update(value => value + 1);
        } else {
          score -= this.userRating()!.score;
        }
        this.ratingScore.update(value => value + score);
        this.ratingAverage.set(this.ratingScore() / this.ratingCount());
        this.userRating.set(rating);
        this.ref.markForCheck();
      }
    }).add(() => {
      this.loadingRating.set(false);
    });
  }

  deleteRating(): void {
    if (!this.userRating()) return;
    this.loadingRating.set(true);
    this.ratingsService.remove(this.userRating()!._id).subscribe(() => {
      const oldScore = this.userRating()!.score;
      this.ratingCount.update(value => value - 1);
      this.ratingScore.update(value => value - oldScore);
      this.ratingAverage.set(this.ratingCount() ? this.ratingScore() / this.ratingCount() : 0);
      this.userRating.set(undefined);
      this.ref.markForCheck();
    }).add(() => {
      this.loadingRating.set(false);
    });
  }

  findRelatedMedia(resetList: boolean, pageToken?: string): void {
    if (!this.media()) return;
    const tagIds = this.media()!.tags.map(t => t._id);
    if (!tagIds.length) return;
    this.loadingMoreRelatedMedia.set(true);
    this.mediaService.findPageCursor({
      pageToken,
      limit: this.relatedMediaLimit,
      preset: 'related',
      presetParams: this.media()!._id
    }).subscribe(mediaList => {
      this.appendRelatedMedia(mediaList, resetList);
    }).add(() => {
      this.loadingMoreRelatedMedia.set(false);
      this.ref.markForCheck();
    });
  }

  appendRelatedMedia(newList: CursorPaginated<Media>, resetList?: boolean): void {
    if (!this.relatedMediaList() || resetList) {
      this.relatedMediaList.set(newList);
      return;
    }
    this.relatedMediaList.update(oldList => {
      if (!oldList) return newList;
      return {
        hasNextPage: newList.hasNextPage,
        nextPageToken: newList.nextPageToken,
        prevPageToken: newList.prevPageToken,
        totalResults: newList.totalResults,
        results: [...oldList.results, ...newList.results]
      };
    });
  }

  ngOnDestroy(): void {
    this.mediaSeo.resetThemeColor();
    this.currentUser() && this.updateWatchTimeToServer();
    this.watchTimeUpdateSub?.unsubscribe();
    this.serverWatchTimeUpdateSub?.unsubscribe();
  }
}
