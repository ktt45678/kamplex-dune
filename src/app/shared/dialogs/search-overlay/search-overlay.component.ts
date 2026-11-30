import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, signal, viewChild, viewChildren } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { catchError, debounceTime, EMPTY, first, fromEvent, map, Observable, of, Subject, switchMap, takeUntil } from 'rxjs';

import { DestroyService, GenresService, MediaService, ProductionsService, RecentSearchesService, TagsService } from '../../../core/services';
import { Media, Paginated } from '../../../core/models';
import { MediaType } from '../../../core/enums';
import { TimePipe } from '../../pipes/date-time-pipe';
import { ActiveToken, SearchFilter, SearchFilterKey, SearchQueryService } from './search-query.service';
import { ImageSrcDirective } from '../../directives/image-src';

interface FilterOption {
  value: string;
  label: string;
}

@Component({
  standalone: true,
  selector: 'app-search-overlay',
  templateUrl: './search-overlay.component.html',
  styleUrl: './search-overlay.component.scss',
  imports: [TranslocoDirective, RouterLink, ImageSrcDirective, TimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [DestroyService, SearchQueryService]
})
export class SearchOverlayComponent {
  private readonly suggestionLimit = 8;
  private readonly literalToken = /(?:^|\s)(type|year):(\S+)\s$/i;

  private readonly router = inject(Router);
  private readonly destroyService = inject(DestroyService);
  private readonly translocoService = inject(TranslocoService);
  private readonly mediaService = inject(MediaService);
  private readonly genresService = inject(GenresService);
  private readonly tagsService = inject(TagsService);
  private readonly productionsService = inject(ProductionsService);
  private readonly recentSearchesService = inject(RecentSearchesService);
  private readonly searchQueryService = inject(SearchQueryService);
  private readonly suggest$ = new Subject<ActiveToken>();
  private readonly search$ = new Subject<Observable<Paginated<Media>>>();

  MediaType = MediaType;

  readonly skeletonRows = [0, 1, 2, 3];
  readonly prefixes = this.searchQueryService.prefixes;
  readonly recentSearches = this.recentSearchesService.list;

  readonly query = signal('');
  readonly filters = signal<SearchFilter[]>([]);
  readonly activeToken = signal<ActiveToken | null>(null);
  private readonly lastWord = signal('');
  readonly prefixMatches = computed(() => {
    const word = this.lastWord().toLowerCase();
    return word ? this.prefixes.filter(prefix => prefix.key.startsWith(word)) : [];
  });
  readonly suggestions = signal<FilterOption[] | null>(null);
  readonly searchResults = signal<Media[] | null>(null);
  readonly selectedIndex = signal<number>(-1);

  readonly mode = computed<'idle' | 'suggest' | 'results'>(() => {
    if (this.activeToken()) return 'suggest';
    return this.query() || this.filters().length ? 'results' : 'idle';
  });
  readonly optionCount = computed(() => {
    switch (this.mode()) {
      case 'idle': return this.prefixes.length + this.recentSearches().length;
      case 'suggest': return this.suggestions()?.length || 0;
      default: return this.prefixMatches().length + (this.searchResults()?.length || 0);
    }
  });
  readonly browseParams = computed(() => {
    const params: Record<string, string | string[]> = {};
    if (this.query()) params['search'] = this.query();
    const names: Record<SearchFilterKey, string> = {
      type: 'type', year: 'year', language: 'originalLang', genre: 'genres', tag: 'tags', studio: 'studios',
      producer: 'producers'
    };
    for (const filter of this.filters()) {
      const name = names[filter.key];
      params[name] = this.searchQueryService.singleValueKeys.includes(filter.key) ? filter.value : [...(params[name] ??
        []), filter.value];
    }
    return params;
  });

  private lastInput = '';

  inputSearch = viewChild<ElementRef<HTMLInputElement>>('inputSearch');
  searchOptions = viewChildren<ElementRef<HTMLElement>>('searchOption');

  constructor() {
    this.suggest$.pipe(
      switchMap(token => this.loadOptions(token).pipe(catchError(() => of([])))),
      takeUntil(this.destroyService)
    ).subscribe(options => {
      this.suggestions.set(options);
      this.selectedIndex.set(options.length ? 0 : -1);
    });
    this.search$.pipe(
      switchMap(request => request.pipe(catchError(() => of({ results: [] })))),
      takeUntil(this.destroyService)
    ).subscribe(paginated => this.searchResults.set(paginated.results));
    effect(() => {
      const inputSearch = this.inputSearch();
      if (!inputSearch) return;
      inputSearch.nativeElement.focus();
      this.listenInputSearch(inputSearch);
    });
  }

  listenInputSearch(inputSearch: ElementRef<HTMLInputElement>): void {
    fromEvent<Event>(inputSearch.nativeElement, 'input').pipe(
      debounceTime(200),
      takeUntil(this.destroyService)
    ).subscribe(event => this.readInput((<HTMLInputElement>event.target).value));
    fromEvent<KeyboardEvent>(inputSearch.nativeElement, 'keydown').pipe(
      takeUntil(this.destroyService)
    ).subscribe(event => this.onSearchInputKeydown(event));
    fromEvent<KeyboardEvent>(inputSearch.nativeElement, 'keyup').pipe(
      takeUntil(this.destroyService)
    ).subscribe(event => this.onSearchInputKeyup(event));
  }

  private readInput(raw: string): void {
    this.lastInput = raw;
    if (this.commitLiteral(raw)) return;
    const token = this.searchQueryService.findActiveToken(raw);
    this.activeToken.set(token);
    if (token) {
      this.lastWord.set('');
      this.query.set(raw.slice(0, token.start).trim());
      this.suggestions.set(null);
      this.selectedIndex.set(-1);
      this.suggest$.next(token);
      return;
    }
    this.lastWord.set(/(\S+)$/.exec(raw)?.[1] ?? '');
    const value = raw.trim();
    if (value === this.query() && this.searchResults()) return;
    this.query.set(value);
    this.runSearch();
  }

  private commitLiteral(raw: string): boolean {
    // `year:2020 ` and `type:movie ` are complete after a space
    const match = this.literalToken.exec(raw);
    if (!match) return false;
    const key = match[1].toLowerCase() as SearchFilterKey;
    const option = key === 'year' ? this.yearOption(match[2]) : this.typeOptions(match[2])[0];
    if (!option) return false;
    this.addFilter(key, option);
    this.setInput(raw.slice(0, match.index).trimEnd());
    return true;
  }

  private setInput(value: string): void {
    const input = this.inputSearch()?.nativeElement;
    if (input) {
      input.value = value && !value.endsWith(' ') ? `${value} ` : value;
      input.focus();
    }
    this.readInput(value);
  }

  private addFilter(key: SearchFilterKey, option: FilterOption): void {
    this.filters.update(filters => {
      const rest = this.searchQueryService.singleValueKeys.includes(key) ? filters.filter(filter => filter.key !== key)
        : filters.filter(filter => filter.key !== key || filter.value !== option.value);
      return [...rest, { key, value: option.value, label: option.label }];
    });
  }

  chooseSuggestion(option: FilterOption): void {
    const token = this.activeToken();
    const input = this.inputSearch()?.nativeElement;
    if (!token || !input) return;
    this.addFilter(token.key, option);
    this.activeToken.set(null);
    this.setInput(input.value.slice(0, token.start).trimEnd());
  }

  removeFilter(filter: SearchFilter): void {
    this.filters.update(filters => filters.filter(item => item !== filter));
    this.inputSearch()?.nativeElement.focus();
    this.runSearch();
  }

  completePrefix(key: SearchFilterKey): void {
    const input = this.inputSearch()?.nativeElement;
    if (!input) return;
    input.value = `${input.value.replace(/\S+$/, '')}${key}:`;
    input.focus();
    this.readInput(input.value);
  }

  usePrefix(key: SearchFilterKey): void {
    const input = this.inputSearch()?.nativeElement;
    if (!input) return;
    const text = input.value.trimEnd();
    input.value = `${text ? `${text} ` : ''}${key}:`;
    input.focus();
    this.readInput(input.value);
  }

  useRecentSearch(query: string): void {
    const input = this.inputSearch()?.nativeElement;
    if (input) {
      input.value = query;
      input.focus();
    }
    this.readInput(query);
  }

  removeRecentSearch(query: string): void {
    this.recentSearchesService.remove(query);
    this.selectedIndex.update(index => Math.min(index, this.optionCount() - 1));
    this.inputSearch()?.nativeElement.focus();
  }

  clearRecentSearches(): void {
    this.recentSearchesService.clear();
    this.selectedIndex.set(-1);
    this.inputSearch()?.nativeElement.focus();
  }

  saveQuery(): void {
    if (this.query()) this.recentSearchesService.add(this.query());
  }

  onSearchInputKeydown(event: KeyboardEvent) {
    switch (event.key) {
      case 'ArrowUp':
      case 'ArrowDown':
        event.preventDefault();
        break;
      case 'Tab': {
        const option = this.mode() === 'suggest' ? this.suggestions()?.[this.selectedIndex()] : undefined;
        const prefix = this.mode() === 'results' ? this.prefixMatches()[Math.max(this.selectedIndex(), 0)] : undefined;
        if (option || prefix)
          event.preventDefault();
        if (option)
          this.chooseSuggestion(option);
        else if (prefix)
          this.completePrefix(prefix.key);
        break;
      }
      case 'Backspace': {
        const input = <HTMLInputElement>event.target;
        const last = this.filters().at(-1);
        if (!input.value && last)
          this.removeFilter(last);
        break;
      }
    }
  }

  onSearchInputKeyup(event: KeyboardEvent) {
    const count = this.optionCount();
    switch (event.key) {
      case 'ArrowUp':
        if (!count) break;
        this.selectedIndex.update(value => value - 1 < 0 ? count - 1 : value - 1);
        this.scrollToSelectedIndex();
        break;
      case 'ArrowDown':
        if (!count) break;
        this.selectedIndex.update(value => value + 1 >= count ? 0 : value + 1);
        this.scrollToSelectedIndex();
        break;
      case 'Delete': {
        const recent = this.selectedRecent();
        if (recent)
          this.removeRecentSearch(recent);
        break;
      }
      case 'Enter':
        this.onEnter((<HTMLInputElement>event.target).value);
        break;
    }
  }

  private onEnter(raw: string): void {
    // Enter can land before the debounce
    if (!this.selectedIdleOption()) this.syncInput(raw);
    switch (this.mode()) {
      case 'idle': {
        const index = this.selectedIndex();
        if (index > -1 && index < this.prefixes.length)
          this.usePrefix(this.prefixes[index].key);
        const recent = this.selectedRecent();
        if (recent)
          this.useRecentSearch(recent);
        break;
      }
      case 'suggest': {
        const option = this.suggestions()?.[this.selectedIndex()];
        if (option)
          this.chooseSuggestion(option);
        break;
      }
      default: {
        const prefix = this.prefixMatches()[this.selectedIndex()];
        if (prefix) {
          this.completePrefix(prefix.key);
          break;
        }
        this.saveQuery();
        const selectedMedia = this.searchResults()?.[this.selectedIndex() - this.prefixMatches().length];
        if (selectedMedia)
          this.router.navigate(['/details', selectedMedia._id]);
        else this.router.navigate(['/browse'], { queryParams: this.browseParams() });
      }
    }
  }

  private selectedIdleOption(): boolean {
    return this.mode() === 'idle' && this.selectedIndex() > -1;
  }

  private syncInput(raw: string): void {
    if (raw !== this.lastInput) this.readInput(raw);
  }

  private selectedRecent(): string | undefined {
    return this.mode() === 'idle' ? this.recentSearches()[this.selectedIndex() - this.prefixes.length] : undefined;
  }

  scrollToSelectedIndex() {
    const optionEl = this.searchOptions()[this.selectedIndex()];
    if (!optionEl)
      return;
    optionEl.nativeElement.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  private runSearch(): void {
    this.selectedIndex.set(-1);
    this.searchResults.set(null);
    if (this.mode() !== 'results') {
      this.search$.next(EMPTY);
      return;
    }
    const value = (key: SearchFilterKey) => this.filters().find(filter => filter.key === key)?.value;
    const values = (key: SearchFilterKey) => this.filters().filter(filter => filter.key === key).map(filter => filter.value);
    const year = Number(value('year'));
    this.search$.next(this.mediaService.findPage({
      page: 1,
      limit: 10,
      search: this.query() || undefined,
      type: value('type'),
      year: year || undefined,
      originalLang: value('language'),
      genres: values('genre'),
      tags: values('tag'),
      studios: values('studio'),
      producers: values('producer')
    }));
  }

  private loadOptions(token: ActiveToken): Observable<FilterOption[]> {
    const query = { limit: this.suggestionLimit, search: token.partial || undefined, sort: 'asc(name)' };
    const toOptions = (page: { results: { _id: string; name: string }[] }) =>
      page.results.map(item => ({ value: item._id, label: item.name }));
    switch (token.key) {
      case 'type':
        return of(this.typeOptions(token.partial));
      case 'year':
        return of(this.yearOptions(token.partial));
      case 'language':
        return this.languageOptions(token.partial);
      case 'genre':
        return this.genresService.findPage(query).pipe(map(toOptions));
      case 'tag':
        return this.tagsService.findPage(query).pipe(map(toOptions));
      case 'studio':
        return this.productionsService.findPage({ ...query, role: 'studio' }).pipe(map(toOptions));
      case 'producer':
        return this.productionsService.findPage({ ...query, role: 'producer' }).pipe(map(toOptions));
    }
  }

  private typeOptions(partial: string): FilterOption[] {
    const search = partial.toLowerCase();
    return [
      { value: MediaType.MOVIE as string, label: this.translocoService.translate('media.mediaTypes.movie'),
        alias: 'movie film' },
      { value: MediaType.TV as string, label: this.translocoService.translate('media.mediaTypes.tvShow'),
        alias: 'tv show series' }
    ].filter(option => !search || option.alias.includes(search) || option.label.toLowerCase().includes(search))
      .map(({ value, label }) => ({ value, label }));
  }

  private yearOption(value: string): FilterOption | undefined {
    return /^\d{4}$/.test(value) ? { value, label: value } : undefined;
  }

  private yearOptions(partial: string): FilterOption[] {
    const current = new Date().getFullYear();
    const exact = this.yearOption(partial);
    if (exact) return [exact];
    const years = Array.from({ length: 100 }, (_, i) => String(current - i));
    return years.filter(year => year.startsWith(partial)).slice(0, this.suggestionLimit).map(year => ({
      value: year,
      label: year
    }));
  }

  private languageOptions(partial: string): Observable<FilterOption[]> {
    const search = partial.toLowerCase();
    return this.translocoService.selectTranslation('languages').pipe(first(), map(languages =>
      Object.entries(languages as Record<string, string>)
        .filter(([code, name]) => !search || code.toLowerCase() === search || name.toLowerCase().includes(search))
        .slice(0, this.suggestionLimit)
        .map(([code, name]) => ({ value: code, label: name }))
    ));
  }
}
