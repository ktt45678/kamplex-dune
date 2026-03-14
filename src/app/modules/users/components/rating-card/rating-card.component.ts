import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Input, OnInit, Output, Renderer2 } from '@angular/core';
import { NgIf } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { LazyLoadImageModule } from 'ng-lazyload-image';
import { TranslocoDirective } from '@ngneat/transloco';
import { takeUntil } from 'rxjs';

import { Media, RatingDetails, UserDetails } from '../../../../core/models';
import { AuthService, DestroyService } from '../../../../core/services';
import { ThumbhashUrlPipe } from '../../../../shared/pipes/placeholder-pipe/thumbhash-url/thumbhash-url.pipe';
import { RelativeDatePipe } from '../../../../shared/pipes/date-time-pipe/relative-date/relative-date.pipe';
import { MenuItemDirective } from '../../../../shared/directives/cdk-menu-custom/menu-item/menu-item.directive';
import { MenuDirective } from '../../../../shared/directives/cdk-menu-custom/menu/menu.directive';
import { MenuTriggerDirective } from '../../../../shared/directives/cdk-menu-custom/menu-trigger/menu-trigger.directive';
import { ContextMenuTriggerDirective } from '../../../../shared/directives/cdk-menu-custom/context-menu-trigger/context-menu-trigger.directive';

@Component({
  selector: 'app-rating-card [rating]',
  templateUrl: './rating-card.component.html',
  styleUrls: ['./rating-card.component.scss'],
  imports: [TranslocoDirective, ContextMenuTriggerDirective, RouterLink, NgIf, LazyLoadImageModule, ButtonModule, MenuTriggerDirective, MenuDirective, MenuItemDirective, RelativeDatePipe, ThumbhashUrlPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true
})
export class RatingCardComponent implements OnInit {
  @Input() rating!: RatingDetails;
  @Output() onAddToPlaylist = new EventEmitter<Media>();
  @Output() onDelete = new EventEmitter<RatingDetails>();
  userId: string | null = null;
  currentUser!: UserDetails | null;

  constructor(public ref: ChangeDetectorRef, private renderer: Renderer2, private route: ActivatedRoute,
    private authService: AuthService, private destroyService: DestroyService) { }

  ngOnInit(): void {
    this.route.parent?.paramMap.pipe(takeUntil(this.destroyService)).subscribe(params => {
      this.userId = params.get('id');
      this.ref.markForCheck();
    });
    this.authService.currentUser$.pipe(takeUntil(this.destroyService)).subscribe(user => {
      this.currentUser = user;
      this.ref.markForCheck();
    });
  }

  onRatingMenuClick(button: HTMLButtonElement, opened: boolean): void {
    this.renderer[opened ? 'removeClass' : 'addClass'](button, 'tw-invisible');
    this.renderer[opened ? 'addClass' : 'removeClass'](button, 'tw-visible');
  }
}
