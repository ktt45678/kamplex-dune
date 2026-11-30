import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { DecimalPipe } from '@angular/common';
import { TranslocoDirective } from '@jsverse/transloco';
import { of } from 'rxjs';

import { History, Media } from '../../../../core/models';
import { HistoryService, PlaylistsService, RatingsService } from '../../../../core/services';
import { MarkedPipe, MarkedService } from '../../../../shared/pipes/markdown-pipe';
import { DompurifyService } from '../../../../shared/pipes/html-pipe';
import { DateAltPipe } from '../../../../shared/pipes/date-time-pipe';
import { SectionHeadComponent } from '../../../../shared/components/section-head';
import { ResumeCardComponent } from '../../../../shared/components/resume-card';
import { ExpandableGridComponent } from '../../../../shared/components/expandable-grid';
import { PlaylistCardComponent } from '../../components/playlist-card';
import { RatingCardComponent } from '../../components/rating-card';
import { ErrorStateComponent } from '../../../../shared/components/error-state';
import { LibraryDialogsService, UsersStateService } from '../../services';

@Component({
  standalone: true,
  selector: 'app-profile',
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.scss'],
  imports: [ErrorStateComponent, TranslocoDirective, DecimalPipe, MarkedPipe, DateAltPipe, SectionHeadComponent,
    ResumeCardComponent, ExpandableGridComponent, PlaylistCardComponent, RatingCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [HistoryService, PlaylistsService, RatingsService, DompurifyService, MarkedService]
})
export class ProfileComponent {
  private readonly continueLimit = 4;
  private readonly ratedLimit = 12;
  private readonly playlistLimit = 4;

  private readonly historyService = inject(HistoryService);
  private readonly playlistsService = inject(PlaylistsService);
  private readonly ratingsService = inject(RatingsService);
  private readonly libraryDialogs = inject(LibraryDialogsService);
  private readonly usersStateService = inject(UsersStateService);

  readonly user = this.usersStateService.user;
  readonly watchedHours = computed(() => Math.round((this.user()?.stats?.watchSeconds ?? 0) / 3600));
  readonly isOwnProfile = this.usersStateService.isOwnProfile;
  private readonly userId = computed(() => this.user()?._id);

  readonly ratings = rxResource({
    params: () => this.userId(),
    stream: ({ params: user }) => this.ratingsService.findPage({ user, sort: 'desc(date)', limit: this.ratedLimit })
  });

  readonly playlists = rxResource({
    params: () => this.userId(),
    stream: ({ params: author }) => this.playlistsService.findPage({
      author,
      sort: 'desc(updatedAt)',
      limit: this.playlistLimit
    })
  });

  readonly continueWatching = rxResource({
    params: () => ({ own: this.isOwnProfile(), userId: this.userId() }),
    stream: ({ params }) => !params.own ? of<History[]>([]) :
      this.historyService.findContinue(this.continueLimit)
  });

  readonly ratingList = computed(() => this.ratings.hasValue() ? this.ratings.value().results : []);
  readonly playlistList = computed(() => this.playlists.hasValue() ? this.playlists.value().results : []);
  readonly continueList = computed(() => this.continueWatching.hasValue() ? this.continueWatching.value() : []);

  readonly loadFailed = computed(() => !!this.ratings.error() && !!this.playlists.error());
  readonly isEmpty = computed(() => this.ratings.hasValue() && this.playlists.hasValue() &&
    !this.ratingList().length && !this.playlistList().length && !this.continueList().length && !this.user()?.about);

  removeFromContinue(history: History): void {
    this.continueWatching.update(list => list?.filter(h => h._id !== history._id));
  }

  addToPlaylist(media: Media): void {
    this.libraryDialogs.addToPlaylist(media);
  }
}
