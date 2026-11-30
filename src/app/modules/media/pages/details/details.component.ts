import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, computed, effect, inject, input, linkedSignal, signal, viewChildren } from '@angular/core';
import { DecimalPipe, Location, NgTemplateOutlet } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { DialogService, Dialog } from 'ashen-ui/dialog';
import { Button } from 'ashen-ui/button';
import { SelectButton, SelectOption } from 'ashen-ui/select-button';
import { Tooltip } from 'ashen-ui/tooltip';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { map } from 'rxjs';

import { AddToPlaylistComponent } from '../../../../shared/dialogs/add-to-playlist';
import { ShareMediaLinkComponent } from '../../../../shared/dialogs/share-media-link';
import { MediaDetails, Rating, TVEpisode, WatchProgress } from '../../../../core/models';
import { AuthService, HistoryService, MediaService, RatingsService } from '../../../../core/services';
import { MediaStatus, MediaType } from '../../../../core/enums';
import { MediaSeoService } from '../../services/media-seo.service';
import { findResumeState, toHexColor } from '../../../../core/utils';
import { SafeUrlPipe } from '../../../../shared/pipes/url-pipe';
import { TimePipe, ShortDatePipe } from '../../../../shared/pipes/date-time-pipe';
import { EpisodeRowComponent } from '../../../../shared/components/episode-row';
import { PosterCardComponent } from '../../../../shared/components/poster-card';
import { RatingInputComponent } from '../../../../shared/components/rating-input';
import { SectionHeadComponent } from '../../../../shared/components/section-head';
import { YOUTUBE_EMBED_URL, YOUTUBE_THUMBNAIL_URL } from '../../../../../environments/config';
import { ErrorStateComponent } from '../../../../shared/components/error-state';
import { isNotFoundError } from '../../../../core/utils/http-error';
import { ImageSrcDirective } from '../../../../shared/directives/image-src';
import { withoutErrorToast } from '../../../../core/tokens';

type SectionId = 'overview' | 'episodes' | 'videos' | 'collections' | 'related';

@Component({
  standalone: true,
  selector: 'app-details',
  templateUrl: './details.component.html',
  styleUrl: './details.component.scss',
  imports: [ErrorStateComponent, TranslocoDirective, ImageSrcDirective, NgTemplateOutlet, RouterLink, Button, Tooltip,
    Dialog, SelectButton, SelectOption, DecimalPipe, ShortDatePipe, TimePipe, SafeUrlPipe, EpisodeRowComponent,
    PosterCardComponent, RatingInputComponent, SectionHeadComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [HistoryService, RatingsService]
})
export class DetailsComponent implements OnDestroy {
  private readonly episodeRangeSize = 30;

  private readonly mediaSeo = inject(MediaSeoService);
  private readonly location = inject(Location);
  private readonly router = inject(Router);
  private readonly dialogService = inject(DialogService);
  private readonly translocoService = inject(TranslocoService);
  private readonly authService = inject(AuthService);
  private readonly mediaService = inject(MediaService);
  private readonly historyService = inject(HistoryService);
  private readonly ratingsService = inject(RatingsService);

  readonly MediaType = MediaType;
  readonly MediaStatus = MediaStatus;
  readonly youtubeUrl = YOUTUBE_EMBED_URL;
  readonly youtubeThumbnailUrl = YOUTUBE_THUMBNAIL_URL;
  readonly skeletonRows = [1, 2, 3, 4];

  readonly id = input.required<string>();
  readonly mediaId = computed(() => this.id().split('-')[0]);
  readonly currentUser = toSignal(this.authService.currentUser$, { initialValue: this.authService.currentUser });

  readonly mediaResource = rxResource({
    params: () => this.mediaId(),
    stream: ({ params }) => this.mediaService.findOne(params, { appendToResponse: 'inCollections,ratingDistribution' },
      withoutErrorToast())
  });
  readonly media = computed(() => this.mediaResource.hasValue() ? this.mediaResource.value() : undefined);
  readonly tint = computed(() => {
    const media = this.media();
    return media ? toHexColor(media.backdrop?.color ?? media.poster?.color) : undefined;
  });
  readonly notFound = computed(() => isNotFoundError(this.mediaResource.error()));
  readonly languageName = computed(() => {
    const lang = this.media()?.originalLang;
    if (!lang) return null;
    try {
      return new Intl.DisplayNames([this.translocoService.getActiveLang()], { type: 'language' }).of(lang) ?? lang;
    } catch {
      return lang;
    }
  });

  readonly overviewExpanded = signal(false);
  readonly overviewLong = computed(() => (this.media()?.overview?.length ?? 0) > 320);

  readonly progressResource = rxResource({
    params: () => this.currentUser() ? this.mediaId() : undefined,
    stream: ({ params }) => this.historyService.findMediaProgress(params)
  });
  private readonly progressRecords = computed<WatchProgress[]>(() => {
    if (!this.progressResource.hasValue()) return [];
    const progress = this.progressResource.value();
    return progress.episodes ?? (progress.progress ? [progress.progress] : []);
  });
  readonly watchTimes = computed(() => {
    const times = new Map<string, number>();
    for (const record of this.progressRecords())
      record.episode && times.set(record.episode, record.time);
    return times;
  });
  readonly resume = computed(() => findResumeState(this.media(), this.progressRecords()));
  readonly resumeParams = computed(() => {
    const epNumber = this.resume().epNumber;
    return epNumber ? { ep: epNumber } : {};
  });

  readonly episodeOrder = signal<'asc' | 'desc'>('asc');
  readonly episodes = computed<TVEpisode[]>(() => {
    const list = this.media()?.tv?.episodes ?? [];
    return this.episodeOrder() === 'asc' ? list : [...list].reverse();
  });
  readonly episodeRanges = computed(() => {
    const list = this.episodes();
    const ranges: { from: number; to: number; start: number }[] = [];
    for (let i = 0; i < list.length; i += this.episodeRangeSize) {
      const last = list[Math.min(i + this.episodeRangeSize, list.length) - 1];
      ranges.push({ from: list[i].epNumber, to: last.epNumber, start: i });
    }
    return ranges;
  });
  readonly rangeIndex = linkedSignal(() => {
    const epNumber = this.resume().epNumber;
    if (!epNumber) return 0;
    const index = this.episodes().findIndex(e => e.epNumber === epNumber);
    return index > -1 ? Math.floor(index / this.episodeRangeSize) : 0;
  });
  readonly visibleEpisodes = computed(() => {
    const start = this.rangeIndex() * this.episodeRangeSize;
    return this.episodes().slice(start, start + this.episodeRangeSize);
  });
  readonly episodeRows = computed(() => {
    const watchTimes = this.watchTimes();
    return this.visibleEpisodes().map(episode => ({ episode, watchTime: watchTimes.get(episode._id) }));
  });

  readonly ratingStats = linkedSignal(() => {
    const media = this.media();
    return { count: media?.ratingCount ?? 0, score: media?.ratingScore ?? 0 };
  });
  readonly ratingAverage = computed(() => {
    const { count, score } = this.ratingStats();
    return count ? score / count : 0;
  });
  readonly ratingCounts = linkedSignal(() => this.media()?.ratingDistribution?.counts ?? null);
  // Five rows from 5 stars down, one star is two score points and 0 counts as one star
  readonly starRows = computed(() => {
    const counts = this.ratingCounts();
    if (!counts) return [];
    const stars = [0, 0, 0, 0, 0];
    counts.forEach((count, score) => stars[Math.max(1, Math.ceil(score / 2)) - 1] += count);
    const total = stars.reduce((sum, count) => sum + count, 0);
    return [5, 4, 3, 2, 1].map(star => {
      const count = stars[star - 1];
      return { star, count, percent: total ? Math.round(count / total * 100) : 0 };
    });
  });
  readonly userRatingResource = rxResource({
    params: () => this.currentUser() ? this.mediaId() : undefined,
    stream: ({ params }) => this.ratingsService.findMedia({ media: params })
  });
  readonly userRating = linkedSignal<Rating | null>(() =>
    this.userRatingResource.hasValue() ? this.userRatingResource.value() ?? null : null);
  readonly savingRating = signal(false);

  readonly relatedResource = rxResource({
    params: () => this.mediaId(),
    stream: ({ params }) => this.mediaService.findPageCursor({ limit: 12, preset: 'related', presetParams: params })
      .pipe(map(page => page.results))
  });
  readonly related = computed(() => this.relatedResource.hasValue() ? this.relatedResource.value() : []);

  readonly displayVideo = signal(false);
  readonly activeVideoIndex = signal(0);

  readonly sections = computed(() => {
    const media = this.media();
    if (!media) return [];
    const list: { id: SectionId; label: string; count?: number }[] = [{ id: 'overview',
      label: 'media.details.overview' }];
    media.type === MediaType.TV && media.tv.episodes.length &&
      list.push({ id: 'episodes', label: 'media.details.episodes', count: media.tv.episodes.length });
    media.videos.length && list.push({ id: 'videos', label: 'media.details.trailers', count: media.videos.length });
    media.inCollections?.length && list.push({ id: 'collections', label: 'media.details.collections' });
    this.related().length && list.push({ id: 'related', label: 'media.details.moreLikeThis' });
    return list;
  });
  readonly activeSection = signal<SectionId>('overview');
  private readonly sectionElements = viewChildren<ElementRef<HTMLElement>>('section');

  constructor() {
    effect(() => {
      this.mediaId();
      this.overviewExpanded.set(false);
      this.episodeOrder.set('asc');
      this.activeSection.set('overview');
    });
    effect(() => {
      const media = this.media();
      media && this.updateMeta(media);
    });
    effect(onCleanup => {
      const elements = this.sectionElements();
      if (!elements.length) return;
      const observer = new IntersectionObserver(entries => {
        const visible = entries.find(e => e.isIntersecting);
        visible && this.activeSection.set(visible.target.id as SectionId);
      }, { rootMargin: '-35% 0px -60% 0px' });
      elements.forEach(e => observer.observe(e.nativeElement));
      onCleanup(() => observer.disconnect());
    });
  }

  scrollToSection(id: SectionId): void {
    this.activeSection.set(id);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  onEpisodeOrderChange(order: unknown): void {
    this.episodeOrder.set(order === 'desc' ? 'desc' : 'asc');
    this.rangeIndex.set(0);
  }

  viewVideo(index: number): void {
    this.activeVideoIndex.set(index);
    this.displayVideo.set(true);
  }

  rate(score: number): void {
    const media = this.media();
    if (!media || this.savingRating()) return;
    const previous = this.userRating();
    this.savingRating.set(true);
    this.ratingsService.create({ media: media._id, score }).subscribe({
      next: rating => {
        this.ratingStats.update(stats => ({
          count: stats.count + (previous ? 0 : 1),
          score: stats.score + rating.score - (previous?.score ?? 0)
        }));
        this.updateRatingCounts(previous?.score, rating.score);
        this.userRating.set(rating);
      }
    }).add(() => this.savingRating.set(false));
  }

  removeRating(): void {
    const rating = this.userRating();
    if (!rating || this.savingRating()) return;
    this.savingRating.set(true);
    this.ratingsService.remove(rating._id).subscribe({
      next: () => {
        this.ratingStats.update(stats => ({ count: Math.max(0, stats.count - 1), score: stats.score - rating.score }));
        this.updateRatingCounts(rating.score);
        this.userRating.set(null);
      }
    }).add(() => this.savingRating.set(false));
  }

  private updateRatingCounts(removedScore?: number, addedScore?: number): void {
    this.ratingCounts.update(counts => {
      if (!counts) return counts;
      const next = [...counts];
      removedScore != undefined && next[removedScore] > 0 && next[removedScore]--;
      addedScore != undefined && next[addedScore]++;
      return next;
    });
  }

  showAddToPlaylistDialog(): void {
    const media = this.media();
    if (!media) return;
    if (!this.currentUser()) {
      this.router.navigate(['/sign-in'], { queryParams: { continue: `/details/${media._id}` } });
      return;
    }
    this.dialogService.open(AddToPlaylistComponent, {
      data: { ...media },
      header: this.translocoService.translate('media.playlists.addToPlaylists'),
      width: '320px'
    });
  }

  showShareDialog(): void {
    const media = this.media();
    if (!media) return;
    const url = new URL(`/details/${media._id}-${media.slug.substring(0, 100)}`, window.location.origin).toString();
    this.dialogService.open(ShareMediaLinkComponent, {
      data: [{ label: this.translocoService.translate('media.sharing.url'), content: url, type: 'url' }],
      header: this.translocoService.translate('media.sharing.shareMedia'),
      width: '500px'
    });
  }

  private updateMeta(media: MediaDetails): void {
    const canonicalPath = this.mediaSeo.setDetails(media);
    const queryParams = new URLSearchParams(window.location.search).toString();
    // Keep the router's history state to restore the scroll position on Back
    this.location.replaceState(canonicalPath, queryParams, this.location.getState());
  }

  ngOnDestroy(): void {
    this.mediaSeo.resetThemeColor();
  }
}
