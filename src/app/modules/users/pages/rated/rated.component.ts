import { ChangeDetectionStrategy, Component, effect, inject, signal, untracked } from '@angular/core';
import { SelectButton, SelectOption } from 'ashen-ui/select-button';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { InfiniteScrollDirective } from 'ngx-infinite-scroll';

import { Media, RatingDetails } from '../../../../core/models';
import { RatingsService } from '../../../../core/services';
import { translocoEscape } from '../../../../core/utils';
import { RatingCardComponent } from '../../components/rating-card';
import { LibraryStatusComponent } from '../../components/library-status';
import { LoadingMoreComponent } from '../../components/loading-more';
import { LibraryDialogsService, UsersStateService } from '../../services';
import { createCursorPaginationList } from '../../../../core/utils/cursor-pagination-list';
import { withoutErrorToast } from '../../../../core/tokens';

export type RatedSort = 'desc(date)' | 'desc(score)' | 'asc(score)';

@Component({
  standalone: true,
  selector: 'app-rated',
  templateUrl: './rated.component.html',
  styleUrls: ['./rated.component.scss'],
  imports: [TranslocoDirective, InfiniteScrollDirective, SelectButton, SelectOption, RatingCardComponent,
    LibraryStatusComponent, LoadingMoreComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [RatingsService]
})
export class RatedComponent {
  private readonly pageSize = 30;

  private readonly translocoService = inject(TranslocoService);
  private readonly ratingsService = inject(RatingsService);
  private readonly libraryDialogs = inject(LibraryDialogsService);
  private readonly usersStateService = inject(UsersStateService);

  readonly user = this.usersStateService.user;
  readonly isOwnProfile = this.usersStateService.isOwnProfile;
  readonly sort = signal<RatedSort>('desc(date)');

  readonly list = createCursorPaginationList<RatingDetails>(pageToken => this.ratingsService.findPage({
    user: untracked(this.user)?._id,
    sort: untracked(this.sort),
    limit: this.pageSize,
    pageToken
  }, pageToken ? undefined : withoutErrorToast()));

  constructor() {
    effect(() => {
      const userId = this.user()?._id;
      this.sort();
      userId && untracked(() => this.list.reload());
    });
  }

  addToPlaylist(media: Media): void {
    this.libraryDialogs.addToPlaylist(media);
  }

  confirmDelete(rating: RatingDetails): void {
    const header = this.translocoService.translate('users.rating.deleteConfirmationHeader');
    const message = this.translocoService.translate('users.rating.deleteConfirmation', {
      name: translocoEscape(rating.media.title)
    });
    this.libraryDialogs.confirmDelete(header, message).subscribe(confirmed => {
      if (!confirmed) return;
      this.ratingsService.remove(rating._id)
        .subscribe(() => this.list.update(items => items.filter(r => r._id !== rating._id)));
    });
  }
}
