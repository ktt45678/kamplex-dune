import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { DialogService } from 'ashen-ui/dialog';
import { SelectButton, SelectOption } from 'ashen-ui/select-button';
import { withCache } from '@ngneat/cashew';
import { TranslocoDirective } from '@jsverse/transloco';
import { map, of } from 'rxjs';

import { History } from '../../../../core/models';
import { OffsetPageMediaDto } from '../../../../core/dto/media';
import { AuthService, GenresService, HistoryService, MediaService } from '../../../../core/services';
import { CacheKey, MediaType } from '../../../../core/enums';
import { SpotlightComponent } from '../../components/spotlight/spotlight.component';
import { SectionHeadComponent } from '../../../../shared/components/section-head';
import { PosterCardComponent } from '../../../../shared/components/poster-card';
import { ResumeCardComponent } from '../../../../shared/components/resume-card';
import { UpdateRowComponent } from '../../../../shared/components/update-row';
import { RankRowComponent } from '../../../../shared/components/rank-row';
import { ExpandableGridComponent } from '../../../../shared/components/expandable-grid';
import { ErrorStateComponent } from '../../../../shared/components/error-state';
import { GenreTintPipe } from '../../../../shared/pipes/string-pipe';

type TrendingPeriod = 'day' | 'week' | 'month' | 'rated';

@Component({
  standalone: true,
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
  imports: [ErrorStateComponent, TranslocoDirective, NgTemplateOutlet, RouterLink, SelectButton, SelectOption,
    SpotlightComponent, SectionHeadComponent, PosterCardComponent, ResumeCardComponent, UpdateRowComponent,
    RankRowComponent, ExpandableGridComponent, GenreTintPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [DialogService, HistoryService]
})
export class HomeComponent {
  private readonly trendingQueries: Record<TrendingPeriod, { sort: string; cacheKey: CacheKey; views?: boolean }> = {
    day: { sort: 'desc(dailyViews)', cacheKey: CacheKey.TRENDING_DAY_MEDIA, views: true },
    week: { sort: 'desc(weeklyViews)', cacheKey: CacheKey.TRENDING_WEEK_MEDIA, views: true },
    month: { sort: 'desc(monthlyViews)', cacheKey: CacheKey.TRENDING_MONTH_MEDIA, views: true },
    rated: { sort: 'desc(ratingAverage)', cacheKey: CacheKey.TOP_RATED_MEDIA }
  };
  private readonly continueLimit = 6;
  readonly posterPageSize = 12;
  readonly posterStep = 24;
  private readonly newEpisodesQuery: OffsetPageMediaDto = { type: MediaType.TV, sort: 'desc(tv.lastEpisodeAt)' };
  private readonly newReleasesQuery: OffsetPageMediaDto = { sort: 'desc(releaseDate.year,releaseDate.month,releaseDate.day)' };
  private readonly justAddedQuery: OffsetPageMediaDto = { sort: 'desc(_id)' };

  private readonly mediaService = inject(MediaService);
  private readonly historyService = inject(HistoryService);
  private readonly authService = inject(AuthService);
  private readonly genresService = inject(GenresService);

  readonly currentUser = toSignal(this.authService.currentUser$, { initialValue: this.authService.currentUser });
  readonly rankSkeleton = Array.from({ length: 10 }, (_, i) => i);

  readonly featured = rxResource({
    stream: () => this.mediaService.findPage({ limit: 5, sort: 'desc(createdAt)' }, withCache({
      key: CacheKey.FEATURED_MEDIA
    }))
      .pipe(map(page => page.results))
  });

  readonly continueWatching = rxResource({
    params: () => this.currentUser()?.settings?.home?.hideContinueWatching ? undefined : this.currentUser()?._id,
    stream: ({ params: userId }) => userId
      ? this.historyService.findContinue(this.continueLimit)
      : of([] as History[])
  });

  readonly newEpisodes = rxResource({
    stream: () => this.mediaService.findPage({ ...this.newEpisodesQuery, limit: this.posterPageSize },
      withCache({ key: CacheKey.NEW_EPISODE_MEDIA })).pipe(map(page => page.results))
  });

  readonly newReleases = rxResource({
    stream: () => this.mediaService.findPage({ ...this.newReleasesQuery, limit: this.posterPageSize },
      withCache({ key: CacheKey.NEW_RELEASE_MEDIA })).pipe(map(page => page.results))
  });

  readonly justAdded = rxResource({
    stream: () => this.mediaService.findPage({ ...this.justAddedQuery, limit: this.posterPageSize }, withCache({
      key: CacheKey.LAST_ADDED_MEDIA
    }))
      .pipe(map(page => page.results))
  });

  readonly genres = rxResource({
    stream: () => this.genresService.findAll({ sort: 'asc(name)' }, withCache({ key: CacheKey.ALL_GENRES }))
  });

  readonly loadNewEpisodes = this.pageLoader(this.newEpisodesQuery);
  readonly loadNewReleases = this.pageLoader(this.newReleasesQuery);
  readonly loadJustAdded = this.pageLoader(this.justAddedQuery);

  readonly trendingPeriod = signal<TrendingPeriod>('week');
  readonly trendingViews = computed(() => this.trendingQueries[this.trendingPeriod()].views);
  readonly trending = rxResource({
    params: () => this.trendingPeriod(),
    stream: ({ params: period }) => {
      const query = this.trendingQueries[period];
      return this.mediaService.findPage({ limit: 10, sort: query.sort }, withCache({ key: query.cacheKey }))
        .pipe(map(page => page.results));
    }
  });

  // Hide failed section, whole page when all failed
  readonly allFailed = computed(() => [this.featured, this.newEpisodes, this.newReleases, this.justAdded, this.trending]
    .every(resource => !!resource.error()));

  reloadAll(): void {
    [this.featured, this.newEpisodes, this.newReleases, this.justAdded, this.trending, this.genres,
      this.continueWatching].forEach(resource => resource.reload());
  }

  onTrendingPeriodChange(value: unknown): void {
    if (value) this.trendingPeriod.set(value as TrendingPeriod);
  }

  removeFromContinue(history: History): void {
    this.continueWatching.value.update(list => list?.filter(item => item._id !== history._id));
  }

  private pageLoader(query: OffsetPageMediaDto) {
    return (page: number,
      limit: number) => this.mediaService.findPage({ ...query, page, limit }).pipe(map(result => result.results));
  }
}
