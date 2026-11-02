import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit, Renderer2 } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { DialogService } from 'ashen-ui/dialog';
import { TableStyle } from 'ashen-ui/table';
import { Toggle } from 'ashen-ui/toggle';
import { SelectButton, SelectOption } from 'ashen-ui/select-button';
import { Button } from 'ashen-ui/button';
import { TranslocoService, TranslocoDirective } from '@jsverse/transloco';
import { LazyLoadImageModule } from 'ng-lazyload-image';
import { InfiniteScrollDirective } from 'ngx-infinite-scroll';
import { take, takeUntil } from 'rxjs';

import { CursorPaginated, Media, RatingDetails, UserDetails } from '../../../../core/models';
import { AuthService, DestroyService, RatingsService } from '../../../../core/services';
import { translocoEscape } from '../../../../core/utils';
import { StarRatingComponent } from '../../../../shared/components/star-rating';
import { AddToPlaylistComponent } from '../../../../shared/dialogs/add-to-playlist';
import { ThumbhashUrlPipe } from '../../../../shared/pipes/placeholder-pipe/thumbhash-url/thumbhash-url.pipe';
import { DateAltPipe } from '../../../../shared/pipes/date-time-pipe/date-alt/date-alt.pipe';
import { MenuItemDirective } from '../../../../shared/directives/cdk-menu-custom/menu-item/menu-item.directive';
import { MenuDirective } from '../../../../shared/directives/cdk-menu-custom/menu/menu.directive';
import { MenuTriggerDirective } from '../../../../shared/directives/cdk-menu-custom/menu-trigger/menu-trigger.directive';
import { AppOverlayOrigin, AppConnectedOverlay } from '../../../../shared/directives/overlay-panel/overlay-panel/overlay-panel.directive';
import { RatingCardComponent } from '../../components/rating-card/rating-card.component';
import { SkeletonComponent } from '../../../../shared/components/skeleton/skeleton.component';

@Component({
  standalone: true,
  selector: 'app-rated',
  templateUrl: './rated.component.html',
  styleUrls: ['./rated.component.scss'],
  imports: [TranslocoDirective, Button, AppOverlayOrigin, SelectButton, SelectOption, ReactiveFormsModule, FormsModule, AppConnectedOverlay, Toggle, InfiniteScrollDirective, RatingCardComponent, SkeletonComponent, TableStyle, LazyLoadImageModule, StarRatingComponent, RouterLink, MenuTriggerDirective, MenuDirective, MenuItemDirective, DateAltPipe, ThumbhashUrlPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [RatingsService, DestroyService]
})
export class RatedComponent implements OnInit, OnDestroy {
  loadingRatings: boolean = false;
  loadingMoreRatings: boolean = false;
  displaySettings: boolean = false;
  editMode: boolean = false;
  ratingLimit: number = 30;
  skeletonArray: Array<any>;
  currentUser!: UserDetails | null;
  ratingList?: CursorPaginated<RatingDetails>;
  listViewMode: 1 | 2 = 1;
  userId: string | null = null;

  constructor(private ref: ChangeDetectorRef, private renderer: Renderer2, private translocoService: TranslocoService,
    private route: ActivatedRoute, private router: Router, private dialogService: DialogService,
    private authService: AuthService,
    private ratingsService: RatingsService, private destroyService: DestroyService) {
    this.skeletonArray = new Array(this.ratingLimit);
  }

  ngOnInit(): void {
    this.route.parent?.paramMap.pipe(takeUntil(this.destroyService)).subscribe(params => {
      this.userId = params.get('id');
      this.loadRatings(true);
    });
    this.authService.currentUser$.pipe(takeUntil(this.destroyService)).subscribe(user => {
      this.currentUser = user;
      this.ref.markForCheck();
    });
  }

  loadRatings(resetList?: boolean, pageToken?: string): void {
    if (resetList)
      this.loadingRatings = true;
    else
      this.loadingMoreRatings = true;
    this.ratingsService.findPage({
      pageToken: pageToken,
      limit: this.ratingLimit,
      sort: 'desc(date)',
      user: this.userId
    }).subscribe(newGroupList => {
      this.appendRatings(newGroupList);
    }).add(() => {
      if (resetList)
        this.loadingRatings = false;
      else
        this.loadingMoreRatings = false;
      this.ref.markForCheck();
    });
  }

  appendRatings(newList: CursorPaginated<RatingDetails>, resetList?: boolean): void {
    if (!this.ratingList || resetList) {
      this.ratingList = newList;
      return;
    }
    this.ratingList = {
      hasNextPage: newList.hasNextPage,
      nextPageToken: newList.nextPageToken,
      prevPageToken: newList.prevPageToken,
      totalResults: newList.totalResults,
      results: [...this.ratingList.results, ...newList.results]
    };
  }

  onScroll(): void {
    if (!this.ratingList || !this.ratingList.hasNextPage) return;
    this.loadRatings(false, this.ratingList.nextPageToken);
  }

  showAddToPlaylistDialog(media: Media): void {
    if (!this.currentUser) {
      this.router.navigate(['/sign-in'], { queryParams: { continue: this.router.url } });
      return;
    }
    this.dialogService.open(AddToPlaylistComponent, {
      data: { ...media },
      header: this.translocoService.translate('media.playlists.addToPlaylists'),
      width: '320px',
    });
  }

  onRating(ratingScore: number | null, rating: RatingDetails, starRating: StarRatingComponent) {
    starRating.disabled = true;
    this.ratingsService.create({
      media: rating.media._id,
      score: ratingScore && (ratingScore * 2)
    }).subscribe({
      error: () => {
        starRating.setRating(rating.score / 2);
      }
    }).add(() => {
      starRating.disabled = false;
      starRating.ref.markForCheck();
    });
  }

  showDeleteRatingDialog(rating: RatingDetails): void {
    const safeMediaName = translocoEscape(rating.media.title);
    this.dialogService.confirm({
      message: this.translocoService.translate('users.rating.deleteConfirmation', { name: safeMediaName }),
      header: this.translocoService.translate('users.rating.deleteConfirmationHeader'),
      icon: 'delete',
      severity: 'error'
    }).pipe(take(1)).subscribe(confirmed => {
      if (confirmed) this.deleteRating(rating);
    });
  }

  deleteRating(rating: RatingDetails): void {
    this.ratingsService.remove(rating._id).subscribe(() => {
      if (!this.ratingList) return;
      const ratingIndex = this.ratingList.results.findIndex(r => r._id === rating._id);
      this.ratingList.results.splice(ratingIndex, 1);
      this.ref.markForCheck();
    });
  }

  ngOnDestroy(): void {
  }
}
