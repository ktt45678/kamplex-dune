import { ChangeDetectionStrategy, Component, computed, effect, inject, ResourceRef, signal, untracked } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgTemplateOutlet, ViewportScroller } from '@angular/common';
import { HttpContext } from '@angular/common/http';
import { BreakpointObserver } from '@angular/cdk/layout';
import { Button } from 'ashen-ui/button';
import { InputText } from 'ashen-ui/input-text';
import { Select } from 'ashen-ui/select';
import { ListOption } from 'ashen-ui/listbox';
import { SelectButton, SelectOption } from 'ashen-ui/select-button';
import { Drawer, DrawerFooter } from 'ashen-ui/drawer';
import { Paginator, PageChangeEvent } from 'ashen-ui/paginator';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { catchError, combineLatest, finalize, first, forkJoin, map, Observable, of, Subscription, tap } from 'rxjs';

import { Media } from '../../../../core/models';
import { GenresService, MediaService, ProductionsService, RecentSearchesService, SeoService, TagsService } from '../../../../core/services';
import { MediaType } from '../../../../core/enums';
import { LANGUAGE_CODES } from '../../../../core/data';
import { MediaListComponent } from '../../../../shared/components/media-list';
import { RemoteFilterComponent, RemoteFilterItem, RemoteFilterLabels, RemoteFilterSource } from '../../components/remote-filter/remote-filter.component';
import { ErrorStateComponent } from '../../../../shared/components/error-state';
import { withoutErrorToast } from '../../../../core/tokens';

type SortOrder = 'asc' | 'desc';
export type BrowseSort = 'popular' | 'rating' | 'release' | 'added' | 'updated' | 'episodes' | 'title';
type EntityParam = 'genres' | 'tags' | 'studios' | 'producers';
type BrowseStatus = 'upcoming' | 'released' | 'airing' | 'aired';

interface BrowseFilters {
  type: MediaType | null;
  year: number | null;
  originalLang: string | null;
  status: BrowseStatus | null;
  sort: BrowseSort;
  order: SortOrder;
}

interface BrowseDraft extends BrowseFilters, Record<EntityParam, RemoteFilterItem[]> { }

interface BrowseQuery extends BrowseFilters, Record<EntityParam, string[]> {
  search: string;
  page: number;
}

interface BrowseFacet {
  param: 'type' | 'year' | 'originalLang' | EntityParam;
  value: string;
  name?: string;
}

@Component({
  standalone: true,
  selector: 'app-browse',
  templateUrl: './browse.component.html',
  styleUrl: './browse.component.scss',
  imports: [ErrorStateComponent, TranslocoDirective, ReactiveFormsModule, Button, InputText, Select, ListOption,
    SelectButton, SelectOption, Paginator, MediaListComponent, Drawer, DrawerFooter, NgTemplateOutlet,
    RemoteFilterComponent],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class BrowseComponent {
  private readonly browseSorts: Record<BrowseSort, { fields: string; order: SortOrder }> = {
    popular: { fields: 'views', order: 'desc' },
    rating: { fields: 'ratingAverage', order: 'desc' },
    release: { fields: 'releaseDate.year,releaseDate.month,releaseDate.day', order: 'desc' },
    added: { fields: '_id', order: 'desc' },
    updated: { fields: 'updatedAt', order: 'desc' },
    episodes: { fields: 'tv.lastEpisodeAt', order: 'desc' },
    title: { fields: 'title', order: 'asc' }
  };
  private readonly defaultSort: BrowseSort = 'popular';
  readonly itemsPerPage = 30;
  private readonly firstYear = 1950;
  private readonly listView = 'list';
  private readonly entityParams: EntityParam[] = ['genres', 'tags', 'studios', 'producers'];
  readonly statuses: BrowseStatus[] = ['upcoming', 'released', 'airing', 'aired'];

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly viewportScroller = inject(ViewportScroller);
  private readonly translocoService = inject(TranslocoService);
  private readonly mediaService = inject(MediaService);
  private readonly genresService = inject(GenresService);
  private readonly tagsService = inject(TagsService);
  private readonly productionsService = inject(ProductionsService);
  private readonly recentSearchesService = inject(RecentSearchesService);
  private readonly seoService = inject(SeoService);
  private readonly breakpointObserver = inject(BreakpointObserver);

  readonly MediaType = MediaType;
  readonly sortKeys = Object.keys(this.browseSorts) as BrowseSort[];
  readonly years = this.createYears();
  readonly searchControl = new FormControl('', { nonNullable: true, validators: [Validators.maxLength(100)] });
  readonly filtersOpen = signal(false);
  readonly draft = signal<BrowseDraft>(this.defaultFilters());
  readonly drawerSearchParams = this.entityParams.filter(param => param !== 'genres');
  readonly filterSources: Record<EntityParam, RemoteFilterSource> = {
    genres: query => this.genresService.findPage({ ...query, sort: 'asc(name)' }),
    tags: query => this.tagsService.findPage({ ...query, sort: 'asc(name)' }),
    studios: query => this.productionsService.findPage({ ...query, sort: 'asc(name)', role: 'studio' }),
    producers: query => this.productionsService.findPage({ ...query, sort: 'asc(name)', role: 'producer' })
  };
  private readonly mediaTranslation = toSignal(this.translocoService.selectTranslation('media'));
  readonly filterLabels = computed<Record<EntityParam, RemoteFilterLabels>>(() => {
    this.mediaTranslation();
    return {
      genres: {
        heading: this.translocoService.translate('media.browse.genres.label'),
        placeholder: this.translocoService.translate('media.browse.genres.label'),
        ariaLabel: this.translocoService.translate('media.browse.genres.search'),
        empty: this.translocoService.translate('media.browse.genres.empty'),
        summary: count => this.translocoService.translate('media.browse.genres.summary', { count }),
        removeAriaLabel: name => this.translocoService.translate('media.browse.genres.removeAriaLabel', { name })
      },
      tags: {
        heading: this.translocoService.translate('media.browse.tags.label'),
        placeholder: this.translocoService.translate('media.browse.tags.search'),
        ariaLabel: this.translocoService.translate('media.browse.tags.search'),
        empty: this.translocoService.translate('media.browse.tags.empty'),
        summary: count => this.translocoService.translate('media.browse.tags.selected', { count }),
        removeAriaLabel: name => this.translocoService.translate('media.browse.tags.removeAriaLabel', { name })
      },
      studios: {
        heading: this.translocoService.translate('media.browse.studios.label'),
        placeholder: this.translocoService.translate('media.browse.studios.search'),
        ariaLabel: this.translocoService.translate('media.browse.studios.search'),
        empty: this.translocoService.translate('media.browse.studios.empty'),
        summary: count => this.translocoService.translate('media.browse.studios.selected', { count }),
        removeAriaLabel: name => this.translocoService.translate('media.browse.studios.removeAriaLabel', { name })
      },
      producers: {
        heading: this.translocoService.translate('media.browse.producers.label'),
        placeholder: this.translocoService.translate('media.browse.producers.search'),
        ariaLabel: this.translocoService.translate('media.browse.producers.search'),
        empty: this.translocoService.translate('media.browse.producers.empty'),
        summary: count => this.translocoService.translate('media.browse.producers.selected', { count }),
        removeAriaLabel: name => this.translocoService.translate('media.browse.producers.removeAriaLabel', { name })
      }
    };
  });
  readonly editingFilters = signal(false);

  readonly phone = toSignal(this.breakpointObserver.observe('(max-width: 767px)').pipe(map(state => state.matches)), {
    initialValue: false
  });
  readonly drawerPosition = computed(() => this.phone() ? 'bottom' : 'end');

  private readonly queryParamMap = toSignal(this.route.queryParamMap, { requireSync: true });

  readonly query = computed<BrowseQuery>(() => {
    const params = this.queryParamMap();
    const type = params.get('type');
    const sortParam = params.get('sort');
    const sort = sortParam && sortParam in this.browseSorts ? sortParam as BrowseSort : this.defaultSort;
    const order = params.get('order');
    const year = Number(params.get('year'));
    const page = Number(params.get('page'));
    const status = params.get('status');
    return {
      search: params.get('search')?.trim() || '',
      type: type === MediaType.MOVIE || type === MediaType.TV ? type : null,
      genres: params.getAll('genres'),
      tags: params.getAll('tags'),
      studios: params.getAll('studios'),
      producers: params.getAll('producers'),
      year: Number.isInteger(year) && year > 0 ? year : null,
      originalLang: params.get('originalLang') || null,
      status: this.statuses.find(value => value === status) ?? null,
      sort,
      order: order === 'asc' || order === 'desc' ? order : this.browseSorts[sort].order,
      page: Number.isInteger(page) && page > 0 ? page : 1
    };
  });

  readonly viewMode = computed(() => this.queryParamMap().get('view') === this.listView ? 2 : 1);

  readonly hasFilters = computed(() => {
    const q = this.query();
    return !!(q.search || q.type || q.year || q.originalLang || q.status || this.entityParams.some(p => q[p].length));
  });

  readonly results = rxResource({
    params: () => this.query(),
    stream: ({ params }) => this.requestPage(params, params.page, withoutErrorToast())
  });

  readonly resultPage = computed(() => this.results.hasValue() ? this.results.value() : undefined);

  private readonly appended = signal<Media[]>([]);
  private appendRequest?: Subscription;
  readonly appendedPages = signal(0);
  readonly loadingMore = signal(false);
  readonly listed = computed(() => {
    const page = this.resultPage();
    return page && [...page.results, ...this.appended()];
  });
  readonly canLoadMore = computed(() => {
    const page = this.resultPage();
    return !!page && this.query().page + this.appendedPages() < page.totalPages;
  });

  readonly filterCount = computed(() => {
    const q = this.query();
    return (q.type ? 1 : 0) + (q.year ? 1 : 0) + (q.originalLang ? 1 : 0) + (q.status ? 1 : 0) +
      this.entityParams.reduce((count, p) => count + q[p].length, 0);
  });

  private readonly genreListWanted = signal(false);
  readonly allGenres = rxResource({
    params: () => this.genreListWanted() || undefined,
    stream: () => this.genresService.findAll({ sort: 'asc(name)' })
  });
  readonly genreList = computed(() => this.allGenres.hasValue() ? this.allGenres.value() : []);
  readonly draftGenreIds = computed(() => new Set(this.draft().genres.map(genre => genre._id)));
  readonly genreRows = computed(() => this.genreList().map(genre => ({
    ...genre,
    on: this.draftGenreIds().has(genre._id)
  })));

  private readonly knownItems = new Map<string, RemoteFilterItem>();

  readonly selected: Record<EntityParam, ResourceRef<RemoteFilterItem[] | undefined>> = {
    genres: this.selectedItems('genres', id => this.genresService.findOne(id)),
    tags: this.selectedItems('tags', id => this.tagsService.findOne(id)),
    studios: this.selectedItems('studios', id => this.productionsService.findOne(id)),
    producers: this.selectedItems('producers', id => this.productionsService.findOne(id))
  };

  readonly picks = computed(() => this.entityParams.filter(param => param !== 'genres')
    .flatMap(param => (this.selected[param].value() ?? []).map(item => ({ param, item }))));

  readonly facet = computed<BrowseFacet | null>(() => {
    const q = this.query();
    const used = [q.search, q.type, q.year, q.originalLang, q.status,
      ...this.entityParams.map(p => q[p].length)].filter(Boolean).length;
    if (used !== 1) return null;
    if (q.type) return { param: 'type', value: q.type };
    if (q.year) return { param: 'year', value: String(q.year), name: String(q.year) };
    const param = this.entityParams.find(p => q[p].length === 1);
    if (param) return { param, value: q[param][0], name: this.selected[param].value()?.[0]?.name };
    if (q.originalLang) {
      return { param: 'originalLang', value: q.originalLang,
        name: this.languages().find(l => l.value === q.originalLang)?.label };
    }
    return null;
  });

  readonly barHidden = computed(() => !!this.facet() && !this.editingFilters());

  readonly languages = toSignal(this.translocoService.selectTranslation('languages').pipe(
    first(),
    map(t => LANGUAGE_CODES.map(code => ({ value: code, label: t[code] || code })).sort((a,
      b) => a.label.localeCompare(b.label)))
  ), { initialValue: [] });

  constructor() {
    effect(() => {
      this.query();
      untracked(() => this.resetAppended());
    });
    effect(() => {
      const { search } = this.query();
      untracked(() => {
        this.searchControl.setValue(search, { emitEvent: false });
        search && this.recentSearchesService.add(search);
      });
    });
    effect(() => {
      const search = this.query().search;
      const facet = this.facet();
      untracked(() => this.updateSeo(search, facet));
    });
  }

  onSearchSubmit(): void {
    if (this.searchControl.invalid) return;
    this.updateQuery({ search: this.searchControl.value.trim() || null });
  }

  clearSearch(): void {
    this.searchControl.setValue('');
    this.updateQuery({ search: null });
  }

  setType(type: unknown): void {
    this.updateQuery({ type: type || null });
  }

  setYear(year: unknown): void {
    this.updateQuery({ year: year || null });
  }

  setSort(sort: unknown): void {
    this.updateQuery({ sort: sort === this.defaultSort ? null : sort, order: null });
  }

  toggleOrder(): void {
    const { sort, order } = this.query();
    const next = order === 'asc' ? 'desc' : 'asc';
    this.updateQuery({ order: next === this.browseSorts[sort].order ? null : next });
  }

  setView(view: unknown): void {
    this.router.navigate([], {
      queryParams: { view: view === this.listView ? this.listView : null },
      queryParamsHandling: 'merge',
      replaceUrl: true
    });
  }

  setFilterItems(param: EntityParam, items: RemoteFilterItem[]): void {
    this.remember(items);
    this.updateQuery({ [param]: this.toIds(items) });
  }

  openFilters(): void {
    this.genreListWanted.set(true);
    const { type, year, originalLang, status, sort, order } = this.query();
    this.draft.set({
      type, year, originalLang, status, sort, order,
      genres: this.selected.genres.value() ?? [],
      tags: this.selected.tags.value() ?? [],
      studios: this.selected.studios.value() ?? [],
      producers: this.selected.producers.value() ?? []
    });
    this.filtersOpen.set(true);
  }

  onChip(key: 'type' | 'status' | 'genre' | 'sort', value: string | null): void {
    switch (key) {
      case 'status':
        this.draft.update(d => ({ ...d, status: this.statuses.find(status => status === value) ?? null }));
        break;
      case 'type':
        this.draft.update(d => ({ ...d, type: value === MediaType.MOVIE || value === MediaType.TV ? value : null }));
        break;
      case 'genre':
        this.toggleDraftGenre(value);
        break;
      case 'sort':
        this.setDraftSort(value);
        break;
    }
  }

  private toggleDraftGenre(id: string | null): void {
    const genre = this.genreList().find(g => g._id === id);
    if (!genre) return;
    this.draft.update(d => ({
      ...d,
      genres: this.draftGenreIds().has(genre._id) ? d.genres.filter(g => g._id !== genre._id) : [...d.genres, genre]
    }));
  }

  private setDraftSort(value: string | null): void {
    if (!value || !(value in this.browseSorts)) return;
    const sort = value as BrowseSort;
    this.draft.update(d => ({ ...d, sort, order: this.browseSorts[sort].order }));
  }

  setDraftYear(year: unknown): void {
    this.draft.update(d => ({ ...d, year: typeof year === 'number' ? year : null }));
  }

  setDraftLanguage(language: unknown): void {
    this.draft.update(d => ({ ...d, originalLang: typeof language === 'string' && language ? language : null }));
  }

  setDraftItems(param: EntityParam, items: RemoteFilterItem[]): void {
    this.draft.update(d => ({ ...d, [param]: items }));
  }

  setDraftOrder(order: unknown): void {
    if (order === 'asc' || order === 'desc') this.draft.update(d => ({ ...d, order }));
  }

  resetDraft(): void {
    this.draft.set(this.defaultFilters());
  }

  applyFilters(): void {
    const draft = this.draft();
    const { type, year, originalLang, status, sort, order } = draft;
    this.remember(draft.genres);
    this.remember(draft.tags);
    this.remember(draft.studios);
    this.remember(draft.producers);
    this.updateQuery({
      type, year, originalLang, status,
      genres: this.toIds(draft.genres),
      tags: this.toIds(draft.tags),
      studios: this.toIds(draft.studios),
      producers: this.toIds(draft.producers),
      sort: sort === this.defaultSort ? null : sort,
      order: order === this.browseSorts[sort].order ? null : order
    });
    this.filtersOpen.set(false);
  }

  removeItem(param: EntityParam, id: string): void {
    this.updateQuery({ [param]: this.query()[param].filter(value => value !== id) });
  }

  clearAll(): void {
    this.editingFilters.set(true);
    this.searchControl.setValue('');
    this.router.navigate([], { queryParams: { view: this.viewMode() === 2 ? this.listView : null } });
  }

  onPageChange(event: PageChangeEvent): void {
    this.router.navigate([], {
      queryParams: { page: event.page > 0 ? event.page + 1 : null },
      queryParamsHandling: 'merge'
    });
    this.viewportScroller.scrollToPosition([0, 0]);
  }

  loadMore(): void {
    if (this.loadingMore() || !this.canLoadMore()) return;
    const query = this.query();
    this.loadingMore.set(true);
    this.appendRequest = this.requestPage(query, query.page + this.appendedPages() + 1)
      .pipe(finalize(() => this.loadingMore.set(false))).subscribe(page => {
        const shown = new Set(this.listed()?.map(media => media._id));
        this.appended.update(list => [...list, ...page.results.filter(media => !shown.has(media._id))]);
        this.appendedPages.update(count => count + 1);
      });
  }

  private resetAppended(): void {
    this.appendRequest?.unsubscribe();
    this.loadingMore.set(false);
    this.appended.set([]);
    this.appendedPages.set(0);
  }

  private requestPage(query: BrowseQuery, page: number, context?: HttpContext) {
    return this.mediaService.findPage({
      search: query.search || undefined,
      type: query.type ?? undefined,
      genres: query.genres,
      tags: query.tags,
      studios: query.studios,
      producers: query.producers,
      year: query.year ?? undefined,
      originalLang: query.originalLang ?? undefined,
      status: query.status ?? undefined,
      sort: `${query.order}(${this.browseSorts[query.sort].fields})`,
      page,
      limit: this.itemsPerPage
    }, context);
  }

  private updateQuery(changes: Params): void {
    this.editingFilters.set(true);
    this.router.navigate([], { queryParams: { ...changes, page: null }, queryParamsHandling: 'merge' });
  }

  private updateSeo(search: string, facet: BrowseFacet | null): void {
    const noindex = !!search;
    if (facet?.param === 'type') {
      this.translocoService.selectTranslate<string>(`listPaths.${facet.value}`, {}, 'media').pipe(first())
        .subscribe(name => this.setFacetSeo(name, facet, noindex));
    } else if (facet?.name) {
      this.setFacetSeo(facet.name, facet, noindex);
    } else {
      combineLatest([
        this.translocoService.selectTranslate<string>('pageTitles.browse'),
        this.translocoService.selectTranslate<string>('seo.browse')
      ]).pipe(first()).subscribe(([title, description]) => {
        this.seoService.set({ title, description, canonicalPath: '/browse', noindex });
      });
    }
  }

  private setFacetSeo(name: string, facet: BrowseFacet, noindex: boolean): void {
    this.translocoService.selectTranslate<string>('seo.list', { name }).pipe(first()).subscribe(description => {
      this.seoService.set({
        title: name,
        description,
        canonicalPath: `/browse?${facet.param}=${encodeURIComponent(facet.value)}`,
        noindex
      });
    });
  }

  private toIds(items: RemoteFilterItem[]): string[] | null {
    return items.length ? items.map(item => item._id) : null;
  }

  private selectedItems(param: EntityParam, find: (id: string) => Observable<RemoteFilterItem>) {
    return rxResource({
      params: () => this.query()[param],
      stream: ({ params }) => params.length ? forkJoin(params.map(id => {
        const known = this.knownItems.get(id);
        // Ids from old links can point to deleted items, which are left out
        return known ? of(known) : find(id).pipe(tap(item => this.knownItems.set(id, item)),
          catchError(() => of(null)));
      })).pipe(map(items => items.filter(item => item !== null))) : of([])
    });
  }

  private remember(items: RemoteFilterItem[]): void {
    items.forEach(item => this.knownItems.set(item._id, item));
  }

  private defaultFilters(): BrowseDraft {
    return {
      type: null,
      genres: [],
      tags: [],
      studios: [],
      producers: [],
      year: null,
      originalLang: null,
      status: null,
      sort: this.defaultSort,
      order: this.browseSorts[this.defaultSort].order
    };
  }

  private createYears(): number[] {
    const lastYear = new Date().getFullYear() + 1;
    return Array.from({ length: lastYear - this.firstYear + 1 }, (_, i) => lastYear - i);
  }
}
