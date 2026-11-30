import {
  afterNextRender, afterRenderEffect, ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject,
  input, linkedSignal, NgZone, signal, untracked, viewChild, viewChildren
} from '@angular/core';
import { rxResource, takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Button } from 'ashen-ui/button';
import { Tooltip } from 'ashen-ui/tooltip';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { fromEvent, map, merge, of } from 'rxjs';

import { AuthService, ScheduleService } from '../../../core/services';
import { ScheduleEntry, ScheduleList } from '../../../core/models';
import { MediaSourceStatus } from '../../../core/enums';
import { SectionHeadComponent } from '../../../shared/components/section-head';
import { FormatTagComponent } from '../format-tag/format-tag.component';
import { SoonRowComponent } from '../soon-row/soon-row.component';
import { SourceLinksComponent } from '../source-links/source-links.component';
import { ScheduleFilters, ScheduleShow } from '../schedule.models';
import { ScheduleFiltersStore } from '../schedule-filters.store';
import { ScheduleDatesService } from '../services/schedule-dates.service';
import { ScheduleShowService } from '../services/schedule-show.service';
import { ImageSrcDirective } from '../../../shared/directives/image-src';
import { withoutErrorToast } from '../../../core/tokens';

export interface WeekRow {
  key: string;
  show: ScheduleShow;
  time: string | null;
  firstEp: number | null;
  lastEp: number | null;
  episodeName: string | null;
  // 3 theatrical, 4 digital, for movies
  releaseType: number | null;
  premiere: boolean;
  finale: boolean;
  aired: boolean;
  watching: boolean;
  // KamPlex link
  watch: { ep: number } | 'movie' | null;
}

@Component({
  standalone: true,
  selector: 'app-schedule-week',
  templateUrl: './schedule-week.component.html',
  imports: [Tooltip, TranslocoDirective, RouterLink, ImageSrcDirective, Button, SectionHeadComponent, SoonRowComponent,
    SourceLinksComponent, FormatTagComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
    '[style.padding-bottom.px]': 'runway()',
    '(window:resize)': 'measureRunway()'
  }
})
export class ScheduleWeekComponent {
  private readonly scheduleDates = inject(ScheduleDatesService);
  private readonly scheduleShows = inject(ScheduleShowService);
  private readonly filtersStore = inject(ScheduleFiltersStore);
  readonly weeksBack = 4;
  readonly weeksAhead = 4;
  // Titles per day for the first page
  private readonly perDay = 12;
  private readonly premiereCount = 7;
  // How long a clicked day stays marked while the page scrolls to it
  private readonly pinMs = 1500;
  // At most three dots under each day in the strip
  private readonly dots = [0, 1, 2];

  private readonly translocoService = inject(TranslocoService);
  private readonly scheduleService = inject(ScheduleService);
  private readonly authService = inject(AuthService);
  private readonly lang = toSignal(this.translocoService.langChanges$, {
    initialValue: this.translocoService.getActiveLang()
  });
  readonly currentUser = toSignal(this.authService.currentUser$, { initialValue: this.authService.currentUser });

  private readonly destroyRef = inject(DestroyRef);
  private readonly ngZone = inject(NgZone);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly strip = viewChild.required<ElementRef<HTMLElement>>('strip');
  private readonly stripSentinel = viewChild.required<ElementRef<HTMLElement>>('stripSentinel');
  // The strip takes the header's glass only while it is stuck under it
  readonly stuck = signal(false);
  private readonly groups = viewChildren<ElementRef<HTMLElement>>('dayGroup');

  readonly skeleton = [0, 1, 2];

  readonly filters = input.required<ScheduleFilters>();

  private readonly today = this.scheduleDates.startOfDay(new Date());
  // Client's time zone
  private readonly timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  readonly weekOffset = signal(0);
  // Only shows in the account's history
  readonly mine = input(false);
  readonly currentDay = signal(this.scheduleDates.dayKey(this.today));
  private pinned: string | null = null;
  private pinTimer?: ReturnType<typeof setTimeout>;
  private ticking = false;
  // Space under the page so the last day can still scroll up to the strip
  readonly runway = signal(0);

  private readonly weekStart = computed(() => {
    const start = this.scheduleDates.addDays(this.today, -((this.today.getDay() + 6) % 7));
    return this.scheduleDates.addDays(start, this.weekOffset() * 7);
  });

  private readonly request = computed(() => {
    const start = this.weekStart();
    return { ...this.filtersStore.toDto(this.filters()), from: this.scheduleDates.dayKey(start),
      to: this.scheduleDates.dayKey(this.scheduleDates.addDays(start, 7)), tz: this.timeZone, lang: this.lang() };
  });

  readonly schedule = rxResource({
    params: () => this.request(),
    stream: ({ params: { lang, ...dto } }) => this.scheduleService.findRange({ ...dto, perDay: this.perDay },
      withoutErrorToast())
  });

  private readonly watchedList = rxResource({
    params: () => this.currentUser() ? this.request() : undefined,
    stream: ({ params }) => {
      if (!params) return of(null);
      const { lang, ...dto } = params;
      return this.scheduleService.findRange({ ...dto, inHistory: true });
    }
  });

  private readonly scheduleList = computed(() => this.schedule.hasValue() ? this.schedule.value() : undefined);
  private readonly watchedTitles = computed(() => this.watchedList.hasValue() ? this.watchedList.value() : null);
  private readonly watched = computed(() => new Set(this.watchedTitles()?.titles.map(title => title._id) ?? []));
  private readonly fullDays = linkedSignal<unknown, Map<string, ScheduleList>>({
    source: this.request,
    computation: () => new Map()
  });
  readonly loadingDays = linkedSignal<unknown, Set<string>>({ source: this.request, computation: () => new Set() });

  readonly premieres = rxResource({
    params: () => ({ ...this.filtersStore.toDto(this.filters()), lang: this.lang() }),
    stream: ({ params: { lang, ...dto } }) => this.scheduleService.findUpcoming({ ...dto,
      limit: 30 }).pipe(map(list => {
      const media = new Map(list.mediaList.map(item => [item._id, item] as const));
      return list.results
        .filter(release => release.release.precision === 'day' && release.release.start)
        .map(release => {
          const date = this.scheduleDates.releaseDay(release.release.start!, !!release.release.hasTime);
          return { show: this.scheduleShows.toShow(release, release.media ? media.get(release.media) ?? null : null),
            date, days: this.scheduleDates.daysBetween(this.today, date) };
        })
        .filter(item => item.days > 0)
        .slice(0, this.premiereCount);
    }))
  });
  readonly premiereList = computed(() => this.premieres.hasValue() ? this.premieres.value() : []);

  readonly range = computed(() => {
    const format = new Intl.DateTimeFormat(this.lang(), { day: 'numeric', month: 'short' });
    return { from: format.format(this.weekStart()),
      to: format.format(this.scheduleDates.addDays(this.weekStart(), 6)) };
  });

  readonly days = computed(() => {
    const lang = this.lang();
    const short = new Intl.DateTimeFormat(lang, { weekday: 'short' });
    const long = new Intl.DateTimeFormat(lang, { weekday: 'long' });
    const full = new Intl.DateTimeFormat(lang, { weekday: 'long', day: 'numeric', month: 'long' });
    const dayMonth = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long' });
    const rows = this.rowsByDay();
    const mine = this.mine();
    const counts = new Map((this.scheduleList()?.days ?? []).map(day => [day.date, day.titles]));
    const fullDays = this.fullDays();
    return Array.from({ length: 7 }, (_, index) => {
      const date = this.scheduleDates.addDays(this.weekStart(), index);
      const key = this.scheduleDates.dayKey(date);
      const diff = this.scheduleDates.daysBetween(this.today, date);
      const relative = diff === 0 ? 'today' : diff === 1 ? 'tomorrow' : diff === -1 ? 'yesterday' : null;
      const dayRows = rows.get(key) ?? [];
      const count = mine ? dayRows.length : counts.get(key) ?? dayRows.length;
      const shown = new Set(dayRows.map(row => row.show.id)).size;
      return {
        key,
        date,
        dayOfMonth: date.getDate(),
        isToday: diff === 0,
        relative,
        weekdayShort: short.format(date),
        weekday: long.format(date),
        fullDate: full.format(date),
        // Relative day
        subtitle: relative ? full.format(date) : dayMonth.format(date),
        count,
        dots: this.dots.slice(0, count),
        rows: dayRows,
        hidden: mine || fullDays.has(key) ? 0 : Math.max(0, count - shown),
        loading: this.loadingDays().has(key)
      };
    });
  });

  private readonly rowsByDay = computed(() => {
    const mine = this.mine();
    const list = mine ? this.watchedTitles() : this.scheduleList();
    if (!list) return new Map<string, WeekRow[]>();
    const watched = this.watched();
    const byDay = this.groupByDay(this.toRows(list, watched));
    if (!mine) {
      for (const [key, dayList] of this.fullDays()) {
        const top = byDay.get(key) ?? [];
        const shown = new Set(top.map(row => row.key));
        const rest = (this.groupByDay(this.toRows(dayList, watched)).get(key) ?? []).filter(row => !shown.has(row.key));
        byDay.set(key, [...top, ...rest]);
      }
    }
    return byDay;
  });

  readonly stats = computed(() => {
    const totals = this.scheduleList()?.totals;
    if (!this.mine() && totals) return totals;
    const rows = [...this.rowsByDay().values()].flat();
    return {
      episodes: rows.reduce((sum, row) => sum + (row.firstEp != null ? row.lastEp! - row.firstEp + 1 : 1), 0),
      shows: new Set(rows.map(row => row.show.id)).size,
      premieres: rows.filter(row => row.premiere || row.show.type === 'movie').length
    };
  });

  readonly nextWeek = computed(() => {
    const start = this.scheduleDates.addDays(this.weekStart(), 7);
    const format = new Intl.DateTimeFormat(this.lang(), { day: 'numeric', month: 'short' });
    return { from: format.format(start), to: format.format(this.scheduleDates.addDays(start, 6)) };
  });

  constructor() {
    afterNextRender(() => {
      const top = parseFloat(getComputedStyle(this.strip().nativeElement).top);
      const observer = new IntersectionObserver(([entry]) => {
        this.stuck.set(!entry.isIntersecting && entry.boundingClientRect.top < (entry.rootBounds?.top ?? top));
      }, { rootMargin: `-${top}px 0px 0px 0px` });
      observer.observe(this.stripSentinel().nativeElement);
      this.destroyRef.onDestroy(() => observer.disconnect());
    });
    this.destroyRef.onDestroy(() => clearTimeout(this.pinTimer));
    this.ngZone.runOutsideAngular(() => {
      fromEvent(window, 'scroll',
        { passive: true }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.onScroll());
      merge(fromEvent(window, 'wheel', { passive: true }), fromEvent(window, 'touchstart', { passive: true }),
        fromEvent(window, 'keydown'))
        .pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.unpin());
    });
    afterRenderEffect(() => {
      this.days();
      untracked(() => this.measureRunway());
    });
  }

  goToWeek(offset: number): void {
    this.weekOffset.set(Math.min(this.weeksAhead, Math.max(-this.weeksBack, offset)));
    this.unpin();
    this.currentDay.set(offset === 0 ? this.scheduleDates.dayKey(this.today) : this.scheduleDates.dayKey(this.weekStart()));
  }

  loadDay(key: string, date: Date): void {
    if (this.loadingDays().has(key)) return;
    const { lang, ...dto } = this.request();
    this.loadingDays.update(keys => new Set(keys).add(key));
    const done = () => this.loadingDays.update(keys => {
      const next = new Set(keys);
      next.delete(key);
      return next;
    });
    this.scheduleService.findRange({ ...dto, from: key,
      to: this.scheduleDates.dayKey(this.scheduleDates.addDays(date,
      1)) }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: list => {
        this.fullDays.update(days => new Map(days).set(key, list));
        done();
      },
      error: done
    });
  }

  nextWeekFromEnd(): void {
    this.goToWeek(this.weekOffset() + 1);
    const top = this.host.nativeElement.getBoundingClientRect().top + window.scrollY - parseFloat(getComputedStyle(this.strip().nativeElement).top);
    window.scrollTo({ top: Math.min(window.scrollY, top), behavior: this.reduceMotion() ? 'auto' : 'smooth' });
  }

  measureRunway(): void {
    const last = this.groups().at(-1)?.nativeElement;
    if (!last) return this.runway.set(0);
    const target = last.getBoundingClientRect().top + window.scrollY - this.stripBottom() - 8;
    const maxScroll = document.documentElement.scrollHeight - this.runway() - window.innerHeight;
    this.runway.set(Math.max(0, Math.ceil(target - maxScroll)));
  }

  jumpTo(key: string): void {
    // The day stays marked until the scroll ends: days near the bottom cannot reach the strip
    const group = this.groups().find(ref => ref.nativeElement.dataset['day'] === key)?.nativeElement;
    if (!group) return;
    this.pinned = key;
    this.currentDay.set(key);
    clearTimeout(this.pinTimer);
    this.pinTimer = setTimeout(() => this.unpin(), this.pinMs);
    const top = group.getBoundingClientRect().top + window.scrollY - this.stripBottom() - 8;
    window.scrollTo({ top, behavior: this.reduceMotion() ? 'auto' : 'smooth' });
  }

  unpin(): void {
    this.pinned = null;
  }

  private onScroll(): void {
    if (this.ticking) return;
    this.ticking = true;
    requestAnimationFrame(() => {
      this.ticking = false;
      this.spy();
    });
  }

  private groupByDay(rows: [string, WeekRow][]): Map<string, WeekRow[]> {
    const byDay = new Map<string, WeekRow[]>();
    for (const [day, row] of rows) byDay.set(day, [...(byDay.get(day) ?? []), row]);
    return byDay;
  }

  private toRows(list: ScheduleList, watched: Set<string>): [string, WeekRow][] {
    // Rows keyed by local day: KamPlex titles first, then by air time
    const time = new Intl.DateTimeFormat(this.lang(), { hour: 'numeric', minute: '2-digit' });
    const titles = new Map(list.titles.map(title => [title._id, title]));
    const media = new Map(list.mediaList.map(item => [item._id, item] as const));
    const now = Date.now();
    const groups = new Map<string, { day: string; entries: ScheduleEntry[] }>();
    for (const entry of list.results) {
      const day = this.scheduleDates.dayKey(this.scheduleDates.releaseDay(entry.airAt, entry.precision === 2));
      const key = `${day}:${entry.title}:${entry.season ?? ''}:${entry.releaseType ?? ''}`;
      const group = groups.get(key) ?? { day, entries: [] };
      group.entries.push(entry);
      groups.set(key, group);
    }
    const shows = new Map<string, ScheduleShow>();
    const rows: [string, WeekRow, number][] = [];
    for (const [key, { day, entries }] of groups) {
      const first = entries[0];
      const title = titles.get(first.title);
      if (!title) continue;
      const linked = entries.find(entry => entry.media)?.media;
      const showKey = `${title._id}:${linked ?? ''}`;
      const show = shows.get(showKey) ?? this.scheduleShows.toShow(title, linked ? media.get(linked) ?? null : null);
      shows.set(showKey, show);
      const episodes = entries.map(entry => entry.epNumber).filter((ep): ep is number => ep != null).sort((a,
        b) => a - b);
      const exact = first.precision === 2;
      const airAt = new Date(first.airAt).getTime();
      const aired = exact ? airAt <= now : this.scheduleDates.releaseDay(first.airAt, false) <= this.today;
      const onKamPlex = entries.find(entry => entry.episode && entry.epNumber != null);
      const movieReady = show.type === 'movie' && show.media?.movie?.status === MediaSourceStatus.DONE;
      rows.push([day, {
        key,
        show,
        time: exact ? time.format(airAt) : null,
        firstEp: episodes[0] ?? null,
        lastEp: episodes.at(-1) ?? null,
        episodeName: entries.length === 1 ? first.name ?? null : null,
        releaseType: first.releaseType ?? null,
        premiere: show.type === 'tv' && episodes[0] === 1,
        finale: !!show.episodes && episodes.includes(show.episodes),
        aired,
        watching: watched.has(title._id),
        watch: onKamPlex ? { ep: onKamPlex.epNumber! } : movieReady && aired ? 'movie' : null
      }, exact ? airAt : this.scheduleDates.releaseDay(first.airAt, false).getTime()]);
    }
    rows.sort((a, b) => Number(!a[1].show.media) - Number(!b[1].show.media) || a[2] - b[2] ||
      a[1].show.title.localeCompare(b[1].show.title));
    return rows.map(([day, row]) => [day, row]);
  }

  private spy(): void {
    if (this.pinned) return;
    const groups = this.groups().map(ref => ref.nativeElement);
    if (!groups.length) return;
    const todayKey = this.scheduleDates.dayKey(this.today);
    if (window.scrollY < 10 && groups.some(group => group.dataset['day'] === todayKey)) {
      this.currentDay.set(todayKey);
      return;
    }
    const line = this.stripBottom() + 24;
    const current = groups.find(group => group.getBoundingClientRect().bottom > line) ?? groups[groups.length - 1];
    this.currentDay.set(current.dataset['day'] ?? todayKey);
  }

  private reduceMotion(): boolean {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  private stripBottom(): number {
    // Where the strip sits once stuck, not where it is now
    const strip = this.strip().nativeElement;
    return parseFloat(getComputedStyle(strip).top) + strip.offsetHeight;
  }
}
