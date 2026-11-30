import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Button } from 'ashen-ui/button';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';

import { ScheduleService } from '../../../core/services';
import { ScheduleReleasePrecision, ScheduleReleaseWindow, UpcomingReleaseList } from '../../../core/models';
import { SEASON_NAMES, SeasonName } from '../../../core/utils';
import { FormatTagComponent } from '../format-tag/format-tag.component';
import { ReleaseWhenComponent } from '../release-when/release-when.component';
import { SourceLinksComponent } from '../source-links/source-links.component';
import { ScheduleFilters, ScheduleShow } from '../schedule.models';
import { ScheduleFiltersStore } from '../schedule-filters.store';
import { ScheduleDatesService } from '../services/schedule-dates.service';
import { ScheduleShowService } from '../services/schedule-show.service';
import { ImageSrcDirective } from '../../../shared/directives/image-src';
import { withoutErrorToast } from '../../../core/tokens';

type GroupKind = 'month' | 'season' | 'year' | 'tba';

interface UpcomingGroup {
  key: string;
  kind: GroupKind;
  label: string | null;
  season: SeasonName | null;
  year: number | null;
  rows: UpcomingRow[];
}

interface UpcomingRow {
  id: string;
  show: ScheduleShow;
  release: ScheduleReleaseWindow;
  // Weekday and date when the day is known
  detail: string | null;
  // Which part of the date is still missing when the day is not known
  missing: Exclude<ScheduleReleasePrecision, 'day' | 'tba'> | null;
  season: number | null;
  countdown: ReturnType<ScheduleDatesService['countdown']> | null;
}

@Component({
  standalone: true,
  selector: 'app-schedule-upcoming',
  templateUrl: './schedule-upcoming.component.html',
  imports: [TranslocoDirective, RouterLink, ImageSrcDirective, Button, ReleaseWhenComponent, SourceLinksComponent,
    FormatTagComponent],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ScheduleUpcomingComponent {
  private readonly scheduleDates = inject(ScheduleDatesService);
  private readonly scheduleShows = inject(ScheduleShowService);
  private readonly filtersStore = inject(ScheduleFiltersStore);
  private readonly pageSize = 50;

  private readonly translocoService = inject(TranslocoService);
  private readonly scheduleService = inject(ScheduleService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly lang = toSignal(this.translocoService.langChanges$, {
    initialValue: this.translocoService.getActiveLang()
  });

  readonly filters = input.required<ScheduleFilters>();

  private readonly today = this.scheduleDates.startOfDay(new Date());
  readonly skeleton = [0, 1, 2, 3, 4, 5];

  private readonly request = computed(() => ({ ...this.filtersStore.toDto(this.filters()), lang: this.lang() }));

  readonly firstPage = rxResource({
    params: () => this.request(),
    stream: ({ params: { lang, ...dto } }) => this.scheduleService.findUpcoming({ ...dto, limit: this.pageSize },
      withoutErrorToast())
  });

  private readonly firstPageValue = computed(() => this.firstPage.hasValue() ? this.firstPage.value() : undefined);
  private readonly morePages = linkedSignal<unknown, UpcomingReleaseList[]>({
    source: this.request,
    computation: () => []
  });
  readonly loadingMore = signal(false);
  readonly moreError = signal(false);

  readonly nextPageToken = computed(() => (this.morePages().at(-1) ?? this.firstPageValue())?.nextPageToken ?? null);

  readonly groups = computed(() => {
    const first = this.firstPageValue();
    if (!first) return [];
    const lang = this.lang();
    const month = new Intl.DateTimeFormat(lang, { month: 'long', year: 'numeric', timeZone: 'UTC' });
    const full = new Intl.DateTimeFormat(lang, { weekday: 'long', day: 'numeric', month: 'long' });
    const groups = new Map<string, UpcomingGroup>();
    for (const page of [first, ...this.morePages()]) {
      const media = new Map(page.mediaList.map(item => [item._id, item] as const));
      for (const item of page.results) {
        const release = item.release;
        const kind: GroupKind = release.precision === 'day' ? 'month' : release.precision;
        // Windows are UTC calendar ranges, except exact air times
        const start = release.start ? new Date(release.start) : null;
        const utc = start && !release.hasTime ? start : null;
        const year = start ? (utc ? start.getUTCFullYear() : start.getFullYear()) : null;
        const monthIndex = start ? (utc ? start.getUTCMonth() : start.getMonth()) : 0;
        const key = kind === 'tba' ? 'tba' : kind === 'month' ? `month-${year}-${monthIndex}` : `${kind}-${release.start}`;
        let group = groups.get(key);
        if (!group) {
          group = {
            key,
            kind,
            label: kind === 'month' && year != null ? month.format(Date.UTC(year, monthIndex, 1)) : null,
            season: kind === 'season' ? SEASON_NAMES[Math.floor(monthIndex / 3)] : null,
            year,
            rows: []
          };
          groups.set(key, group);
        }
        const day = release.precision === 'day' &&
          release.start ? this.scheduleDates.releaseDay(release.start, !!release.hasTime) : null;
        const days = day ? this.scheduleDates.daysBetween(this.today, day) : null;
        group.rows.push({
          id: item._id,
          show: this.scheduleShows.toShow(item, item.media ? media.get(item.media) ?? null : null),
          release,
          detail: day ? full.format(day) : null,
          missing: release.precision === 'day' || release.precision === 'tba' ? null : release.precision,
          season: release.season ?? null,
          countdown: days != null && days >= 0 ? this.scheduleDates.countdown(days) : null
        });
      }
    }
    return [...groups.values()];
  });

  readonly total = computed(() => this.groups().reduce((sum, group) => sum + group.rows.length, 0));

  loadMore(): void {
    const pageToken = this.nextPageToken();
    if (!pageToken || this.loadingMore()) return;
    const { lang, ...dto } = this.request();
    this.loadingMore.set(true);
    this.moreError.set(false);
    this.scheduleService.findUpcoming({ ...dto, limit: this.pageSize, pageToken }, withoutErrorToast())
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: page => {
          this.morePages.update(pages => [...pages, page]);
          this.loadingMore.set(false);
        },
        error: () => {
          this.moreError.set(true);
          this.loadingMore.set(false);
        }
      });
  }
}
