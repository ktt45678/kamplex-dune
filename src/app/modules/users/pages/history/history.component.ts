import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { Button } from 'ashen-ui/button';
import { DatePicker } from 'ashen-ui/date-picker';
import { SelectButton, SelectOption } from 'ashen-ui/select-button';
import { AutoComplete, AutoCompleteSummaryTemplate } from 'ashen-ui/autocomplete';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { InfiniteScrollDirective } from 'ngx-infinite-scroll';

import { CursorPageHistoryDto } from '../../../../core/dto/history';
import { HistoryGroup, HistoryGroupable, Media } from '../../../../core/models';
import { MediaType } from '../../../../core/enums';
import { HistoryService, MediaService } from '../../../../core/services';
import { isHistoryYearGroup, translocoEscape } from '../../../../core/utils';
import { RelativeDatePipe } from '../../../../shared/pipes/date-time-pipe';
import { HistoryCardComponent } from '../../components/history-card';
import { LibraryStatusComponent } from '../../components/library-status';
import { LoadingMoreComponent } from '../../components/loading-more';
import { LibraryDialogsService, UsersStateService } from '../../services';
import { createCursorPaginationList } from '../../../../core/utils/cursor-pagination-list';
import { withoutErrorToast } from '../../../../core/tokens';

@Component({
  standalone: true,
  selector: 'app-history',
  templateUrl: './history.component.html',
  styleUrls: ['./history.component.scss'],
  providers: [HistoryService],
  imports: [TranslocoDirective, Button, DatePicker, SelectButton, SelectOption, AutoComplete,
    AutoCompleteSummaryTemplate, InfiniteScrollDirective, HistoryCardComponent, LibraryStatusComponent,
    LoadingMoreComponent, RelativeDatePipe], changeDetection: ChangeDetectionStrategy.OnPush
})
export class HistoryComponent {
  private readonly pageSize = 30;
  private readonly maxSearchLength = 250;

  private readonly translocoService = inject(TranslocoService);
  private readonly historyService = inject(HistoryService);
  private readonly mediaService = inject(MediaService);
  private readonly libraryDialogs = inject(LibraryDialogsService);
  private readonly usersStateService = inject(UsersStateService);

  readonly MediaType = MediaType;
  readonly user = this.usersStateService.user;
  readonly isOwnProfile = this.usersStateService.isOwnProfile;
  readonly today = new Date();
  readonly compareById = (a: Media, b: Media) => a._id === b._id;

  readonly type = signal<MediaType | null>(null);
  readonly startDate = signal<Date | null>(null);
  readonly endDate = signal<Date | null>(null);
  readonly media = signal<readonly Media[]>([]);
  readonly mediaSuggestions = signal<Media[]>([]);
  private readonly pendingIds = new Set<string>();

  readonly hasFilters = computed(() => !!(this.type() || this.startDate() || this.endDate() || this.media().length));

  private readonly query = computed<Omit<CursorPageHistoryDto, 'pageToken'>>(() => {
    const startDate = this.startDate();
    const endDate = this.endDate();
    const media = this.media();
    return {
      limit: this.pageSize,
      mediaType: this.type(),
      startDate: startDate && new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate()).toJSON(),
      endDate: endDate && new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate(), 23, 59, 59, 999)
        .toJSON(), mediaIds: media.length ? media.map(m => m._id) : undefined
    };
  });

  readonly list = createCursorPaginationList<HistoryGroupable>(pageToken =>
    this.historyService.findPage({ ...untracked(this.query), pageToken }, pageToken ? undefined : withoutErrorToast()));

  readonly groups = computed(() => this.list.items().reduce<(HistoryGroup & { isYear: boolean })[]>((groups,
    history) => {
    const last = groups[groups.length - 1];
    if (last?.groupByDate === history.groupByDate)
      last.historyList.push(history);
    else
      groups.push({
        groupByDate: history.groupByDate,
        historyList: [history],
        isYear: isHistoryYearGroup(history.groupByDate)
      });
    return groups;
  }, []));

  constructor() {
    effect(() => {
      this.query();
      this.isOwnProfile() && untracked(() => this.list.reload());
    });
  }

  clearFilters(): void {
    this.type.set(null);
    this.startDate.set(null);
    this.endDate.set(null);
    this.media.set([]);
  }

  searchMedia(search: string): void {
    if (search.length < 2 || search.length > this.maxSearchLength) return;
    this.mediaService.findPage({ search, limit: 10 }).subscribe(page => this.mediaSuggestions.set(page.results));
  }

  addToPlaylist(media: Media): void {
    this.libraryDialogs.addToPlaylist(media);
  }

  togglePause(history: HistoryGroupable): void {
    if (this.pendingIds.has(history._id)) return;
    this.pendingIds.add(history._id);
    this.historyService.update(history._id, { paused: !history.paused }).subscribe({
      next: ({ paused }) => this.list.update(items => items.map(h => h._id === history._id ? { ...h, paused } : h))
    }).add(() => this.pendingIds.delete(history._id));
  }

  confirmRemove(history: HistoryGroupable, onlyGroup = false): void {
    const name = translocoEscape(history.media.title);
    const message = onlyGroup ?
      this.translocoService.translate('users.history.deleteDayConfirmation', {
        name,
        date: isHistoryYearGroup(history.groupByDate) ? history.groupByDate :
          new RelativeDatePipe(this.translocoService).transform(history.groupByDate)
      }) :
      this.translocoService.translate('users.history.deleteConfirmation', { name });
    const header = this.translocoService.translate('users.history.deleteConfirmationHeader');
    this.libraryDialogs.confirmDelete(header,
      message).subscribe(confirmed => confirmed && this.remove(history, onlyGroup));
  }

  private remove(history: HistoryGroupable, onlyGroup: boolean): void {
    this.historyService.remove(history._id, onlyGroup ? history.groupByDate : undefined).subscribe(() => {
      this.list.update(items => items.filter(h => h._id !== history._id ||
        (onlyGroup && h.groupByDate !== history.groupByDate)));
    });
  }
}
