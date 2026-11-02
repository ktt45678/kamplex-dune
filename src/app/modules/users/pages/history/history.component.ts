import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit, Renderer2 } from '@angular/core';
import { NgClass } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { DialogService } from 'ashen-ui/dialog';
import { ProgressBar } from 'ashen-ui/progress-bar';
import { Tooltip } from 'ashen-ui/tooltip';
import { TableStyle } from 'ashen-ui/table';
import { Button } from 'ashen-ui/button';
import { Select } from 'ashen-ui/select';
import { ListOption } from 'ashen-ui/listbox';
import { RadioGroup, Radio } from 'ashen-ui/radio-group';
import { DatePicker } from 'ashen-ui/date-picker';
import { SelectButton, SelectOption } from 'ashen-ui/select-button';
import { ToggleButton } from 'ashen-ui/toggle-button';
import { TranslocoService, TranslocoDirective } from '@jsverse/transloco';
import { LazyLoadImageModule } from 'ng-lazyload-image';
import { InfiniteScrollDirective } from 'ngx-infinite-scroll';
import { first, take, takeUntil } from 'rxjs';

import { CursorPageHistoryDto } from '../../../../core/dto/history';
import { DropdownOptionDto } from '../../../../core/dto/media';
import { CursorPaginated, Genre, HistoryGroup, HistoryGroupable, Media, UserDetails } from '../../../../core/models';
import { AuthService, DestroyService, GenresService, HistoryService, ItemDataService, MediaService } from '../../../../core/services';
import { isHistoryYearGroup, translocoEscape } from '../../../../core/utils';
import { AutoComplete, AutoCompleteSummaryTemplate } from 'ashen-ui/autocomplete';
import { AddToPlaylistComponent } from '../../../../shared/dialogs/add-to-playlist';
import { ThumbhashUrlPipe } from '../../../../shared/pipes/placeholder-pipe/thumbhash-url/thumbhash-url.pipe';
import { RelativeDatePipe } from '../../../../shared/pipes/date-time-pipe/relative-date/relative-date.pipe';
import { DateAltPipe } from '../../../../shared/pipes/date-time-pipe/date-alt/date-alt.pipe';
import { MenuItemDirective } from '../../../../shared/directives/cdk-menu-custom/menu-item/menu-item.directive';
import { MenuDirective } from '../../../../shared/directives/cdk-menu-custom/menu/menu.directive';
import { MenuTriggerDirective } from '../../../../shared/directives/cdk-menu-custom/menu-trigger/menu-trigger.directive';
import { DisabledControlDirective } from '../../../../shared/directives/form-directive/disabled-control/disabled-control.directive';
import { FormHandlerDirective } from '../../../../shared/directives/form-directive/form-handler/form-handler.directive';
import { HistoryCardComponent } from '../../components/history-card/history-card.component';
import { SkeletonComponent } from '../../../../shared/components/skeleton/skeleton.component';

interface FilterHistoryForm {
  startDate: FormControl<Date | null>;
  endDate: FormControl<Date | null>;
  media: FormControl<Media[] | null>;
  mediaType: FormControl<string | null>;
  mediaOriginalLanguage: FormControl<string | null>;
  mediaYear: FormControl<number | null>;
  mediaGenres: FormControl<Genre[] | null>;
}

@Component({
  standalone: true,
  selector: 'app-history',
  templateUrl: './history.component.html',
  styleUrls: ['./history.component.scss'],
  providers: [HistoryService, ItemDataService, DestroyService],
  imports: [TranslocoDirective, ToggleButton, Tooltip, SelectButton, SelectOption, ReactiveFormsModule, FormHandlerDirective, DatePicker, DisabledControlDirective, AutoComplete, AutoCompleteSummaryTemplate, RadioGroup, Radio, Select, ListOption, Button, NgClass, InfiniteScrollDirective, HistoryCardComponent, SkeletonComponent, TableStyle, LazyLoadImageModule, ProgressBar, RouterLink, MenuTriggerDirective, MenuDirective, MenuItemDirective, DateAltPipe, RelativeDatePipe, ThumbhashUrlPipe],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HistoryComponent implements OnInit, OnDestroy {
  filterHistoryForm: FormGroup<FilterHistoryForm>;
  paginateHistoryOptions: Omit<CursorPageHistoryDto, 'pageToken' | 'limit'>;
  showFilterForm: boolean = true;
  compareById = (a: any, b: any) => a._id === b._id;
  loadingHistoryList: boolean = false;
  loadingMoreHistoryList: boolean = false;
  historyLimit: number = 30;
  historyList?: CursorPaginated<HistoryGroupable>;
  historyGroupList?: CursorPaginated<HistoryGroup>;
  mediaSuggestions: Media[] = [];
  genreSuggestions: Genre[] = [];
  userId: string | null = null;
  currentUser!: UserDetails | null;
  skeletonArray: Array<any>;
  yearOptions: DropdownOptionDto[] = [];
  typeOptions: DropdownOptionDto[] = [];
  genreOptions: DropdownOptionDto[] = [];
  languages: DropdownOptionDto[] = [];
  maxCalendarDate: Date;
  listViewMode: 1 | 2 = 1;
  isYearGroup = isHistoryYearGroup;

  constructor(private ref: ChangeDetectorRef, private renderer: Renderer2, private route: ActivatedRoute,
    private translocoService: TranslocoService, private dialogService: DialogService,
    private authService: AuthService,
    private historyService: HistoryService, private genresService: GenresService,
    private mediaService: MediaService, private itemDataService: ItemDataService, private destroyService: DestroyService) {
    this.skeletonArray = new Array(this.historyLimit);
    this.maxCalendarDate = new Date();
    this.filterHistoryForm = new FormGroup<FilterHistoryForm>({
      startDate: new FormControl(),
      endDate: new FormControl(),
      media: new FormControl(),
      mediaType: new FormControl(),
      mediaOriginalLanguage: new FormControl(),
      mediaYear: new FormControl(),
      mediaGenres: new FormControl()
    });
    this.paginateHistoryOptions = {};
  }

  ngOnInit(): void {
    this.loadHistoryList(true);
    this.yearOptions = this.itemDataService.createYearList();
    this.itemDataService.createLanguageList().subscribe({
      next: languages => this.languages = languages
    });
    this.translocoService.selectTranslation('media').pipe(first()).subscribe(t => {
      this.typeOptions = [
        { value: 'movie', label: t['mediaTypes.movie'] },
        { value: 'tv', label: t['mediaTypes.tvShow'] }
      ];
    });
    this.route.parent?.paramMap.pipe(takeUntil(this.destroyService)).subscribe(params => {
      this.userId = params.get('id');
      this.ref.markForCheck();
    });
    this.authService.currentUser$.pipe(takeUntil(this.destroyService)).subscribe(user => {
      this.currentUser = user;
      this.ref.markForCheck();
    });
  }

  loadHistoryList(resetList?: boolean, pageToken?: string): void {
    if (resetList)
      this.loadingHistoryList = true;
    else
      this.loadingMoreHistoryList = true;
    this.historyService.findPage({ pageToken, limit: this.historyLimit, ...this.paginateHistoryOptions }).subscribe(newGroupList => {
      this.appendHistoryList(newGroupList);
      this.appendHistoryGroupList(newGroupList);
    }).add(() => {
      if (resetList)
        this.loadingHistoryList = false;
      else
        this.loadingMoreHistoryList = false;
      this.ref.markForCheck();
    });
  }

  appendHistoryList(newList: CursorPaginated<HistoryGroupable>, resetList?: boolean): void {
    if (!this.historyList || resetList) {
      this.historyList = {
        hasNextPage: newList.hasNextPage,
        nextPageToken: newList.nextPageToken,
        prevPageToken: newList.prevPageToken,
        totalResults: newList.totalResults,
        results: [...newList.results]
      };
      return;
    }
    this.historyList = {
      hasNextPage: newList.hasNextPage,
      nextPageToken: newList.nextPageToken,
      prevPageToken: newList.prevPageToken,
      totalResults: newList.totalResults,
      results: [...this.historyList.results, ...newList.results]
    };
  }

  appendHistoryGroupList(newList: CursorPaginated<HistoryGroupable>, resetList?: boolean): void {
    const groupList = newList.results.reduce<HistoryGroup[]>((r, a) => {
      let index = r.findIndex(g => g.groupByDate === a.groupByDate);
      if (index === -1)
        index = r.push({ groupByDate: a.groupByDate, historyList: [] }) - 1;
      r[index].historyList.push(a);
      return r;
    }, []);
    if (!this.historyGroupList || resetList) {
      this.historyGroupList = {
        hasNextPage: newList.hasNextPage,
        nextPageToken: newList.nextPageToken,
        prevPageToken: newList.prevPageToken,
        totalResults: newList.totalResults,
        results: [...groupList]
      };
      return;
    }
    if (this.historyGroupList.nextPageToken === newList.nextPageToken
      && this.historyGroupList.prevPageToken === newList.prevPageToken)
      return;
    this.historyGroupList = {
      hasNextPage: newList.hasNextPage,
      nextPageToken: newList.nextPageToken,
      prevPageToken: newList.prevPageToken,
      totalResults: newList.totalResults,
      results: [...this.historyGroupList.results]
    };
    groupList.forEach(result => {
      const findObj = this.historyGroupList!.results.find(r => r.groupByDate === result.groupByDate);
      if (!findObj)
        this.historyGroupList!.results.push(result)
      else
        findObj.historyList.push(...result.historyList);
    });
  }

  onScroll(): void {
    if (!this.historyList || !this.historyList.hasNextPage) return;
    this.loadHistoryList(false, this.historyList.nextPageToken);
  }

  loadGenreSuggestions(search: string): void {
    if (search.length > 250)
      return;
    this.genresService.findPage({ search, limit: 10 }).subscribe({
      next: data => this.genreSuggestions = data.results
    }).add(() => this.ref.markForCheck());
  }

  loadMediaSuggestions(search: string): void {
    if (search.length < 2 || search.length > 250)
      return;
    this.mediaService.findPage({ search, limit: 10 }).subscribe({
      next: data => this.mediaSuggestions = data.results
    }).add(() => this.ref.markForCheck());
  }

  onFilterHistoryFormSubmit(): void {
    if (this.filterHistoryForm.invalid) return;
    const formValue = this.filterHistoryForm.getRawValue();
    let mediaIds = undefined;
    let mediaGenres = undefined;
    let startDate = undefined;
    let endDate = undefined;
    if (formValue.media)
      mediaIds = formValue.media.map(m => m._id);
    if (formValue.mediaGenres)
      mediaGenres = formValue.mediaGenres.map(g => g._id);
    if (formValue.startDate) {
      formValue.startDate.setHours(0, 0, 0, 0);
      startDate = formValue.startDate.toJSON();
    }
    if (formValue.endDate) {
      formValue.endDate.setHours(23, 59, 59, 999);
      endDate = formValue.endDate.toJSON();
    }
    this.paginateHistoryOptions = {
      startDate,
      endDate,
      mediaIds,
      mediaGenres,
      mediaType: formValue.mediaType,
      mediaOriginalLanguage: formValue.mediaOriginalLanguage,
      mediaYear: formValue.mediaYear
    };
    this.historyList = undefined;
    this.historyGroupList = undefined;
    this.loadHistoryList(true);
  }

  showAddToPlaylistDialog(media: Media): void {
    this.dialogService.open(AddToPlaylistComponent, {
      data: { ...media },
      header: this.translocoService.translate('media.playlists.addToPlaylists'),
      width: '320px',
    });
  }

  pauseAndUnpauseHistory(history: HistoryGroupable, event: Event): void {
    const element = event.target instanceof HTMLButtonElement ? event.target : <HTMLButtonElement>(<HTMLSpanElement>event.target).parentElement;
    this.renderer.setProperty(element, 'disabled', true);
    this.historyService.update(history._id, { paused: !history.paused }).subscribe(updatedHistory => {
      const updateRow = (h: HistoryGroupable) => h._id === history._id ? { ...h, paused: updatedHistory.paused } : h;
      if (this.historyList)
        this.historyList.results = this.historyList.results.map(updateRow);
      this.historyGroupList?.results.forEach(g => g.historyList = g.historyList.map(updateRow));
      this.ref.markForCheck();
    }).add(() => {
      this.renderer.setProperty(element, 'disabled', false);
    });
  }

  showDeleteHistoryDialog(history: HistoryGroupable, onlyDay?: boolean): void {
    const safeMediaName = translocoEscape(history.media.title);
    const message = onlyDay ?
      this.translocoService.translate('users.history.deleteDayConfirmation', {
        name: safeMediaName,
        date: this.isYearGroup(history.groupByDate) ? history.groupByDate : new RelativeDatePipe(this.translocoService).transform(history.groupByDate)
      }) :
      this.translocoService.translate('users.history.deleteConfirmation', { name: safeMediaName });
    this.dialogService.confirm({
      message,
      header: this.translocoService.translate('users.history.deleteConfirmationHeader'),
      icon: 'delete',
      severity: 'error'
    }).pipe(take(1)).subscribe(confirmed => {
      if (confirmed) this.deleteHistory(history, onlyDay);
    });
  }

  deleteHistory(history: HistoryGroupable, onlyDay?: boolean): void {
    this.historyService.remove(history._id, onlyDay ? history.groupByDate : undefined).subscribe(() => {
      const isKept = (h: HistoryGroupable) => h._id !== history._id || (onlyDay && h.groupByDate !== history.groupByDate);
      if (this.historyGroupList) {
        this.historyGroupList.results.forEach(g => g.historyList = g.historyList.filter(isKept));
        this.historyGroupList.results = this.historyGroupList.results.filter(g => g.historyList.length);
      }
      if (this.historyList)
        this.historyList.results = this.historyList.results.filter(isKept);
      this.ref.markForCheck();
    });
  }

  ngOnDestroy(): void {
  }
}
