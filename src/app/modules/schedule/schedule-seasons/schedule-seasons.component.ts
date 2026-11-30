import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Button } from 'ashen-ui/button';
import { Select } from 'ashen-ui/select';
import { ListOption } from 'ashen-ui/listbox';
import { SelectButton, SelectOption } from 'ashen-ui/select-button';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';

import { ScheduleService } from '../../../core/services';
import { ScheduleSeasonList, ScheduleSeasonTitle } from '../../../core/models';
import { addSeasons, seasonName, seasonOf, seasonStart } from '../../../core/utils';
import { FormatTagComponent } from '../format-tag/format-tag.component';
import { ReleaseWhenComponent } from '../release-when/release-when.component';
import { SourceLinksComponent } from '../source-links/source-links.component';
import { ScheduleFilters } from '../schedule.models';
import { ScheduleDatesService } from '../services/schedule-dates.service';
import { ScheduleShowService } from '../services/schedule-show.service';
import { ImageSrcDirective } from '../../../shared/directives/image-src';
import { withoutErrorToast } from '../../../core/tokens';

@Component({
  standalone: true,
  selector: 'app-schedule-seasons',
  templateUrl: './schedule-seasons.component.html',
  imports: [TranslocoDirective, RouterLink, ImageSrcDirective, Button, Select, ListOption, SelectButton, SelectOption,
    ReleaseWhenComponent, SourceLinksComponent, FormatTagComponent],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ScheduleSeasonsComponent {
  private readonly scheduleDates = inject(ScheduleDatesService);
  private readonly scheduleShows = inject(ScheduleShowService);
  private readonly seasonsBack = 1;
  private readonly seasonsAhead = 3;
  private readonly pageSize = 24;
  private readonly seasonIcons = ['ac-unit', 'local-florist', 'sunny', 'eco'];
  private readonly seasonGroups: { id: ScheduleSeasonTitle['group']; key: string; icon: string }[] = [
    { id: 'new', key: 'new', icon: 'new-releases' },
    { id: 'continuing', key: 'continuing', icon: 'replay' },
    { id: 'movie', key: 'movies', icon: 'theaters' }
  ];

  private readonly translocoService = inject(TranslocoService);
  private readonly scheduleService = inject(ScheduleService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly lang = toSignal(this.translocoService.langChanges$, {
    initialValue: this.translocoService.getActiveLang()
  });

  readonly filters = input.required<ScheduleFilters>();

  private readonly today = this.scheduleDates.startOfDay(new Date());
  private readonly current = seasonOf(this.today);
  readonly offset = signal(0);
  readonly skeleton = [0, 1, 2, 3, 4, 5];

  readonly choices = Array.from({ length: this.seasonsBack + this.seasonsAhead + 1 }, (_, index) => {
    const offset = index - this.seasonsBack;
    const season = addSeasons(this.current, offset);
    return { value: String(offset), name: seasonName(season), year: season.year, icon: this.seasonIcons[season.index],
      now: offset === 0 };
  });

  readonly season = computed(() => addSeasons(this.current, this.offset()));
  readonly seasonInfo = computed(() => {
    const season = this.season();
    const format = new Intl.DateTimeFormat(this.lang(), { month: 'long' });
    const start = seasonStart(season);
    return {
      name: seasonName(season),
      year: season.year,
      from: format.format(start),
      to: format.format(new Date(start.getFullYear(), start.getMonth() + 2, 1))
    };
  });

  readonly chart = rxResource({
    params: () => ({
      year: this.season().year,
      name: seasonName(this.season()),
      ready: this.filters().ready,
      lang: this.lang()
    }),
    stream: ({ params }) => this.scheduleService.findSeason(params.year, params.name,
      { inLibrary: params.ready, perGroup: this.pageSize }, withoutErrorToast())
  });

  private readonly chartValue = computed(() => this.chart.hasValue() ? this.chart.value() : undefined);

  private readonly morePages = linkedSignal<unknown, Map<string, ScheduleSeasonList[]>>({
    source: this.chartValue,
    computation: () => new Map()
  });
  readonly loadingGroups = linkedSignal<unknown, Set<string>>({
    source: this.chartValue,
    computation: () => new Set()
  });

  readonly groups = computed(() => {
    const chart = this.chartValue();
    if (!chart) return [];
    const first = this.cards(chart);
    const more = this.morePages();
    return this.seasonGroups.map(group => {
      const pages = more.get(group.id) ?? [];
      const cards = [...first.filter(card => card.group === group.id), ...pages.flatMap(page => this.cards(page))];
      const info = chart.groups?.find(item => item.group === group.id);
      const count = info?.count ?? cards.length;
      const nextPageToken = pages.length ? pages.at(-1)!.nextPageToken : info?.nextPageToken;
      return {
        ...group, count, cards, hidden: nextPageToken ? count - cards.length : 0, nextPageToken: nextPageToken ?? null,
        loading: this.loadingGroups().has(group.id)
      };
    });
  });

  readonly total = computed(() => this.chartValue()?.groups?.reduce((sum, group) => sum + group.count, 0) ?? 0);

  loadMore(group: ScheduleSeasonTitle['group'], pageToken: string): void {
    if (this.loadingGroups().has(group)) return;
    const season = this.season();
    this.loadingGroups.update(groups => new Set(groups).add(group));
    const done = () => this.loadingGroups.update(groups => {
      const next = new Set(groups);
      next.delete(group);
      return next;
    });
    this.scheduleService.findSeason(season.year, seasonName(season), {
      inLibrary: this.filters().ready,
      group,
      limit: this.pageSize,
      pageToken
    })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: page => {
          this.morePages.update(pages => new Map(pages).set(group, [...(pages.get(group) ?? []), page]));
          done();
        },
        error: done
      });
  }

  setSeason(value: unknown): void {
    const offset = Number(value);
    Number.isInteger(offset) && offset >= -this.seasonsBack && offset <= this.seasonsAhead && this.offset.set(offset);
  }

  private cards(chart: ScheduleSeasonList) {
    const lang = this.lang();
    const slot = new Intl.DateTimeFormat(lang, { weekday: 'long', hour: 'numeric', minute: '2-digit' });
    const media = new Map(chart.mediaList.map(item => [item._id, item] as const));
    return chart.results.map(title => {
      const show = this.scheduleShows.toShow(title, title.media ? media.get(title.media) ?? null : null);
      const next = title.nextAiring;
      const premiere = title.premiere?.precision === 'day' &&
        title.premiere.start ? this.scheduleDates.releaseDay(title.premiere.start, !!title.premiere.hasTime) : null;
      const days = premiere ? this.scheduleDates.daysBetween(this.today, premiere) : null;
      return {
        id: title._id,
        group: title.group,
        show,
        premiere: title.premiere ?? null,
        // Weekday and time come from the next air time, based on the viewer's time zone
        slot: next && title.status !== 'ended' ? slot.format(new Date(next.airAt)) : null,
        latest: next ? next.epNumber - 1 : title.lastAiring?.epNumber ?? null,
        status: title.status ?? null,
        countdown: days != null && days > 0 ? this.scheduleDates.countdown(days) : null
      };
    });
  }
}
